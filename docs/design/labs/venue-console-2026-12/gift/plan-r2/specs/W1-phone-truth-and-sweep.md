# W1 · Truth on a phone, and the sweep

Build file: `gift/gift-h.html`, baseline `89742348`. Every line number below is at that commit.
Review: `gift/review-r1/REVIEW.md` (findings 1 to 32), `gift/review-r1/reviewers/*.json` (minor ids),
`gift/review-r1/evidence/measures.json` (the numbers quoted as "measured"). Numbers marked "predicted" come from
arithmetic on the baseline's CSS, not from a browser. Section 7 turns each one into a measured check.

Two roles are named throughout: **the builder** (who makes the change) and **the reviewer** (who reads the result
and rules on anything that does not reproduce). Any note this work writes into the repository uses those two words
and never a model's name.

Two kinds of id appear. Review ids are the review's: findings 1 to 32 and the minors (`C-12`, `MO-14`, `R09`).
Gate ids are W0's assertions (`PH-01`, `HIT-02`, `A11Y-07`, `MOT-06`). The review's motion minors are written
`MO-nn` and the gate's motion rows are written `MOT-nn`; they are different sets (the minor MO-14 is not the
gate's MOT-14), and this spec says "minor" or "gate" before one wherever the two could be confused. W0 owns
every gate id, and an id is never reused (PLAN.md section 8, ruling J12).

The order of passes is PLAN.md section 5, and it wins over anything this spec says about order. W1 is step 4.
The pack names are PLAN.md section 11's (pack 1 to pack 4). The pass contract is PLAN.md section 6: the builder
commits nothing, pushes nothing and never edits `gift/GIFT-BRIEF.md`, `gift/shoot-gift.mjs`,
`gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`; the reviewer commits each accepted pass, and
Fable 5.2 makes those edits (the brief in the plan's one brief commit, the rest as W6 from the pass report's
list; ruling J15).

## 1. Outcome

Every couple page (`redeem`, `flipped`, `start`, `gone`) is laid out to the visible viewport of a phone browser.
At 390x664 and 360x640 "Start your plan" is wholly on screen with no scroll, from the first frame. At 375x553 it is
too, with a smaller card. At any shorter height it stays on screen because the actions block holds to the foot of
the visible area. The dead end leads with its words. No control has a dead point, and the turn control's whole
44 px target answers. Below 1200 wide the venue's shelf is compact and sits where the square, the numeral and the
seal are all in the mint's first screen, and the square flies at every size. Nine minors are closed here in whole
or in part, and all forty have exactly one owner per part. Nothing in W1 is a design pick. It builds one layout
system (a words block, a stage, an actions block, fitted by a computed height) that W2 reorders, caps and listens
to without redoing it.

## 2. Findings owned

### 2.1 Main findings

| Review # | Reviewer ids | One line |
|---|---|---|
| 1 | C-01, R03 | The couple's page is laid out to 844 px; on a real phone the action is cut or below the fold. |
| 5 | C-02 | The dead end's first screen is an empty envelope; the heading starts at 660. |
| 14 | R01 | Six of ten points across "Give another" on the phone mint hit the envelope's hidden liner. |
| 26 | V9, MO-05 | Below desktop width the square, the shelf and the numeral are below the fold, and the phone mint has no flight. |

Carried: idea G (W1 writes the assertions in section 7 and wires them into W0's gate in the same pass).
Decision 2 only where it touches the dead end (no torn half is drawn). Decision 5 is respected and unchanged: the
length line appears once on the couple's page (in the words on a desk, in the privacy line on a phone) and no cost
sentence is added.

Not owned, although the review's sketch placed them near step 1: finding 4 (W2; W1 does not retime the arrival,
4.5), findings 17 to 24 (W5), findings 27 to 32 (W4).

### 2.2 All forty minors

One owner per part. "W1" means the exact fix is in the section named and the check is in section 7. For other
owners the fix column is the reviewer's fix in brief, and the check is the gate assertion W0 already lists for it.
Where an earlier draft of this spec fixed a minor that another workstream also fixes, the text has been struck
here and the other workstream's version is the only one.

| Id | Owner | The fix | Acceptance check |
|---|---|---|---|
| C-10 | W2 (page), W5b (email) | The page's first words after the opening say whose it is; the email keeps the news. | Gate END-06 (W2's: how often the venue is named on the couple's first screen, met whichever heading stands) and gate END-05 (W5b's: the page's heading against the email's subject and heading, met on the email's side). If the founder declines the new heading at pack 1.4, the page half of C-10 is recorded as not built, with the founder's reason. |
| C-11 | W2 | Reduced motion starts on the sealed envelope as a still, then cross-fades. | Gate RM-02. |
| C-12 | **W1** (structure and the hint's colour), W4 (the hint's words) | One small labelled turn control under the card on a phone; the full-width button goes; the hint is set in solid `#d4d4d8` (4.4). | W1-F05, W1-M14, gate PH-04, gate HIT-02 on `turn-btn`. |
| C-13 | W5b | In the plain-text part the link comes second, the privacy sentence after the code. | Gate EM-05. |
| V11 | W5a | Coming back from print returns to the shown state with no second press. | Gate VEN-12. |
| V12 | W5a | Say once that showing the link and code is noted. | Gate VEN-15. |
| V13 | W5a | The caption says "the next square"; the legend names both rings; the kicker loses its count. W1 changes no caption and adds no legend entry. | Gate VEN-13. |
| V14 | W5a | Long names never move the give button or split the couple in a headline. W1 adds no wrapper to a headline. | Gate VEN-14. |
| V15 | Not built this round | Hiding the email option until email exists changes brief C6. It is put to the founder in pack 2 (item 2.4). Recorded in section 9. | None until the founder answers pack 2. |
| V16 | W5a | The register's count rolls with the other figures, from W5a's true numbers. W1 leaves line 1392 alone. | Gate VEN-08. |
| CR-07 | W4 | Hang the first initial by glyph class; kern the ampersand per side. | Gate OBJ-08. |
| CR-08 | W4 | A floor, a contact shadow, one light direction. | By eye. |
| CR-09 | W4 | The hint's marker aligns to the first line of its sentence. W1 does not touch `.cp-hint`'s alignment. | Gate OBJ-10. |
| CR-10 | W4 | The caption under the sealed envelope takes the envelope's width. | Gate OBJ-11. |
| CR-11 | W5b | A phone-native email image; one edge on the flat flap; no target rings. | Gate EM-02. |
| CR-12 | W5b | The stand-in's object is something the couple recognise. | By eye, in the END-04 frame. |
| CR-13 | W4 (the used envelope's drawing), **W1** (no fragment from the day W1 lands) | W1 renames the started dead end's state to `env: "used"` and hides both seal halves (4.7). W4 draws the seal's bed and the seams. | W1-G03; gate OPEN-05 where it runs in `gone`. |
| CR-14 | W4 | The code spans its measure or the measure shortens to it. | By eye. |
| CR-15 | W4 | A guard list of initial pairs that fall back to the lone ampersand. | Gate VEN-04. |
| MO-10 | W3 | A reversal starts a new path, `turn-back`, of 360, 560 or 900. | Gate MOT-09. |
| MO-11 | W2 | The flap closes or the liner fades as the envelope leaves. | Gate OPEN-08. |
| MO-12 | W5b | Make the email's one press legible in flat fills, or ship the still. | Gate EM-04. |
| MO-13 | W3 | The handover caption swaps at the edge-on crossing; the show view's contents are visible in the first frame. | Gate MOT-13. |
| MO-14 | **W1** (lines 124, 125 and 141: buttons, links, the field), W3 (the seal's press) | Transitions on controls use opacity and transform only; the field's ring never animates (4.11). | W1-M07 (gate MOT-06 and MOT-17, owner W1); gate MOT-18, owner W3, for the seal's press. |
| R04 | W3 | The phone mint ends by 900. | Gate MOT-05. |
| R05 | W4 | The cover's labels pass AA on their real ground. W1 changes no colour on the cover. | Gate OBJ-09. |
| R06 | W4 (the bookplate closes it); **W1** lands a two-rule stopgap | W1 puts the S cover on the couple's page for the first time, where the Copy target would fall to about 31 px, and gate HIT-02 is W1's row. The stopgap is invisible and is W4's own fix (4.11). | W1-T03, gate HIT-02. |
| R07 | **W1** (the Copy check's markup and reveal, the visibility keyframe), W3 (the seal's press, and any retiming of the check) | The check is revealed by two transforms; the visibility keyframe is deleted (4.11). | W1-M07. |
| R08 | **W1** | Old digits are hidden from assistive technology (4.11). | W1-M01, gate A11Y-06. |
| R09 | **W1** (W3 keeps it through its rewrite of `playStart`) | The leaving page is inert and hidden at the press, focus moves at once, ids are unique (4.11). | W1-M03, gate MOT-11 (owner W1). |
| R10 | **W1** | A `main` landmark on every page; the title and scene follow the press; focus moves to the heading on every in-page change (4.11). | W1-M04, gate A11Y-03 to A11Y-05. |
| R11 | **W1** (structure, order, one hint for every pointer), W4 (the sentences) | On a phone the turn control precedes the card in the DOM, so Copy code is the next stop after a turn; the control is described by the hint; no sentence says "under" or "Tap" (4.4). | W1-F05, W1-M05, gate A11Y-07. |
| R12 | **W1** | A forced-colours block (4.11). | W1-M06, gate A11Y-08. |
| R13 | **W1** (W5a keeps its rebuilt handover inside 320) | At 320 wide the places row scrolls, the year stacks under the envelope and all 80 squares show (4.10). | W1-S02, W1-S06, gate A11Y-09. |
| R14 | W5b | `--fg` is ink inside the light mail page. | Gate EM-06. |
| R15 | W5b | Print text under 17 px in solid ink; marks gone with the fold. | Gate PRINT-03, PRINT-04, PRINT-06. |
| R16 | W4 | The code is written into the back face at the first turn. W1 adds nothing to the code's element and writes no filler. | Gate OBJ-12. |
| R17 | W5b | Same as CR-11. | Gate EM-02. |
| CN-10 | W2 (page), W5b (email), W4 (the mono greeting on the card) | One line per beat. | Gate END-01, END-05 (both W5b's). |
| CN-11 | W2 | Same as MO-11. | Gate OPEN-08. |

Count: couple 4, venue 6, craft 9, motion 5, rules 14, concept 2. W1 owns five whole (R08, R09, R10, R12, R13)
and four in part (C-12, R11, MO-14, R07), lands a stopgap for one (R06) and the first half of one (CR-13).

## 3. Source map

| What | At baseline | Today | W1 changes it to |
|---|---|---|---|
| Viewport unit | `100vh` at lines 87, 405, 406, 430, 509, 524, 574, 583, 625, 725 | The large viewport on phones | `var(--vh)`: `100svh` with a `100vh` fallback (4.1) |
| `.cp-page`, `.cp-hero`, `.cp-obj`, `.cp-acts`, `.cp-priv`, `.cp-hint` | 524 to 541; phone overrides 792 to 803 | Phone: one block that flows to 844 px | Phone: a flex column of three blocks plus an after block (4.2) |
| `.obj.is-s` tokens | 159: `--eh: 305px` | The S card sits 11.5 px inside its envelope | `--eh: 306px` (4.11) |
| `cSize()` | 947 | Picks XL or M by width only | The first candidate; `fitCouple()` decides (4.3) |
| `coupleHTML(turned)` | 1736 to 1757 | Two markups: `big` at 1747 to 1752, phone at 1754 to 1756 | The `big` markup gains hooks only; the phone markup is rebuilt (4.2, 4.4) |
| `fine` and `hintText(face)` | 1732 to 1735 | A "Tap the card" string for coarse pointers | One string for every pointer; the string itself is W4's to replace (4.4) |
| `playRedeem()` | 1781 | The arrival, 2400 | Untouched (4.5) |
| `turn()` | 1874 to 1892; `say()` at 1891 | "with Copy code under it" | "with a Copy code button" (4.4) |
| `startHTML()`, `.su`, `playStart()` | 1898 to 1906; 549; 1907 to 1935 | `.su` absolute inside a page that clips; leaving page live | `.su` in flow; leaving page inert; line 1933 deleted (4.6, 4.11) |
| `goneHTML()`, `.gone-*` | 1940 to 1951; 544 to 546, 727 to 728, 804 to 806 | Envelope first, size M everywhere, `env: "broken"` with a half seal for `why=started` | Words first in the DOM; S below 768; `env: "used"` with no seal painted (4.7) |
| Envelope states | `env-broken` at 329, 330, 353, 384, 386 to 389; `"broken"` at 1187, 1189, 1193, 1946 | A torn half seal on the pocket | Renamed `env-used`; lines 388 and 389 lose the half seal (4.7) |
| Envelope parts | `.o-liner` 316, `.o-body` 322, `.o-flap` 343, `.env-sealed .o-card` 382 and 390 | Take pointer events when sealed | The object takes none; only a card that is out does (4.8) |
| `.shelf`, `.seat`, `.lgd`, `.lg .sw` | 458 to 475 | One shelf at 24, 20 or 28 px tiles | Compact tiles by context (4.9) |
| `yearHTML`, `shelfHTML`, `figSwap`, `numeralHTML` | 1323, 1301, 1309, 1319 | A full year block, 768 and wider; a phone variant inline in `mintHTML` | A compact form for 768 to 1199; old digits hidden. `legendHTML` (1313) and every caption are untouched |
| `giveHTML`, `mintHTML`, `mintWords` | 1356, 1407, 1397 | The year spans the grid's foot from 768 to 1199 (lines 709 to 710, 735, 738); the phone shelf sits after the envelope row (1411) | The year inside the left column from 768 to 1199; the phone shelf beside the envelope (4.9) |
| `flight()` | 1503; early return at 1506 | Returns when the seat is off screen | The early return is deleted (4.9) |
| `phone`, `desk`, `wide`; `bucket()`; resize | 941 to 943; 2096; 2098 to 2102 | Repaints when a width class or the 860 height class changes | Adds `roomy()` and the 1200 boundary; the height class counts on a desk only; otherwise `requestFit()` (4.3) |
| `fitObjects()` | 1214 to 1228; line 1220 | Removes only the current size's step class | Removes all three before it measures (section 5, trap 2) |
| `paint()` | 1972 to 1983; `fitObjects` at 1979 | Fits objects after `innerHTML` | `fitCouple(true)` first, then `fitObjects` |
| Boot | 2115 to 2126 | Mint waits for the type; redeem plays at once | Redeem's stage waits for the type too, then fits and plays (4.3) |
| Controls | 113, 118 to 126, 141 | Background colour, box shadow and underline colour are transitioned | Opacity and transform only (4.11) |
| Copy check | `.chk` 134, `.chk path` 135; `CHECK` 1231; `doCopy` 1252 | `stroke-dashoffset` animated | Revealed by two transforms (4.11) |
| Copy code on the cover | `.b-row` 306; `.btn.is-text::after` 309 | The code line paints over the lower part of the target | A stopgap of two rules (4.11) |
| `playPress()` | 1588; `paint(handHTML(true))` at 1590 | Scene and title stay "mint" | `paint(handHTML(true), "handover")` (4.11) |
| Click handler | 2062 to 2078 | The email link (2065) and print (2077) leave focus on the body | Focus the heading (4.11) |
| `printHTML`, `emailHTML` | 1654; 1702 | No `main` | `main` (4.11) |
| `.mplaces` | 718 to 724 | Overflows at 320 | Scrolls below 360 (4.10) |
| Print block | 612 to 619 | No forced-colours block follows it | `#svh` joins line 615; the forced-colours block goes after line 619 (4.1, 4.11) |

Untouched by W1, by name: `backHTML` (1151), `frontHTML`, `gramHTML`, `linerSVG`, `sealHTML`, `legendHTML`,
`regHTML`, `giveFormHTML`, `liveCard`, `playMint`, `playRedeem`, `turnAnim`, `sheetHTML`, the email image, and
every string of copy except the three named in 4.4.

## 4. Design

### 4.0 Names every workstream uses

W1 lands first on the baseline, so the names it writes are the ones the later workstreams cite. They are listed in
full in section 6. The three that other specs drafted under other names:

- The couple's page blocks are `data-cp-first`, `data-cp-words`, `data-cp-sub`, `data-cp-stage`, `data-cp-acts`
  and `data-cp-after`. There is no `[data-stage]`, `[data-dock]`, `.cp-first` or `.cp-more`.
- The started dead end's envelope is `env: "used"`, class `env-used`. There is no `env: "broken"` after W1.
- The turn control is one `[data-turn]` per page, described by `#turn-why`. Its place and target are W1's; every
  word in or about it comes from `hintText()` and `turn()`, whose strings are W4's.

### 4.1 The unit

Add after the `:root` rules:

```css
:root { --vh: 100vh; }
@supports (height: 100svh) { :root { --vh: 100svh; } }
```

Replace `100vh` with `var(--vh)` in the ten places listed in section 3. `svh`, not `dvh`: the small viewport never
changes while the browser's bars slide, so the layout does not jump as a thumb scrolls and the fit is stable. When
the bars collapse, the extra height appears under the first screen, which is harmless.

Add one probe beside `#live` (line 827), outside `#app` so painting never removes it:

```html
<i id="svh" aria-hidden="true"></i>
```
```css
#svh { position: absolute; left: 0; top: 0; width: 0; height: 100vh; height: 100svh; visibility: hidden; pointer-events: none; }
```

Add `#svh` to the print block's hidden list at line 615, so the probe can never add a second sheet.

One helper reads the viewport for everyone (W3 uses it for the hand-off sheet):

```js
/* h: what is visible now (bars as they are). small: the height the layout is fitted to (bars showing). */
function view() { var v = window.visualViewport; return { w: v ? v.width : innerWidth, h: v ? v.height : innerHeight, small: $("#svh").offsetHeight }; }
```

The fit reads `view().small`. It never reads `innerHeight`, which changes on a phone as the bars slide.

### 4.2 The couple's page: three blocks and an after block

The blocks, by hook. W2 and the gate address them by these attributes, never by class.

| Hook | Holds | Phone (under 768) | 768 and wider |
|---|---|---|---|
| `[data-cp-first]` | The first screen | A flex column: words, stage, actions | The baseline hero, unchanged |
| `[data-cp-words]` | The heading, and the sub line when it fits | First | The words column (the actions and the privacy line stay inside it, as today) |
| `[data-cp-sub]` | "One place for the two of you to plan the whole day, together." | In the words, or first in the after block | Always in the words |
| `[data-cp-stage]` | The object, with the turn control (phone) or the hint (768 and wider) | Second; takes what is left | The object column |
| `[data-cp-acts]` | "Start your plan"; at 768 and wider also "Turn it over" | Last | Inside the words column |
| `[data-cp-after]` | The privacy line (which carries the length line on a phone) | After the first screen, or inside it when everything fits | Inside the words column |

768 and wider (the `big` branch, lines 1747 to 1752): the DOM order and the CSS stay exactly as they are. Add only
`<main class="cp-main" id="main">` around `.cp-hero`, and the attributes: `data-cp-first` on `.cp-hero`,
`data-cp-words` on `.cp-words`, `data-cp-sub` on the `.p20`, `data-cp-stage` on `.cp-obj`, `data-cp-acts` on
`.cp-acts`, `data-cp-after` on the privacy paragraph; and the two attributes of 4.4 (`id="turn-why"` on the hint's
`.hint-t`, `aria-describedby="turn-why"` on the button).

Phone markup (replaces lines 1754 to 1756):

```html
<div class="cp-page g-ink">
  <header class="cp-top"><span class="wm">signal studio</span></header>
  <main class="cp-main" id="main">
    <div class="cp-hero" data-cp-first data-lead="words">
      <div class="cp-words" data-cp-words>
        <h1 class="h28" id="head" tabindex="-1" data-head data-w>Glenmara House has given you a wedding plan.</h1>
        <p class="p20" data-cp-sub data-w>One place for the two of you to plan the whole day, together.</p>
      </div>
      <div class="cp-obj" data-cp-stage data-foot="card">
        <div class="cp-turn"><!-- 4.4: before the card in the DOM, under it on screen --></div>
        <!-- objHTML(...) exactly as line 1738 -->
      </div>
      <div class="cp-acts" data-cp-acts>
        <a class="btn-give is-56 is-wide" href="?scene=start" data-start>Start your plan</a>
      </div>
    </div>
    <div class="cp-after" data-cp-after><!-- privHTML(true), string unchanged --></div>
  </main>
</div>
```

No string of copy on this page changes in W1 except the three in 4.4. The heading stays because the venue must be
named in the first line a couple reads, and W2 owns what is read first after its reorder (minor C-10).

At every width add:

```css
.cp-main { flex: 1; display: flex; flex-direction: column; }
[data-cp-first].is-measuring { flex: none !important; min-height: 0 !important; }
.hint-t { color: #d4d4d8; }   /* solid, so the glow behind it cannot tint it (minor C-12) */
```

`.cp-main` lets the hero still fill the page at 768 and wider (line 527 keeps `flex: 1`).

Phone CSS. Delete lines 793 to 803 and write, inside the `max-width: 767px` block:

```css
.cp-hero { flex: none; display: flex; flex-direction: column; align-items: stretch;
  min-height: calc(var(--vh) - 48px); padding: 0 16px; }
.cp-hero[data-lead="stage"] > [data-cp-stage] { order: 1; }   /* for W2: the stage first, the words second */
.cp-hero[data-lead="stage"] > [data-cp-words] { order: 2; }
.cp-hero[data-lead="stage"] > [data-cp-acts] { order: 3; }
.cp-hero.is-scroll { min-height: 0; }
.cp-page.is-all .cp-hero { flex: 1 0 auto; min-height: 0; }
.cp-words { flex: none; }
.cp-words .h28 { margin-top: 0; }
.cp-words .h28.is-20 { font-size: 20px; line-height: 30px; letter-spacing: -0.01em; }
.cp-words .p20 { margin-top: 8px; }
.cp-obj { flex: 1 0 auto; margin-top: 0; justify-content: flex-start; padding: calc(24px + var(--lift, 0px)) 0 12px; }
/* at rest the stage reserves the card's own height, then 16 px to the turn control; nothing of the envelope */
.cp-obj[data-foot="card"] .obj.has-env { margin-top: calc((var(--ch) - var(--eh)) / 2); margin-bottom: calc((var(--ch) - var(--eh)) / 2 + 16px); }
.cp-turn { order: 2; position: relative; display: flex; flex-direction: column; align-items: center; }
.cp-acts { flex: none; position: sticky; bottom: 0; z-index: 8; display: block; margin: 0 -16px; padding: 0 16px 12px; }
.cp-hero.is-scroll .cp-acts { padding-top: 12px; background-color: #111111; box-shadow: 0 -1px 0 var(--rule); }
.cp-acts .btn-give.is-56 { min-height: 48px; width: 100%; }
.cp-after { padding: 14px 16px 16px; scroll-margin-bottom: 90px; }
.cp-after .cp-priv { margin-top: 0; max-width: none; }
.cp-after [data-cp-sub] { margin-top: 0; }
.cp-after [data-cp-sub] + .cp-priv { margin-top: 12px; }
```

Three things in that block are deliberate and easy to undo by accident:

- **A flex column, not a grid.** A sticky box cannot leave its containing block. A grid item's containing block
  is its own grid area, so an actions block in its own grid row could never stick. In a flex column the containing
  block is the whole first screen, which is the range it should stick through.
- **The 12 px under the turn control belong to the stage, not to the actions block.** The control is 20 px tall
  and reaches 44 through `.tl::after` (line 117: 12 px above and below). The actions block is positioned and has a
  higher `z-index`. If it carried 12 px of top padding, the lower 12 px of the control's target would land on it.
  So the stage has `padding-bottom: 12px` and the actions block has no top padding, except when it is stuck over
  content (`is-scroll`), where it needs its own ground and air. The totals are the same either way.
- **The actions block has a ground only when it is stuck.** At rest it has none, so the object's glow is not cut
  by a hard edge above the button.

The clearances are the gate's: at least 24 px between the card and the words above it, and at least 16 px between
the card's face and the turn control under it (gate PH-04; the baseline has 1 and 10). W3 needs at least 16 px
above the resting card for the turn's lift; 24 gives it.

What the stage reserves, all native sizes (lines 156 to 160, with S at 306):

| Size | Card | Stage with `data-foot="card"`: 24 + card + 16 + 20 + 12 | Envelope box (for W2) |
|---|---|---|---|
| XL | 352 x 496 | not used under 768 | 384 x 542 |
| M | 296 x 418 | 490 | 320 x 452 |
| S | 200 x 282 | 354 | 216 x 306 |

The object is never scaled to fit. A transform at rest would take the card's 11 px labels under the ramp's floor
(minor R17 was raised for exactly that in the email) and soften the type (finding 31). It steps between native
sizes.

Fixed heights on a phone, in px: top bar 48; heading 36 a line at 28, or 30 a line at 20; sub line 8 + 24 a line;
stage 490 or 354; actions 48 + 12 = 60; after block 14 + its lines + 16; the hint line, when shown, 8 + 18 a line.

### 4.3 The fit

`fitCouple()` runs after every paint of a couple scene, after the type has loaded, and when the small viewport,
the width or the words change. It never runs while a moment or a turn is playing. On a phone the words take one
of three forms:

- **a**: the heading at 28/36 and the sub line under it.
- **b**: the heading at 28/36; the sub line moves to the head of the after block.
- **c**: as b, with the heading at 20/30 (`is-20` on `#head`).

It tries each candidate size with each form, in this order, measures the first screen's natural height, and takes
the first that is at most the room (the small viewport minus the top bar):

| Level | Object | Words |
|---|---|---|
| 1, 2, 3 | larger candidate | a, b, c |
| 4, 5, 6 | smaller candidate | a, b, c |
| 0, `scroll: true` | smaller candidate | c; nothing fits, so the page scrolls and the actions block stays stuck to the foot (`is-scroll`) |

Candidates: 1024 and wider, XL then M. Under 1024, M then S. A candidate whose box is wider than the stage is
skipped (M is 320 wide, so it is skipped at 320). At 768 and wider only form a exists, so only levels 1 and 4 and
the scroll case exist, there is no after block and nothing sticks.

**The cap.** `data-fit-cap="m"` or `data-fit-cap="s"` on `[data-cp-stage]` removes every candidate larger than the cap.
The fit never picks above it. W2 sets it when its opening cannot be planned at the size the fit chose, then calls
`fitCouple(true)`; W1 ships no cap. With a cap of `s` at 1024 and wider the only candidate is S (level 7).

**The hint line.** After the pick, and only in form a, the fit shows the hint sentence under the turn control
(`is-why` on `[data-cp-first]`) if the first screen still fits with it. Otherwise the sentence stays in the DOM as
the control's description and is not painted (4.4).

So the order of giving is: the privacy line leaves the first screen first (it stays only when everything fits),
the hint sentence second, the sub line third, the heading's size fourth, the object's size fifth, and the scroll
last. The card is the gift, so it gives after the words do. The action never gives.

When form a fits and the after block fits under it too, the page takes `is-all` and does not scroll at all. Spare
height is split: half above the card, capped at 32 px, as the whole-pixel custom property `--lift`; the rest falls
under the turn control.

Predicted results. The heading's line count at 28 is derived from `evidence/01` (two lines at a 358 or 343 px
measure, three at 328 or 288). At 20 it is taken as two lines at every phone width, the sub line as two lines and
the privacy line as three. The hint column is for the baseline's sentence, which is close to the measure at 390
and may take two lines; the fit measures it, so either outcome is correct, and W4's shorter sentence fits more
often.

| Viewport | Room | Heading | Level (natural height) | Object | Sub line | Hint line | "Start your plan", top to bottom |
|---|---|---|---|---|---|---|---|
| 390x844 | 796 | 28, 2 lines | 1, `is-all` (678 + 84 = 762) | M, card 217 to 635 | in | shown if it needs 34 or less | 700 to 748, no scroll |
| 430x740 | 692 | 28, 2 lines | 1 (678) | M, card 207 to 625 | in | not shown (14 spare) | 680 to 728 |
| 390x664 | 616 | 20, 2 lines | 3 (610) | M, card 135 to 553 | after | never in form c | 604 to 652 |
| 393x660 | 612 | 20, 2 lines | 3 (610) | M, card 133 to 551 | after | never | 600 to 648 |
| 375x629 | 581 | 28, 2 lines | 4 (542) | S, card 219 to 501 | in | shown if it needs 39 or less | 569 to 617 |
| 360x640 | 592 | 28, 3 lines | 4 (578) | S, card 243 to 525 | in | not shown (14 spare) | 580 to 628 |
| 375x553 | 505 | 28, 2 lines | 5 (486) | S, card 153 to 435 | after | never in form b | 493 to 541 |
| 320x640 | 592 | 28, 3 lines | 4 (578) | S | in | not shown | 580 to 628 |
| 320x460 | 412 | 20, 2 lines | 0, scroll (474) | S | after | never | stuck at 400 to 448 while the page scrolls |
| 768x1024 | 960 | n/a | 1 | M | in | as baseline | as baseline |
| 1024x768, 1280x800, 1440x900 | 704, 736, 836 | n/a | 1 | XL | in | as baseline | as baseline |

The card rows are for the hint line not shown; when it is shown the card sits up to half its height higher.

At 375x553: the S card, the heading at 28, the turn control and the action are all in the first screen with
nothing cut. The sub line and the privacy line are one short scroll below. That is the stated behaviour for the
smallest current phone. At 393x660 the fit has 2 px to spare; if a real device shows less, it steps to S with the
full words (level 4), which is still a whole first screen.

Two limits, stated so nobody finds them by surprise:

- **A short desk window** steps XL to M by the same rule when XL's natural height no longer fits. That is new
  behaviour below the gated desk sizes only. If the fit returns anything but the baseline size at 768x1024,
  1024x768, 1280x800 or 1440x900, stop and report it. Do not tune the desk to make it pass.
- **A phone on its side** (844x390, for example) is 768 or wider, so it takes the two-column layout, scrolls, and
  the action sits in the words above the fold's edge. W1 does not design that case. It is logged at 844x390, not
  gated, and listed in section 11 as open.

The code. This is the one place where the approach is not obvious.

```js
/* The couple's first screen is fitted to the visible viewport. Native sizes only; nothing is scaled. */
var FIT = null, fitKey = "", afterFit = null, fitQueued = false, SIZES = ["xl", "m", "s"];
function fitParts() {
  var first = $("[data-cp-first]"); if (!first) return null;
  var page = first.closest(".cp-page"), stage = $("[data-cp-stage]", first), ob = stage && $(".obj", stage);
  if (!ob) return null;
  return { first: first, page: page, stage: stage, ob: ob, words: $("[data-cp-words]", first), sub: $("[data-cp-sub]", page),
    aft: $("[data-cp-after]", page), h1: $("[data-head]", first), top: $(".cp-top", page) };
}
/* what the fit depends on from outside itself; read after a fit and compared before the next */
function fitKeyOf(p) {
  return [view().small, innerWidth, p.h1 ? p.h1.offsetHeight : 0, p.sub ? p.sub.offsetHeight : 0, p.aft ? p.aft.offsetHeight : 0,
    p.first.getAttribute("data-lead"), p.stage.getAttribute("data-foot"), p.stage.getAttribute("data-fit-cap")].join(":");
}
function busy() { return MOMENT.length > 0 || !!(TURN && TURN.some(function (a) { return a.playState === "running"; })); }
function fitCouple(force) {
  var p = fitParts(); if (!p) { FIT = null; fitKey = ""; return null; }
  if (!force && FIT && fitKeyOf(p) === fitKey) return FIT;            /* nothing that matters has changed: touch nothing */
  var two = innerWidth >= 768, H = view().small, room = H - p.top.offsetHeight;
  var base = innerWidth >= 1024 ? ["xl", "m"] : ["m", "s"], cap = p.stage.getAttribute("data-fit-cap"), k = SIZES.indexOf(cap);
  var sizes = k < 0 ? base : base.filter(function (s) { return SIZES.indexOf(s) >= k; });
  if (!sizes.length) sizes = [cap];
  var forms = two ? ["a"] : ["a", "b", "c"];
  var setSize = function (s) { p.ob.classList.remove("is-xl", "is-m", "is-s"); p.ob.classList.add("is-" + s); };
  var setForm = function (f) {
    if (two) return;
    if (p.sub && p.words && p.aft) { if (f === "a") { if (p.sub.parentElement !== p.words) p.words.appendChild(p.sub); } else if (p.sub.parentElement !== p.aft) p.aft.insertBefore(p.sub, p.aft.firstChild); }
    if (p.h1) p.h1.classList.toggle("is-20", f === "c");
  };
  var natural = function () { p.first.classList.add("is-measuring"); var h = p.first.offsetHeight; p.first.classList.remove("is-measuring"); return h; };
  p.first.style.setProperty("--lift", "0px"); p.first.classList.remove("is-scroll", "is-why"); p.page.classList.remove("is-all");
  var pick = null;
  for (var i = 0; i < sizes.length && !pick; i++) {
    setSize(sizes[i]);
    if (p.ob.offsetWidth > p.stage.clientWidth) continue;
    for (var j = 0; j < forms.length && !pick; j++) { setForm(forms[j]); var n = natural(); if (n <= room) pick = { size: sizes[i], form: forms[j], need: n }; }
  }
  var scroll = !pick;
  if (scroll) { var s = sizes[sizes.length - 1], f = forms[forms.length - 1]; setSize(s); setForm(f); pick = { size: s, form: f, need: natural() }; p.first.classList.add("is-scroll"); }
  var afterH = !two && p.aft ? p.aft.offsetHeight : 0;
  var all = !two && !scroll && pick.form === "a" && pick.need + afterH <= room;
  p.page.classList.toggle("is-all", all);
  var left = scroll ? 0 : room - pick.need - (all ? afterH : 0), why = false;
  if (!two && !scroll && pick.form === "a") {                         /* the hint line shows only where it costs nothing else */
    p.first.classList.add("is-why"); var n2 = natural();
    if (n2 - pick.need <= left) { why = true; left -= n2 - pick.need; pick.need = n2; } else p.first.classList.remove("is-why");
  }
  var lift = two ? 0 : Math.max(0, Math.min(32, Math.floor(left / 2)));
  p.first.style.setProperty("--lift", lift + "px");
  fitObjects(p.page);
  var level = scroll ? 0 : (SIZES.indexOf(pick.size) - SIZES.indexOf(base[0])) * 3 + forms.indexOf(pick.form) + 1;
  p.first.setAttribute("data-level", level);
  var prev = FIT;
  FIT = { scene: O.scene, vh: H, room: room, size: pick.size, form: pick.form, sub: pick.form === "a" ? "in" : "after",
    head: two ? null : pick.form === "c" ? 20 : 28, why: why, level: level, scroll: scroll, all: all, lift: lift, need: pick.need, cap: cap || null };
  fitKey = fitKeyOf(p);
  if (afterFit) afterFit(FIT, prev);                                  /* W2 registers here to plan its opening again */
  return FIT;
}
/* Ask for a fit from an event. It never settles anything, and it never fits under a running moment or turn. */
function requestFit() {
  var p = fitParts(); if (!p) return;
  if (FIT && fitKeyOf(p) === fitKey) return;                          /* a sliding browser bar changes neither the small viewport nor the width */
  if (!busy()) { fitCouple(); return; }
  if (fitQueued) return;
  fitQueued = true;
  var again = function () { fitQueued = false; requestFit(); };
  if (MOMENT.length) after(again);                                    /* AFTER is flushed when the moment lands (settleMoment, line 907) */
  else Promise.all(TURN.map(function (a) { return a.finished; })).then(again, again);   /* a turn is free: it is not in MOMENT */
}
```

When it runs:

1. `paint()`: call `fitCouple(true)` on the line before `fitObjects($("#app"))` (line 1979). Straight after it,
   re-attach one `ResizeObserver` (created once, guarded by `window.ResizeObserver`) to every `[data-cp-words]`
   and `[data-cp-after]`; its callback is `requestFit`. The key check stops the loop that moving the sub line
   would otherwise cause.
2. The resize listener (line 2098). Leave the bucket branch as it is, with one addition (`TURN = null;` before
   its `paint`). After the two existing `else if` lines add a final `else requestFit();`. A resize never calls
   `settleAll()` unless the bucket changed. On a phone the browser's bar sliding fires `resize` with the same
   width and the same small viewport: the key is unchanged and nothing happens, so a scroll during the arrival, a
   turn or W2's opening changes nothing.
3. `bucket()` (line 2096) becomes
   `(phone() ? "p" : !desk() ? "t" : !roomy() ? "n" : wide() ? "w" : "d") + (desk() && innerHeight >= 860 ? "h" : "l")`.
   The height class is read only by the show view at desk width (line 1567), so it counts only on a desk. On a
   phone a bar sliding across 860 no longer repaints the page.
4. Boot (lines 2115 to 2126). For `redeem` and `flipped` when `O.at === null`: after `go(O.scene, false)`, set
   `visibility: hidden` on `[data-cp-stage]` only (the words and the action are never hidden), and on `fontsIn`
   (the existing promise, capped at 1500 ms) call `fitCouple(true)`, clear the visibility, then `play("redeem")`
   if the scene is `redeem`. Reason: the first paint measures the fallback face, and a card that changed size
   80 ms into its own arrival would break the arrival's pixel keyframes. The mint already does this at line 2122.
   With `?at=` set, play at once as today: the shooting script waits for the type and then calls `replay()`, which
   paints and fits again.

What W2 inherits, and must not rebuild:

- The hooks in the table at the head of 4.2, the `--vh` unit, the `#svh` probe and `view()`.
- `data-lead="stage"` on `[data-cp-first]` puts the stage first and the words second on a phone. The CSS is
  written above. The actions block stays last.
- `data-foot` on the stage says what the stage reserves. W1 ships `card`. W2 may add a value of its own (for a
  stage that reserves the whole envelope box) with one rule on `.cp-obj[data-foot="…"] .obj.has-env`. `fitCouple()`
  needs no change, because it measures whatever blocks are present. A words block that is absent or `hidden`
  measures 0; words at opacity 0 keep their place and are measured.
- **Size and heading come from the fit, and from nowhere else.** W2 writes no height threshold of its own. To ask
  for a smaller object it sets `data-fit-cap` on the stage and calls `fitCouple(true)`; it never repaints the object
  at another size and never sets a size class.
- `afterFit = function (now, before) { … }` is called at the end of every fit that ran (not on an early return).
  W2 registers it to plan its opening again and rewrite its offsets while the envelope is still sealed. During an
  opening no fit runs, so it is never called mid-opening.
- `fitCouple(true)` must be called after W2 changes `data-lead`, `data-foot`, `data-fit-cap`, the strings, or which
  blocks exist (for example at the couple's press). It returns the record the gate reads.
- The rule that the object's size never changes while a moment or a turn runs, and that a resize never settles.
- The actions block's and the stage's paddings as written: W2 changes neither the 12 px under the turn control
  nor the missing top padding of the actions block without re-running gate HIT-02 on `turn-btn`.

### 4.4 The turn control (minors C-12 and R11): W1's structure, W4's words

**Under 768.** One control under the card replaces the full-width "Turn it over" button. In the DOM it comes
before the card, as the wide button does at 768 and wider, and CSS places it under the card (`order: 2` in the
stage's flex column). So at every width the walk is: Turn it over, then the card with Copy code when the back
shows. After a turn, the code and Copy code are the next thing a keyboard or a screen reader reaches. This is the
order gate A11Y-07 asks for.

```html
<div class="cp-turn">
  <button type="button" class="tl" data-turn aria-pressed="false" aria-controls="card" aria-describedby="turn-why"><i class="mk" aria-hidden="true"></i>Turn it over</button>
  <p class="cp-why" data-hint>
    <span class="s13 hint-t" id="turn-why" data-hint-t data-face="front"><span data-h="front">…hintText("front")…</span><span data-h="back" aria-hidden="true">…hintText("back")…</span></span>
  </p>
</div>
```
```css
.cp-turn .tl { gap: 8px; height: 20px; scroll-margin-bottom: 90px; }
.cp-turn .mk { flex: none; width: 10px; height: 10px; border-radius: 2px; background-color: #4f46e5; }
.cp-turn .tl[aria-pressed="true"] .mk { background-color: #ffffff; }
.cp-why { margin-top: 8px; max-width: 100%; text-align: center; }
/* not painted, still the control's description: the same clip as .sr (line 101) */
[data-cp-first]:not(.is-why) .cp-why { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
```

The `.hint-t` span is the one the 768 layout already has (line 1743, two stacked sentences), so `setHint()` (line
1863) keeps the sentence in step with the face at every width with no change. `.tl` (line 116) is 15/20 at weight
600 with a 1 px underline, and its `::after` (line 117) grows the hit area to 44 px high. The label is constant;
`aria-pressed` carries the state, as today. `turn()`, the click handler (line 2067) and the press feedback (line
2085) already key on `[data-turn]`. The control is painted from the first frame, as the wide button is today; only
the hint sentence carries `data-hint` and arrives with the tease at 1800.

**768 and wider.** The 56 px button and the hint line stay where they are. The hint's `.hint-t` gains
`id="turn-why"` and the button gains `aria-describedby="turn-why"`, so the description is the same thing at every
width.

**The strings.** W1 changes three, each as little as a rule allows. Every one is W4's to replace when the rebuilt
cover gives the turn a better reason, and no W1 assertion pins their wording:

| Where | Today | W1 | Why |
|---|---|---|---|
| `hintText("front")` (line 1734) | A fine-pointer and a coarse-pointer sentence | One sentence for every pointer, the fine-pointer one: "Your code is on the back. Turn the card over to see it." Delete `fine` (line 1732). | The card is not a control for assistive technology, so "Tap the card" was wrong for some readers (minor R11). |
| `hintText("back")` | "Turn it over again for the front." | Unchanged. | |
| `turn()` live sentence, to the back (line 1891) | "…It holds your code, with Copy code under it." | "The back of the card is showing. It holds your code, with a Copy code button." | Copy code sits above the code, not under it (minor R11). The sentence no longer states a position. |

The front sentence still holds the word "code", so gate OBJ-15 stays red until W4, which owns it.

### 4.5 The arrival until W2 lands

W1 does not touch `playRedeem()`: no duration, no delay, no keyframe. W2 replaces the whole timeline, and finding 4
(the opening crossing the page's words) is W2's from the day it is found to the day it is closed. In the meantime
the baseline's arrival plays into the new layout and ends on it, because every moment ends where the DOM is. The
card now rests 24 px under the words, so the crossing is neither fixed nor newly caused by W1. The builder
measures it once at 390x664 (the largest overlap between a painted envelope part and a painted `[data-w]` box,
from `__gift.at(t)` in steps of 100) and writes the number in the pass report, so W2 starts from a measurement.
W1 adds no assertion about it and no interim retiming for W2 to undo.

### 4.6 The start page

`.su` (line 549) is absolute and fills a page that clips (line 524), so on a short phone its centred contents are
cut at the top and cannot be reached. Put it in flow:

```css
.su { position: relative; z-index: 20; flex: 1; display: flex; flex-direction: column; min-height: var(--vh); background-color: #ffffff; }
```

`.leave` (line 568) and `.paper` (line 569) stay absolute over it. The stand-in's `.su-in` becomes
`<main class="su-in" id="main">`. The page then grows and scrolls when it must. W3 owns the hand-off's motion and
W5b the stand-in's contents; both inherit an in-flow `.su`. The leaving page inside `.leave` is a copy of the
couple's page, so `fitCouple()` fits it to the same result and the paper leaves from the right place.

### 4.7 The dead end (finding 5; the first half of minor CR-13)

Words first in the DOM at every width; a small envelope second.

- `goneHTML()` (lines 1947 to 1950): emit `.gone-words` before `.gone-obj`, both inside
  `<main class="cp-main" id="main">` around `.gone-hero`.
- Object size (line 1946): `phone() ? "s" : "m"`. The inline `--gfd` (line 1948) becomes `64px` for S and stays
  `112px` for M. It is the room the open liner needs above the pocket (the S liner stands about 62 px).
- The started reading's envelope is `env: "used"` in place of `env: "broken"`. It is a rename plus one removal:
  replace `env-broken` with `env-used` at lines 329, 330, 353, 384 and 386, and `"broken"` with `"used"` at lines
  1187, 1189, 1193 and 1946. At line 387 `.env-broken .seal.is-w` becomes `.env-used .seal`, so no seal and no
  half seal is painted. At line 388 drop `.env-broken .seal.is-b` from the list. Delete line 389. The liner stays
  indigo, because only `.env-open` greys it (line 320). W1 draws nothing new on this envelope: the seal's bed and
  the seams are W4's, on this same state.
- Its label (line 1946) loses the words that are no longer true: "An opened envelope with nothing inside". The
  withdrawn reading's label and drawing are unchanged. The label is W4's to revise with its drawing.
- Layout:

```css
.gone-hero .gone-words { grid-column: 2; grid-row: 1; }   /* the desk keeps envelope left, words right */
.gone-hero .gone-obj { grid-column: 1; grid-row: 1; }
/* in the max-width: 1023px block, replacing line 728 */
.gone-words { margin-top: 0; max-width: 560px; }
.gone-obj { margin-top: 40px; }
/* in the max-width: 767px block, replacing lines 804 and 805; keep 806 */
.gone-hero { padding: 8px 16px 32px; }
.gone-words .p17 { margin-top: 12px; }
.gone-words .cp-help { margin-top: 20px; }
.gone-obj { margin-top: 24px; }
```

No sentence on the page changes. Predicted at 390x664: heading 56 to 128, sentence 140 to 212, help line 232 to
250, liner point about 276, pocket 338 to 644. At 360x640 the sentence takes a fourth line and the pocket's foot
is cut by the fold, which is acceptable for a second object. From 768 to 1023 the words now come first too, with
the M envelope under them.

### 4.8 The dead tap zone (finding 14)

The culprit is `.o-liner` (line 316): a box the size of the flap that sits above the envelope's top edge. When the
envelope is sealed its child is turned away and invisible, but the box still takes the pointer, and on the phone
mint it lies over "Give another". The object is decoration: it never takes the pointer. Only a card that is out
can. Add after line 390:

```css
.obj { pointer-events: none; }
.o-card { pointer-events: auto; }
.env-sealed .o-card { pointer-events: none; }
```

`pointer-events` inherits, so the liner, the body, the flap, the seal layer, the light and the object's own box
all stop taking the pointer, and the card's subtree takes it back. The card on the couple's page (`.env-out`)
still turns when pressed, and Copy code on its back still works. This also keeps the object's box, which is the
envelope's size and so reaches 17 px below the card, from lying over the turn control. W2 will make the seal a
control (`button#open-seal[data-open]`, inside the seal's layer `.o-sealb`): it re-enables pointer events on that
one element and adds it to W1-T02's allowed list.

### 4.9 The compact shelf, the phone mint and the flight (finding 26)

There is always exactly one shelf and it always holds 80 squares (T10). Compact means smaller tiles in a better
place, never a second shelf and never a summary row. `[data-new-seat]`, `[data-next-seat]` and the `data-seat`
indices are `shelfHTML`'s and do not change, so W3's flight and W5a's counts find the same squares in every form.

| Width | Where the year sits | Numeral | Tile, gap | Shelf box |
|---|---|---|---|---|
| 1380 and wider | third column | baseline | 24, 4 | 276 x 220 |
| 1200 to 1379 | third column | baseline | 20, 4 | 236 x 188 |
| 768 to 1199 | left column, after the screen's actions, before the register | 64/64 | 12, 4 | 156 x 124 |
| 390 to 767 | right of the envelope, in `.ph-year` | 96, as baseline | 9, 3 | 117 x 93 |
| 360 to 389 | right of the envelope | 64/64 | 7, 3 | 97 x 77 |
| under 360 | a strip under the envelope | 64/64 | 12, 4 | 156 x 124 |

Compact squares (every row but the first two) take radius 2 and thinner marks:

```css
.is-compact .seat, .is-compact .seat > b, .is-compact .seat > s, .ph-year .seat, .ph-year .seat > b, .ph-year .seat > s { border-radius: 2px; }
.is-compact .seat.is-given > b, .ph-year .seat.is-given > b { box-shadow: inset 0 0 0 1px var(--fg); }
.is-compact .seat.is-failed > b, .ph-year .seat.is-failed > b { box-shadow: inset 0 0 0 1px var(--fg), 0 0 0 1px var(--bg), 0 0 0 2px #ef4444; }
.is-compact .seat.is-next::after, .ph-year .seat.is-next::after, .is-compact .seat > s.was-next, .ph-year .seat > s.was-next { border-radius: 2px; box-shadow: 0 0 0 1px var(--bg), 0 0 0 3px var(--acc); }
```

Read lines 459 to 465 first and mirror each baseline state rule; the block above gives the values, the baseline
gives the selectors that exist.

**768 to 1199.** `yearHTML(after, "compact")` returns:

```html
<section class="year is-compact" aria-labelledby="y-k" data-year>
  <p class="lab" id="y-k">Your plans this year</p>
  <div class="yc-row">
    <div class="yc-fig"><!-- numeralHTML(after) --><p class="unit">Left of 80</p><p class="s13"><!-- figSwap, as line 1325 --> of 80 given. They renew on 1 March 2028.</p></div>
    <!-- shelfHTML(after) -->
  </div>
  <!-- legendHTML(after), unchanged -->
</section>
```
```css
.year.is-compact { margin-top: 24px; padding-top: 12px; box-shadow: inset 0 1px 0 var(--rule2); }
.year.is-compact .yc-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; margin-top: 8px; }
.year.is-compact .numeral { font-size: 64px; line-height: 64px; letter-spacing: -0.04em; }
.year.is-compact .unit { margin-top: 8px; font-size: 11px; line-height: 16px; }
.year.is-compact .s13 { margin-top: 8px; max-width: 168px; }
.year.is-compact .shelf { --tile: 12px; --tgap: 4px; flex: none; margin-top: 4px; }
.year.is-compact .lgd { margin-top: 12px; }
.year.is-compact + .reg { margin-top: 24px; }
```

The full form (1200 and wider) also gains `data-year` on its `section`. The compact form is a sibling of the
register and takes the register's rule and label style, so the left column reads as the venue's books (the year,
then the register) and the right column is the object. `mintWords` takes one options argument in place of `reg`:
`mintWords({ mid: "", reg: "", lead: true })`. `mid` is emitted between `.acts-note` (line 1401) and `reg`; `lead:
false` leaves out the `.p17` sentence. So 1200 and wider calls `mintWords({ reg: regHTML() })`, 768 to 1199 calls
`mintWords({ mid: yearHTML(true, "compact"), reg: regHTML() })`, and the phone calls `mintWords({ lead: false })`.
In `giveHTML()` the compact year goes inside `.cw` after the form. Delete `.year { grid-column: 1 / -1; }` at
lines 710 and 738 and the `row-gap` at lines 709 and 735. "One square is one plan." (`.lgd-note`) is left out of
the compact form only, as the baseline's phone shelf already leaves it out.

The fold promise below 1200 is for the mint, where finding 26 lives. On the give screen the compact year follows
the form and may sit below the fold at 1024x768; the form is that screen's job.

Predicted for the mint at 1024x768 (from `evidence/12`): note ends 362; year 386 to about 602 with the numeral at
420 to 484 and the shelf's third row, where square 24 sits, at about y 458, x 504 to 516; register from about 626;
the new row about 662 to 730. At 768x1024 the same block, with the square at about x 280 to 292. The square's
centre is then about 340 px from the seal's centre at both sizes, inside the 538 px between centres that W1
holds at 768 and wider. That figure is a chord: a curved path is about 1.07 of its chord, so a 538 px chord
keeps the path inside the 576 px W3's flight allows there.

**Phones.** The mint's first screen must hold the heading, both actions, the seal, the numeral and the square. In
`mintHTML()` (lines 1408 to 1412) the order becomes: kicker, heading, actions, the note (all from
`mintWords({ lead: false })`); then the row; then the legend; then the sentence "Their plan is made and in your
register. Show the link and code when you hand it over." as `<p class="p17 made-more">`, word for word as line
1399 has it; then the register. The actions stay in flow under the heading. They are not moved into a sticky bar:
"Make their plan" sits in a sticky bar at the foot of the give screen (line 765), and a second tap in the same
place must never show a code.

```html
<div class="ph-row" data-ph-row>
  <div><!-- mintEnv() --></div>
  <section class="ph-year" aria-labelledby="y-k" data-year>
    <p class="sr" id="y-k">Your plans this year</p>
    <!-- numeralHTML(true) --><p class="unit">Left of 80</p><!-- shelfHTML(true) -->
    <p class="s13"><!-- figSwap(23, 24, true, "fig") --> of 80 given. They renew on 1 March 2028.</p>
  </section>
</div>
<!-- legendHTML(true), unchanged -->
```
```css
/* inside max-width: 767px; replaces lines 761, 767 to 771, 774 and 775; keep 772 and 773 */
.acts { margin-top: 20px; gap: 10px; }
.ph-row { display: flex; gap: 16px; align-items: flex-start; margin-top: 20px; }
.ph-year { min-width: 0; padding-top: 4px; }
.ph-year .unit { margin-top: 8px; }
.ph-year .shelf { --tile: 9px; --tgap: 3px; margin-top: 12px; }
.ph-year .s13 { margin-top: 10px; }
.ph-row + .lgd { margin-top: 16px; }
.made-more { margin-top: 16px; }
@media (max-width: 389px) { .ph-row { gap: 12px; } .ph-year .numeral { font-size: 64px; line-height: 64px; letter-spacing: -0.04em; } .ph-year .shelf { --tile: 7px; } }
@media (max-width: 359px) { .ph-row { flex-direction: column; align-items: center; }
  .ph-year { width: 100%; display: grid; grid-template-columns: auto auto; justify-content: space-between; column-gap: 16px; }
  .ph-year .numeral, .ph-year .unit, .ph-year .s13 { grid-column: 1; }
  .ph-year .shelf { --tile: 12px; --tgap: 4px; grid-column: 2; grid-row: 1 / span 3; margin-top: 0; } }
```

Predicted, default names, no scroll:

| Viewport | Actions | Numeral | Square 24 | Seal | Envelope |
|---|---|---|---|---|---|
| 390x664 | 236 to 342 | 396 to 492 | 9 px at about x 284, y 552 | 498 to 538 | 392 to 698, foot cut by the fold |
| 360x640 | 236 to 342 | 396 to 460 | 7 px at about x 274, y 516 | 498 to 538 | 392 to 698 |
| 375x553 | 236 to 342 | 396 to 460 | about y 516 | 498 to 538 | cut at 553 |

The square's centre is about 165 px from the seal's centre at 390 wide, inside the 239 px between centres that
W1 holds under 768 (a chord again; it keeps the path inside the 256 px W3's flight allows there). With the stress label the heading takes a third line and everything moves down 40 px; the square is still
above the fold at 390x664 and 360x640. At 375x553 the seal, the numeral and both actions are in view and the
square's row is near the fold: stated, not promised.

**The flight.** Delete line 1506 of `flight()`. The square always flies from its seat to the flap. At every gated
size both ends are now in view; where a visitor has scrolled both ends away, nothing is seen and nothing is lost.
On a phone the square grows from 9 px (or 7) to the 40 px seal over the existing duration. W3 owns its timing, its
path, its peak speed and minor R04. W1 changes no time in `playMint()` or `flight()`.

**Breakpoints in script.** Add `var roomy = function () { return innerWidth >= 1200; };` after line 943.
`bucket()` gains the 1200 boundary as written in 4.3, so a resize across 1200 repaints. `giveHTML()` and
`mintHTML()` choose the year's form with `roomy()`.

**What W1 leaves to W5a here.** The captions that say "the ringed square" (lines 1347 and 1360), the legend's
entries, the shelf's `aria-label`, the kicker's count and the register's count (minors V13 and V16) are W5a's
and stay as the baseline has them. W1 builds no part of V13, V14 or V16 (ruling J16). The legend in the compact forms is `legendHTML()` unchanged.

### 4.10 Reflow at 320 (minor R13)

320 CSS px is the reflow case (a 1280 desk at 400 percent). It gets no fold promise, only: nothing clipped, no
sideways scroll of the page, all 80 squares.

- `.mplaces ul` under 360: `justify-content: flex-start; overflow-x: auto; scrollbar-width: none;` and
  `.mplaces ul::-webkit-scrollbar { display: none; }`. The current place stays in view; focus scrolls the row.
- The year stacks under the envelope (the `max-width: 359px` rule in 4.9), with the numeral at 64.
- W5a keeps the handover screen inside 320 when it rebuilds it. The assertion is W1-S06 and it runs on every scene.

### 4.11 The sweep: exact fixes

**The S envelope's height.** Line 159: `--eh: 305px` becomes `--eh: 306px`. The S card then sits 12 px inside its
envelope, not 11.5, so every S card lands on whole pixels. W1 is the first workstream to lay a page out around the
S object, so the token is W1's; W4 finds it done.

**Minor R08.** `figSwap()` (line 1311): the old span becomes `<span class="d-old" data-old aria-hidden="true">`.
`numeralHTML()` is already hidden as a whole (line 1321).

**Minor MO-14, and the rule it is read by.** "Opacity and transform only" is read strictly, for animations and
transitions alike; no exception is listed. Line 124 becomes
`html.anim .btn, html.anim .btn-give { transition: transform 80ms var(--ease); }`. Delete line 125 and line 141: a
link's underline and a field's ring change at once, and the field's ring is its focus state, which must never
animate. W1 owns these three lines; no later workstream restores them. The hover answer becomes a layer that
fades:

```css
.btn, .btn-give { isolation: isolate; }   /* so the layer below can sit under the label and over the button's own ground */
.btn::before, .btn-give::before { content: ""; position: absolute; z-index: -1; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; }
.btn::before { background-color: var(--wash, rgba(255, 255, 255, 0.06)); }
.btn.is-solid::before { background-color: transparent; box-shadow: 0 0 0 1px var(--rule2); }
.btn-give::before { box-shadow: 0 0 0 1px #6366f1; }
.btn.is-text::before { content: none; }   /* the cover's text button has no hover ground (line 311) and keeps none */
html.anim .btn::before, html.anim .btn-give::before { transition: opacity 140ms var(--ease); }
@media (hover: hover) and (pointer: fine) { .btn:not(:disabled):hover::before, .btn-give:not(:disabled):hover::before { opacity: 1; } }
```

Delete lines 119 to 121 (keep 122: `.tl`'s underline still changes on hover, at once). Remove the resting
`box-shadow: 0 0 0 1px rgba(99, 102, 241, 0)` from line 113. Line 311 stays as it is. `.btn` and `.btn-give` are
already positioned (lines 109 and 113), and no `.btn` variant uses `::before` at the baseline (the text button
uses `::after`, line 309).

**Minor R07.** The check. `CHECK` (line 1231) becomes
`<span class="chk-w"><svg class="chk" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.4 4.8 9 10 3"/></svg></span>`.
That markup, `.chk-w > svg.chk` with nothing between, is the one every later workstream uses. CSS:
`.chk-w { flex: none; display: inline-block; width: 12px; height: 12px; overflow: hidden; }`; `.chk` (line 134)
becomes `display: block; width: 12px; height: 12px;`; line 135 loses `stroke-dasharray` and `stroke-dashoffset`.
In `doCopy()` line 1252 becomes two animations of 220 on the settle curve, both `free`, `fill: "none"`: `.chk-w`
from `translateX(-100%)` to `none`, and `.chk` from `translateX(100%)` to `none`. The two cancel, so the tick
stays still while its window opens from the left. W3 may retime these two animations inside the ladder; it does
not change the markup. Also delete line 1933 (the `visibility` keyframe): the paper sheet and the new page already
cover the leaving page, and R09 covers focus.

**Minor R09.** In `playStart()`, straight after line 1910:

```js
if (leave) { leave.setAttribute("inert", ""); leave.setAttribute("aria-hidden", "true"); $$("[id]", leave).forEach(function (el) { if (el.id !== "card") el.removeAttribute("id"); }); }
var nh = $("#head"); if (nh) nh.focus({ preventScroll: true });
```

**Minor R10.** One `main` per page. The couple's pages as in 4.2, 4.6 and 4.7. Print: line 1654's
`<div class="pr g-ink">` becomes `<main class="pr g-ink" id="main">`. Email: line 1702's `<div class="mail">`
becomes `<main class="mail" id="main">`; nothing inside the email changes. The venue's shell already has one (line
1287). Line 1590: `paint(handHTML(true), "handover")`, so the scene and the title follow the press. Add
`function focusHead() { var h = $("#head"); if (h) h.focus({ preventScroll: true }); }` and call it after
`go(...)` at lines 2065 and 2077.

**Minor R06, a stopgap.** Two rules, invisible, and the same repair W4's bookplate makes for good:

```css
.b-row { position: relative; z-index: 1; }                     /* line 306: the Copy target sits over the code line, not under it */
.obj.is-s .btn.is-text::after { inset: -14px -10px; }          /* 16 px line + 28 = 44 at S */
```

W1 touches nothing else on the cover: no colour, no label, no code element, no note.

**Minor R12.** After the print block (line 619):

```css
@media (forced-colors: active) {
  .face, .o-body, .seal, .btn, .btn-give, .field, .how, .seat, .su-form, .qr-tile { outline: 1px solid CanvasText; outline-offset: -1px; }
  .btn-give, .btn.is-solid { outline-width: 2px; outline-offset: -2px; }
  .seat.is-started > b { background-color: CanvasText; }
  .seat.is-given > b { outline: 2px solid CanvasText; outline-offset: -2px; }
  .seat.is-next::after { outline: 2px solid Highlight; outline-offset: 1px; }
  .of-edge polyline, .ob-seams polyline { stroke: CanvasText; }
  [data-turn][aria-pressed="true"], .how-b.is-on { background-color: Highlight; color: HighlightText; }
  .qr-tile, .qr { forced-color-adjust: none; }
  :focus-visible { outline: 2px solid Highlight; outline-offset: 3px; }
  [tabindex="-1"]:focus-visible { outline: none; }
}
```

Every selector in it exists at the baseline (`.how-b.is-on` 441, `.qr-tile` 515, `svg.qr` 1116, `.ob-seams` 326,
`.of-edge` 354). The focus rule comes last inside the block so the object outlines cannot hide a focus ring.

### 4.12 The other readers

- **Reduced motion.** The layout and the fit are identical. Nothing in W1 adds motion. The stage still waits for
  the type before it shows (visibility is not motion), then the existing fades of at most 220 run. The Copy check
  under reduced motion is unchanged: `A()` returns nothing without `html.anim`, and the label's 140 fade at line
  1260 still runs. W2 owns the stills.
- **Keyboard.** Phone: Turn it over, Copy code (back only), Start your plan. 768 and wider: Start your plan,
  Turn it over, Copy code, as today. At every width Copy code is the next stop after the turn control. Every
  in-page scene change puts focus on the new heading. When the actions block is stuck (the scroll case), the
  `scroll-margin-bottom` of 90 px on the turn control and the after block keeps a focused control clear of it.
- **Screen reader.** One `main` and one `h1` per page. The turn button has its constant name, `aria-pressed`, and
  the hint's current sentence as its description, whether or not the sentence is painted. Old digits are hidden.
- **`?names=0`.** Names appear only on the card, so every height in 4.3 is the same. The gate runs the fit at
  390x664 and 360x640 with `names=0` too.
- **Long names.** On the couple's page they sit on the card, where `fitObjects` already steps the monogram; the
  fit is unaffected. Long names on the venue's side are W5a's (minor V14).
- **Text spacing.** The observer asks for a fit when the words grow; the card steps down or the page scrolls with
  the action stuck. The card's own growth is W4's (finding 32): W4 calls `fitCouple(true)` after it grows.
- **The lab's bar (`?nav=1`).** It sits above the page and is not part of the room. With it on, the page is taller
  than the viewport by the bar's height. The gate runs without it.

## 5. Build notes for Opus 5.5

Work in this order. Each step is one reviewable change. The builder commits nothing; the reviewer commits the
pass as one commit once the gate is green. Red-first proof uses `--rev=<the commit the pass started from>`. Each
step carries its gate wiring (7.1): the roles it adds to `gift/gate/selectors.json`, the assertions it adds to
`gift/check-gift.mjs` with their entries in `gift/gate/expect-baseline.json`, and proof that each new assertion
is red at that revision (W0's rule for adding an assertion). The builder changes only `gift/gift-h.html`, W1's
own rows in `gift/gate/` by W0's procedure, and W1's own section of `gift/gift-h.notes.md` (PLAN.md section 6).
The gate runs with `--stage=W1` after each step.

1. **The unit, the probe and `view()` (4.1).** A pure replace. Frames at 1440x900 and 1280x800 must not change by
   a pixel.
2. **Pointer events (4.8).** Three lines. Closes finding 14.
3. **The S token (4.11).** One number. Check the phone give card, the phone mint and the phone show view still
   pass their gate rows.
4. **The couple's page.** First add `main`, the hooks and `#turn-why` to the `big` markup and confirm nothing
   moves. Then the phone markup and CSS (4.2), the turn control and the three strings (4.4), `fitCouple()`,
   `requestFit()`, `bucket()`, the observer and the boot change (4.3), the fix to `fitObjects` (trap 2), and the
   Copy stopgap (4.11).
5. **The start page (4.6)** with minor R09 and the deleted keyframe from minor R07.
6. **The dead end (4.7).**
7. **The venue's side (4.9, 4.10).** `roomy()` first, then the compact year at 768 to 1199, then the phone mint,
   then delete line 1506, then 320.
8. **The sweep (4.11)**, smallest first: minor R08, minor R10, minor MO-14, the check in minor R07, minor R12.
   Then `__gift.fit()`, `__gift.names()` and `__gift.view()` (section 6).
9. **The record.** In W1's own section of `gift/gift-h.notes.md`, the only part of the notes the builder may
   edit, record that S is 216 by 306 and that the phone mint's "flight only when its seat is on screen" line no
   longer holds, and add every delegated decision from section 9 under that label, in the words "the builder" and
   "the reviewer". Name in the pass report the lines elsewhere in the notes that these supersede (the sizes
   table, the motion notes); the reviewer changes those when it accepts the pass. List in the pass report the
   stills, moments, states and sizes the presentation needs: the couple's stills at 390x664, 360x640 and 375x553,
   and 320x640 for reflow. Do not edit `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or
   `gift/audit-h/elevate.config.json`; Fable 5.2 applies the list as W6 after this step (PLAN.md section 13,
   ruling J15). Also write in the pass report the overlap number of 4.5, the two limits of 4.3, and the strings
   W1 changed (the three of 4.4 and the shortened label of 4.7), so the reviewer can check each against the copy
   rules. The two that are only spoken (the live sentence of 4.4 and the label of 4.7) are listed as spoken, with
   their entries `w1-turn-live` and `w1-gone-label` in `gift/gate/proposals.json` marked `spoken` (7.1, ruling
   J33). Do not edit `gift/GIFT-BRIEF.md`: section 10's rows go in with the plan's one brief commit (step 3),
   which Fable 5.2 writes before this pass starts.

Traps.

1. **Never fit during a moment, and never settle to fit.** The arrival, the turn and the hand-off write pixel
   keyframes from the object's box at the time they start. `fitCouple()` runs before `play()`. Anything that
   asks for a fit from an event goes through `requestFit()`, which waits. Do not call `settleAll()` from the
   resize listener outside the bucket branch, and do not queue a fit behind a turn with `after()`: a turn is free,
   `AFTER` is only flushed by `settleMoment()` (line 907), and the fit would never run. To tell: dispatch a
   `resize` event 400 ms into the arrival; every animation must still be running (W1-F13).
2. **`fitObjects` keeps a stale step.** Line 1220 removes only the step class for the object's current size
   (`is-38`, `is-64` or `is-96`). After a size change the old size's class stays on the monogram. Remove all three
   before the test at line 1221. This is the only line of the monogram W1 touches; tell W4.
3. **A sticky box needs room to move.** The first screen is a flex column, not a grid (4.2). If the actions block
   does not stay at the foot at 320x460 while the page scrolls, something has made its containing block its own
   height: a grid row, a wrapper, or `overflow` other than `clip` on an ancestor.
4. **`overflow: clip` stays `clip`** on `.cp-page` (line 524). `hidden` would make the page a scroll container and
   the actions block would stop sticking.
5. **The sticky actions block is bounded by the first screen.** It sticks only while `[data-cp-first]` is in view,
   which is the intent: it never covers the after block. Do not move it out of the column to make it stick longer.
6. **The turn control's 44 px.** The lower 12 px of its target lie in the stage's own foot padding. Do not give
   the actions block top padding at rest, and do not give `.cp-turn` or `.cp-why` a `z-index`. To tell: gate
   HIT-02 on `turn-btn` reads 44 by 44 at 390x664, 375x553 and 360x640.
7. **Measure with `offsetHeight` on both sides.** The room and the natural height are both whole numbers. Mixing
   in `getBoundingClientRect()` brings fractions and a one-pixel flip between levels.
8. **`is-measuring` must beat every layout rule.** It carries `!important` on `flex` and `min-height` because the
   hero has `flex: 1` at 768 and wider and a `min-height` on a phone. If `natural()` returns the room at every
   level, it is not winning.
9. **Two couple pages exist during the hand-off.** `startHTML(true)` renders a copy inside `.leave`. `$()` finds
   that copy's hooks first, which is right while it is leaving. After minor R09 strips its ids, `$("#head")` is
   the new page's heading and `#turn-why` exists once.
10. **`inert` on the leaving page** must be set before focus moves, or the browser may return focus to the body.
11. **The hint sentence is always in the DOM.** On a phone it is clipped, not `display: none` and not `hidden`,
    when there is no room: a `hidden` element still describes the button in most browsers, but `setHint()` and the
    gate's `hint` role both expect a rendered node. Only `fitCouple()` sets or clears `is-why`.
12. **The probe and print.** `#svh` is a full viewport tall. Without its place in the print block's hidden list it
    can push the print to a second sheet. To tell: the print check still counts one A4 page.
13. **Forced-colours keywords** (`CanvasText`, `Highlight`, `HighlightText`) appear only inside the
    `forced-colors` block.
14. **The compact year is markup, not only CSS.** Its place in the DOM differs from the wide form, which is why
    `bucket()` gains the 1200 boundary. Do not try to move the wide block with `order` or absolute positioning.
    There is never a second shelf in the DOM, hidden or not.
15. **Whole pixels.** `--lift` is floored in script. Every margin and gap in this spec is a whole number, and with
    S at 306 so is every card position.
16. **The heading's step belongs to the fit.** `is-20` on the couple's `#head` is set and cleared only by
    `fitCouple()`. No media query sets the heading's size by height, and no code picks a size from a height
    threshold.
17. **The gate's ratchet.** A row that passes at W1 must keep passing. Do not add an assertion that pins a string
    W4 will replace, a size class on the desk that W2's pick may change, or a count W5a will correct. 7.1 says
    which rows are for good and which name their successor.
18. **What W1 does not touch.** Any duration, delay, curve or ladder. `playRedeem()` and `playMint()`. The card's
    faces, the envelope's drawing, the seal and the light, except the S token, the two stopgap rules and the
    renamed `env-used` state. Any caption, legend entry or count on the venue's side. The print sheet and the
    email image. Any string not named in 4.4 or 4.7.

## 6. API

Added to `window.__gift` (line 2105):

| Name | Returns | For |
|---|---|---|
| `fit()` | Calls `fitCouple(true)`. On a couple scene with a first screen: `{ scene, vh, room, size, form, sub, head, why, level, scroll, all, lift, need, cap }`. Otherwise `null`. | The gate, and W2 after it reorders or caps |
| `view()` | `{ w, h, small }` in CSS px: what is visible now, and the small viewport the layout is fitted to. | The gate, W3's hand-off sheet |
| `names(label)` | Nothing. Sets the names as if the venue had typed them (`DRAFT.names`, which `NM()` reads at line 1389, and `G.names`), calls `settleAll()`, repaints the current scene and so reruns `fitCouple` and `fitObjects`. Study only; names never go in an address. | W0's stress-label checks |

`size` is `"xl"`, `"m"` or `"s"`. `form` is `"a"`, `"b"` or `"c"` (4.3). `sub` is `"in"` or `"after"`. `head` is 28
or 20 on a phone and `null` from 768. `why` is true when the hint line is painted on a phone. `level` is 1 to 6
without a cap, up to 9 with one, and 0 when `scroll` is true. `all` is true when the page does not scroll. `cap`
is `"m"`, `"s"` or `null`. `vh`, `room`, `need` and `lift` are whole CSS px.

**The shape W0 reads for PH-06.fit.** `__gift.fit().size` is one lower-case string, exactly `"xl"`, `"m"` or
`"s"`: the size class the fit put on the object (`is-xl`, `is-m`, `is-s`), never a number and never a pixel
width. The sizes are ordered `"s"` < `"m"` < `"xl"`, so "at least" a floor means the same size or a larger one
in that order (rank 0, 1, 2 for `"s"`, `"m"`, `"xl"`). `fit()` returning `null` on `redeem` or `flipped`, or a
`size` outside the three strings, fails PH-06.fit.

Hooks in the DOM. These are the shared names; W2, W3, W4 and W5 cite them and add no others for the same things.

| Hook | On | Meaning |
|---|---|---|
| `data-cp-first` | `.cp-hero` on `redeem` and `flipped` | The first screen. Carries `data-level` after a fit. |
| `data-lead="words"` or `"stage"` | the same element, phone markup only | Which block comes first. W1 ships `words`. |
| `data-cp-words`, `data-cp-sub`, `data-cp-stage`, `data-cp-acts`, `data-cp-after` | see 4.2 | The blocks |
| `data-foot="card"` | `[data-cp-stage]`, phone markup only | What the stage reserves. W2 may add a value. |
| `data-fit-cap="m"` or `"s"` | `[data-cp-stage]` | The largest size the fit may pick. Absent at W1. Set only by W2. Not the baseline's bare `data-cap` on the mint's caption, which stays as it is and which W3 animates (ruling J30). |
| `data-turn` | one button per couple page | The turn control (unchanged name) |
| `#turn-why`, with `data-hint-t` and `data-face` | the hint's sentence pair, at every width | The turn control's description. Its text is `hintText()`'s. |
| `data-hint` | the hint line (768 and wider: `.cp-hint`; phone: `.cp-why`) | What arrives with the tease (unchanged name) |
| `data-year` | the year section in every form | The year block |
| `data-ph-row` | the phone mint's envelope and year row | The row |
| `#svh` | a child of `body` | The small-viewport probe |
| `#main` | one per page | The landmark |

State and option values: `objHTML({ env: "used" })` and class `env-used` replace `"broken"` and `env-broken`.

Custom properties: `--vh` on `:root`; `--lift` on `[data-cp-first]`. Token: `--eh` is 306 px at S.

Classes: `is-measuring`, `is-scroll`, `is-why` on `[data-cp-first]`; `is-all` on `.cp-page`; `is-20` on the
couple's `#head`; `cp-main`; `cp-turn`; `cp-why`; `cp-after`; `year is-compact`, `yc-row`, `yc-fig`; `made-more`;
`chk-w`.

Script: `view()`, `fitCouple(force)`, `requestFit()`, `busy()`, `afterFit` (a variable holding one function or
`null`; W2 assigns it), `focusHead()`, `roomy()`. `bucket()` returns one of `p`, `t`, `n`, `d`, `w`, followed by
the height class, which is `h` only on a desk at 860 high or more. `mintWords(o)` and `yearHTML(after, form)`
take the arguments in 4.9.

Removed: `fine` (line 1732); `env-broken` and `env: "broken"`; `.ph-shelf` (lines 774, 775, 1411); the wide turn
button and `.cp-hint` from the phone markup; `.lgd-note` from the compact year; the `visibility` keyframe (line
1933); the early return in `flight()` (line 1506); lines 119 to 121, 125 and 141.

No new scene, no new URL parameter, no new file. `ALIAS`, the audit's `states` and `__gift.scenes` are unchanged.

## 7. Acceptance

Viewport sets, all at device scale factor 1 for geometry:

- **P1 to P4** (W0's phones): 390x844, 390x664, 360x640, 375x553. P2 is a phone browser with its bars showing.
- **R** (reflow): 320x640.
- **X** (extra phones, gated for W1-F01 and W1-F02 only, which are gate PH-01 and PH-06.fit; logged for every
  other row that names them): 393x660, 375x629, 430x740.
- **D**: D1 1440x900, D2 1280x800, T1 1024x768, T2 768x1024.

Every check runs settled (`__gift.settle()`), with `scrollY` 0 unless it says otherwise, and with no `nav`
parameter. "Inside the viewport" means the element's border box lies within x 0 to the width and y 0 to the
height. "Baseline rect" means the same element's box at `89742348`, read by the gate with `--rev=89742348`.
M2, M4, M5 and the other method names are W0's measuring library.

The gate's emulated phone has no sliding bars, so its small viewport equals its window. The gate proves the
arithmetic. Only 7.8 proves it on a phone.

### 7.1 Gate wiring

**Ids.** The rows below keep a W1 handle (`W1-F01`) so this spec can be read alone. In the gate each one is a W0
assertion: an existing id that W1 satisfies or tightens, a new clause of an existing id, or a new id in W0's
section. W0 owns every id and an id is never reused (ruling J12). The new ids are fixed as the map below numbers
them, and the pass brief repeats them: PH-07 to PH-17, A11Y-14, A11Y-15, HIT-03, HIT-04, VEN-17 to VEN-21,
CUST-06, and OBJ-40 for W1-X01. The builder never picks "the next free id". If an id in the map is already taken
in the catalogue the builder finds, the builder stops and reports it to the reviewer, and writes the W1 handle
in each assertion's note either way. Gate motion rows are `MOT-nn`; W1 adds no new motion row. Where a threshold
here and in `gift/gate/limits.json` differ, the gate's id and `limits.json` govern, and the builder reports the
difference to the reviewer before changing either.

**Roles added to `gift/gate/selectors.json`.** W1's new elements carry their own data attributes, and the roles
point at those. W1 puts no `data-g` on anything.

| Role | Selector | Role | Selector |
|---|---|---|---|
| `cp-first` | `[data-cp-first]` | `year` | `[data-year]` |
| `cp-words` | `[data-cp-words]` | `shelf` | `.shelf` |
| `cp-sub` | `[data-cp-sub]` | `ph-row` | `[data-ph-row]` |
| `cp-stage` | `[data-cp-stage]` | `mint-acts` | `[data-made] .acts` |
| `cp-acts` | `[data-cp-acts]` | `give-submit` | `[data-form="give"] button[type="submit"]` |
| `cp-after` | `[data-cp-after]` | `place-current` | `.mplace[aria-current="page"]` |
| `turn-why` | `#turn-why` | `gone-env` | `#gone-env` |
| `main` | `main` | `gone-words` | `.gone-words` |
| `svh` | `#svh` | `help-link` | `.cp-help a` |
| `env-liner-box` | `#card .o-liner` | `signup-band` | `.su-band` |
| `env-flap-box` | `#card .o-flap` | `signup-form` | `.su-form` |
| `copy-check` | `.chk-w` | | |

Roles of W0's that keep resolving, unchanged: `start`, `turn-btn`, `hint`, `words`, `card`, `object`, `seal`,
`seal-any`, `env-body`, `liner`, `seat-new`, `seat-next`, `seats`, `numeral`, `row-new`, `press`,
`give-another`, `fly`, `leaving`, `signup`, `copy-code`, `live`.

**Attributes W0 asks for.** W1 paints no new wording, so it sets no `data-proposal` on any element. Its two new
sentences are only spoken: the live sentence in `turn()` to the back (4.4) and the dead end's shortened label
(4.7). A spoken sentence cannot carry `data-proposal`, so each has an entry in `gift/gate/proposals.json` marked
`spoken`, under the ids `w1-turn-live` and `w1-gone-label`, holding the exact string W1 writes, and each is
listed in the pass report (ruling J33). Neither entry is a question in a pack of its own.
`w1-turn-live` stands until W4 pass 2 lands the live sentences approved at pack 3 item 3.3; the reviewer
removes the entry in that pass. `w1-gone-label` is shown with the dead end as work at the top of pack 1, and
the reviewer moves it to `gate/copy-lock.json` once the founder has seen it. W4 does not rewrite it.
`data-kind` and `data-handed` are W5's.

**Limits added to `gift/gate/limits.json`.** W0 owns the file and every key name; W1 owns these values (ruling
J8). Nothing of W0's is renamed or removed: `fit.sizeFloor` joins W0's `fit` block beside `fit.cardMinWidth`,
and `shelf` is a new block. The key names are the ones below, as the pass brief fixes them.

```json
"fit":   { "sizeFloor": { "390x844": "m", "430x740": "m", "390x664": "m", "393x660": "m", "375x629": "s", "360x640": "s", "375x553": "s", "320x640": "s" } },
"shelf": { "tile": { "1380": 24, "1200": 20, "768": 12, "390": 9, "360": 7, "0": 12 }, "centresMax": { "below768": 239, "from768": 538 }, "centresMin": 40 }
```

The shape of `fit.sizeFloor`: one object whose keys are viewport sizes written `"<width>x<height>"` in whole CSS
px, with no spaces, exactly as the gate names the window it emulates (`"390x844"`), and whose values are one of
the strings `__gift.fit().size` returns (`"xl"`, `"m"`, `"s"`), compared in the order `"s"` < `"m"` < `"xl"`
(section 6). PH-06.fit reads the entry whose key is the viewport it runs at; a viewport with no key has no floor
and is not judged by that clause. The eight keys above are the whole map at W1: P1 to P4, R and X. A later
workstream may raise a value; none may lower one or remove a key.

`shelf.centresMax` is a distance between centres, so it is a chord. W3's caps (256 px in 400, 576 px in 900) are
path lengths, and a curved path is about 1.07 of its chord. 239 and 538 are the chords that keep the path inside
256 and 576.

**The map.** "For good" means no later workstream is designed to break the row. The others name what ends them.

| W1 handle | Gate id | On `89742348` (for `expect-baseline.json`) | Lifetime |
|---|---|---|---|
| W1-F01 | PH-01, with X and `motion=off` added | fail P2, P3, P4 (critic) | for good |
| W1-F02 | PH-06, new clause PH-06.fit: `__gift.fit().size` at least `fit.sizeFloor` for the viewport (shapes in section 6 and below); owner W1 through `ownerFor`. W0's PH-06 keeps its id, its meaning (the card's painted width), its owner KEEP and its baseline pass | absent on the baseline: no `__gift.fit` | for good; a ratcheted floor |
| W1-F03 | PH-02, changed as section 11 asks | fail P2, P3, P4 (critic) | for good |
| W1-F04 | new PH-07 | absent | for good |
| W1-F05 | new A11Y-14 | fail: on a phone the button follows the card and has no description (reviewer) | for good; structure only |
| W1-F06 | PH-04 | fail P1: 1 px above, 10 px below (reviewer) | for good |
| W1-F07 | new PH-08 | absent | for good |
| W1-F09 | new PH-09 | pass at the sizes the baseline reaches (derived) | for good |
| W1-F10 | new PH-10 | pass by construction | until a founder pick changes the desk page; the pass that lands that pick names the new rects, and the reviewer retires it by W0's procedure (W0 4.11, ruling J38) |
| W1-F11 | new PH-11 | to be recorded; a fail is expected at P4 (derived) | for good |
| W1-F12 | new PH-12 | fail P2, P3 | for good |
| W1-F13 | new PH-13 | absent | for good; W2 adds `openState` to parts b and c |
| W1-F14 | PH-05, tightened | fail: lines 87 and 524 (derived) | for good |
| W1-F15 | new PH-14 | fail P2, P3, P4 with PH-01's numbers; pass P1 | for good |
| W1-F16 | new PH-15 | absent | for good |
| W1-G01 | PH-03 | fail (critic) | for good |
| W1-G02 | new PH-16 | fail: `is-m` on phones; the object first | for good |
| W1-G03 | new PH-17; gate OPEN-05 turns green where it runs in `gone` | fail: `.seal.is-b` painted; the label says the seal is broken | for good; W4 adds its drawing's own row beside it |
| W1-T01 | HIT-01 | fail `mint` P1 and P3 (critic, reviewer) | for good |
| W1-T02 | new HIT-03 | fail: the liner's box takes the pointer | for good; W2 adds the seal's button to the allowed list |
| W1-T03 | HIT-02 on `copy-code` | fail D1: 37 px (reviewer); the rest to be recorded | passes on the stopgap; W4 keeps it passing on the bookplate |
| W1-T04 | new HIT-04 | pass | for good |
| W1-T05 | HIT-02 on `turn-btn`, named in the report | pass (derived: the baseline's phone button is 48 px) | for good |
| W1-S01 | VEN-11, owner W1, with the seal, both actions and P3 added | fail T1 and P1 (critic) | for good |
| W1-S02 | new VEN-17 | pass | for good |
| W1-S03 | MOT-03, owner W1; new VEN-18 for the centres | fail T1, T2, P1, P2: no flight | for good; W3 may tighten |
| W1-S04 | new VEN-19 | to be recorded (derived) | for good |
| W1-S05 | new VEN-20 | fail below 1200: tiles of 20 and 28 | for good |
| W1-S06 | A11Y-09 | fail `give`, `mint`, handover (reviewer) | for good |
| W1-S07 | new VEN-21 | pass by construction | until a founder-seen change to the desk counter; the reviewer retires it by W0's procedure when that change lands (W0 4.11, ruling J38) |
| W1-S08 | new CUST-06 | pass (derived) | for good |
| W1-M01 | A11Y-06 | fail `mint` (reviewer) | for good |
| W1-M03 | MOT-11, owner W1; W3 keeps it green through its rewrite of `playStart` | fail (reviewer) | for good |
| W1-M04 | A11Y-03, A11Y-04, A11Y-05 | fail (reviewer) | for good |
| W1-M05 | A11Y-07, owner W1 | fail (reviewer) | for good; it asserts order and three absent words, never a sentence |
| W1-M06 | A11Y-08 | fail (reviewer) | for good |
| W1-M07 | MOT-06 and MOT-17, owner W1. The seal's press is MOT-18, owner W3 | fail: lines 124, 125, 141, 1252, 1933 | for good |
| W1-M14 | new A11Y-15 | fail: `rgba(255, 255, 255, 0.72)` | for good |
| W1-X01 | OBJ-40, owner W4 (stage `W4-2`), written by W1 and `later` until W4 pass 2 | absent: the baseline never shows the S cover to a couple | W4's. It goes green in W4 pass 2. If the line cannot fit, the W4 builder stops and reports it, and the reviewer retires OBJ-40 by W0's procedure (W0 4.11: the `retired` field on the assertion, with the reason); the S cover without the line then goes to the founder with pack 3. No builder retires the row (ruling J38) |

Handles from the earlier draft that no longer exist, and where their subject went: W1-F08 (gate OPEN-04, W2),
W1-M02 (gate VEN-08, W5a), W1-M08 (gate OBJ-12, W4), W1-M09 (gate OBJ-09, W4), W1-M10 (gate OBJ-10, W4), W1-M11
(gate OBJ-11, W4), W1-M12 (gate VEN-14, W5a), W1-M13 (gate VEN-13, W5a).

### 7.2 The couple's page

| Id | Scene and viewport | Measure | Threshold | Closes |
|---|---|---|---|---|
| W1-F01 | `redeem` and `flipped`; P1 to P4, R and X; also `names=0` and `motion=off` at P2 and P3 | Boxes of `start`, `turn-btn` and `card`; M4 on `start` | Each wholly inside the viewport; `start` bottom at most height minus 8; 30 of 30 | 1 |
| W1-F02 (gate PH-06.fit) | `redeem`; P1 to P4, R and X | `__gift.fit()` | `size` is at least `limits.fit.sizeFloor` for the viewport (M at 390x844, 430x740, 390x664, 393x660; S at the other four) and `scroll` is false. The whole record is logged for every viewport. No later workstream may lower a floor: a cap that would do so fails this row. | 1 |
| W1-F03 | `redeem` and `flipped`; P1 to P4 and D | `scrollHeight` minus `clientHeight` of the document; boxes of `card`, `turn-btn`, `start` | P1: 0. P2 to P4: the three boxes inside the viewport at `scrollY` 0 (the page may scroll to the after block). D: equal to the baseline's value | 1 |
| W1-F04 | `redeem`; 320x460 | `fit().scroll`; box of `start` at `scrollY` 0 and at `scrollY` 80; computed background of `cp-acts` | True; inside the viewport both times; `rgb(17, 17, 17)` | 1 |
| W1-F05 | `redeem` and `flipped`; P1 to P4 and D | Painted `[data-turn]` elements; class; DOM order; `aria-describedby`; visible page text | Exactly 1. Under 768 it has class `tl`, precedes `card` in the DOM and its box is below the card's box. At every size it is described by `turn-why`, whose exposed text is one non-empty sentence. The word "Tap" occurs 0 times | minors C-12, R11 |
| W1-F06 | `redeem` and `flipped`; P1 to P4 and R | Boxes of `#head`, `cp-sub` when it is in the words, `card`, `turn-btn`, `start` | No two intersect; the nearest words above the card end at least 24 above its top; the card's face ends at least 16 above the turn control's top | 1 |
| W1-F07 | `redeem` at P2 and P3, motion on, from `__gift.replay()` to settled; then `flipped` through one `__gift.turn()` | The object's size class sampled every 100 ms; then `fit()` twice with a `MutationObserver` on `#app` | The class never changes while an animation is running; the two records are equal; the second call causes 0 mutations | 1 |
| W1-F09 | `redeem` and `flipped`; P1 to P4 | `getBoundingClientRect()` of `card` | The fractional parts of `left` and `top` are under 0.02 | 31, not made worse |
| W1-F10 | `redeem` and `flipped`; D | Boxes of `#head`, `start`, `turn-btn`, `card`, `.cp-priv`; `fit().size` | Each within 1 px of its baseline rect; size is `m` at T2 and `xl` at the other three | Must not regress |
| W1-F11 | `start`; P1 to P4 and R | Boxes of `signup-band` and `#head`; the document's `scrollHeight` against the bottom of `signup-form` | Band top is 0; heading top is at least 44; the form's bottom is at most the scroll height (nothing is clipped) | 1 |
| W1-F12 | `redeem`; P2 and P3; W0's text-spacing sheet (M11) | Box of `start` | Wholly inside the viewport | 1, 32 |
| W1-F13 | (a) `redeem`: load at P1, resize to P2, wait two frames, then the reverse. (b) `redeem` at P2, motion on: `replay()`, and at 400 ms dispatch a `resize` event with nothing changed. (c) The same, but at 400 ms set the viewport to 390x720. (d) `flipped` at P2: `turn()`, and at 200 ms set the viewport to 390x720. (e) `redeem` in the phone context: 390x844 to 390x870 | (a) W1-F01 and W1-F02 for the new size. (b, c, d) the count of running animations one frame before and one frame after; the object's size class until the moment or turn ends; then `fit()`. (e) the identity of `#app`'s first child | (a) both pass each way. (b) the count is unchanged and above 0. (c, d) the count after is above 0 and the class does not change until the end; afterwards `fit()` equals a fresh load's at 390x720. (e) the same node: no repaint | 1; nothing but a press changes a moment |
| W1-F14 | Source and CSSOM of `gift/gift-h.html` | Occurrences of `100vh` outside the `--vh` fallback and the `#svh` rule; `innerHeight` inside `fitCouple`, `requestFit` and `fitKeyOf`; the computed `--vh` on `:root` | 0; 0; `100svh` | 1 |
| W1-F15 | `redeem`; P1 to P4; real time (M7) from navigation, before any settle | At the first sampled frame: is `start` painted (M2), its box, M4; then its `top` against its settled `top` | Painted, inside the viewport, 30 of 30. At P2, P3 and P4 the two tops are within 1 px (P1 is logged: the after block may reflow once when the type arrives) | 1; the action is live from the first frame |
| W1-F16 | `redeem` and `flipped`; P1 to P4, gated; X, logged | `fit().why`; the painted box and colour of `turn-why`; boxes of `turn-btn` and `cp-acts` | If true: the sentence is wholly inside the first screen, below `turn-btn`, above `cp-acts`, in `rgb(212, 212, 216)`, and `fit().form` is `a`. If false: its painted box is at most 1 by 1 and it is still the button's description | minor C-12 |
| W1-X01 (gate OBJ-40) | `flipped`; P3 and P4 (the S cover). Owner W4 | Painted text on `back` and in the first screen; M5 on `copy-code`; M11 then `scrollHeight` against `clientHeight` of `back` | One sentence that says what the code is for is painted; the Copy target is 44 by 44; the cover does not overflow | brief section 6, `flipped`; 32 at S |

### 7.3 The dead end

| Id | Scene and viewport | Measure | Threshold | Closes |
|---|---|---|---|---|
| W1-G01 | `gone` and `gone` with `why=started`; P1 to P4 and R | Boxes of `#head`, the first paragraph and `help-link`; DOM order of `gone-words` and `gone-env` | Heading and first paragraph wholly inside the viewport, with the heading's bottom at most half the height; `help-link` inside the viewport at P1 and P2; words precede the object | 5 |
| W1-G02 | `gone`, both readings; P1 to P4, R and D | Size class of `gone-env`; the top of its painted parts (M3) against `help-link`; at D1 and D2 its box and the heading's box | `is-s` under 768 and `is-m` from 768; the object's painted top is at least 16 below the help line under 1024; within 1 px of the baseline rects at D1 and D2 | 5 |
| W1-G03 | `gone` with `why=started`; P2 and D1 | Painted (M2) `seal-any` inside `gone-env`; its class; its `aria-label`; the computed ground of `liner` against the withdrawn reading's | 0 painted; `env-used` and never `env-broken`; the label holds neither "broken" nor "seal"; the two readings' liner grounds differ | minor CR-13, decision 2 |

### 7.4 Taps

| Id | Scene and viewport | Measure | Threshold | Closes |
|---|---|---|---|---|
| W1-T01 | Every scene and flow state; all nine sizes | M4 on every painted control | 30 of 30. "Give another" on the mint at P1 and P2 is named in the report | 14 |
| W1-T02 | Every scene; P1 to P4 and D | A 16 px grid over the viewport through `elementFromPoint`; computed `pointer-events` of `env-liner-box`, `env-body`, `env-flap-box` | No point resolves to an element inside `object` unless it is inside `card`; all three compute to `none` | 14 |
| W1-T03 | `flipped`; P1 to P4, D1, D2 | M5 on `copy-code` | At least 44 by 44 | minor R06 |
| W1-T04 | `redeem`; P2 and D1 | Click the centre of `card`, settle, read `data-face` | `back` | Must not regress |
| W1-T05 | `redeem` and `flipped`; P1 to P4 | M5 on `turn-btn`; `elementFromPoint` 2 px inside the bottom edge of its 44 px target | At least 44 by 44; the point resolves to the control | T8; the target is whole |

### 7.5 The shelf and the mint

| Id | Scene and viewport | Measure | Threshold | Closes |
|---|---|---|---|---|
| W1-S01 | `mint`; D1, D2, T1, T2, P1, P2, P3. `give`; D1, D2, T2 | Boxes at `scrollY` 0. `mint`: `seat-new`, `seat-next`, `numeral`, `seal`, `press`, `give-another`. `give`: `seat-next`, `numeral` | Each wholly within y 8 to height minus 8 and inside the width. Logged, not gated: `mint` at P4 (the square's row) and `give` at T1 | 26 |
| W1-S02 | `give` and `mint`; all nine sizes | Count of `shelf` in the DOM, hidden ones included; count of `seats`; count of `seat-next` | Exactly 1 shelf (0 on the phone give screen, as at the baseline); 80 seats; 1 next | T10, minor R13 |
| W1-S03 | `mint`; D1, D2, T1, T2, P1, P2, P3; motion on | `fly` during the moment (gate MOT-03); settled, the distance between the centres of `seat-new` and `seal`; the source of `flight()` | `fly` exists and is painted at every size; the distance is over `shelf.centresMin` and at most `shelf.centresMax` (239 under 768, 538 from 768; chords, so the path stays inside W3's 256 and 576); `flight()` holds no return that tests the seat's position | 26 |
| W1-S04 | `mint`; T1 | Box of `row-new` | Top plus 44 is at most the height | 26; the register line stays in the contact beat's first screen |
| W1-S05 | `give` and `mint`; 1440, 1280, 1024, 768, 390, 360 and 320 wide | Width of a seat; the gap; its computed radius; the numeral's font size | `shelf.tile` for the band: 24, 20, 12, 12, 9, 7, 12; gaps 4, 4, 4, 4, 3, 3, 4; radius 4 px from 1200 and 2 px below; numeral 64 px at 1024, 768, 360 and 320, and the baseline's size at 1440, 1280 and 390 | 26 |
| W1-S06 | Every scene; R | The document's `scrollWidth`; boxes of all 80 seats; box of `place-current` | 320; every seat inside x 0 to 320; the current place inside the viewport | minor R13 |
| W1-S07 | `give` and `mint`; D1 and D2 | Boxes of `year`, `numeral`, `seat-new` or `seat-next`, `object` | Within 1 px of the baseline rects | Must not regress |
| W1-S08 | `give` then `mint`; P2 | Computed `position` of `mint-acts` and of its ancestors up to `main`; vertical distance between the centres of `give-submit` and `press` | None is `sticky`; at least 100 px | Code custody |

### 7.6 The sweep

| Id | Scene and viewport | Measure | Threshold | Closes |
|---|---|---|---|---|
| W1-M01 | `mint`, settled; P2 and D1 | `[data-old]` elements without `aria-hidden="true"`; the exposed text (M12) of the given line and the legend | 0; no exposed text node has an effective opacity under 0.05; the given line never reads two numbers run together | minor R08 |
| W1-M03 | `redeem`, press `start`, sample at 40 ms (M7); P2 and D1 | `leaving`'s attributes; duplicate ids in the document; `document.activeElement`; `h1` count in exposed text | `inert` and `aria-hidden="true"` present; 0 duplicates; the active element is `#head` inside `signup`; one `h1` | minor R09 |
| W1-M04 | Every state; P2 and D1 | Count of `main`, and whether it holds the `h1`; after the press on the mint: `document.title` and `__gift.scene`; after the print link and after the email's link: `document.activeElement` | 1, and it does; the handover title and `handover`; `#head` | minor R10 |
| W1-M05 | `redeem`, turn once; P2 and D1, and the phone context with a coarse pointer | Text of `live`; the next Tab stop from `turn-btn`; the front sentence in `turn-why` in a fine-pointer and a coarse-pointer context | One sentence that holds none of "under", "below", "Tap"; the next stop is `copy-code`; the two contexts give the same sentence | minor R11 |
| W1-M06 | `give`, `mint`, `redeem`, `flipped`, `start`; P1 and D1; forced colours active | Computed `outline-style` and `outline-width` of `.face`, `env-body`, `seal-any`, `.btn`, `.btn-give`, `.field`, `.seat`; the pressed turn button against the unpressed; the focus ring on a focused button; a source scan for system colour keywords | `solid` and at least 1 px on each; the pressed state differs; the ring is 2 px; the keywords occur only inside the `forced-colors` block | minor R12 |
| W1-M07 | Every scene at D1 and P1; hover and focus on every control (M8's `transitionrun` log); a copy and a start hand-off (M8's `props`) | `transition-property` and duration of every element; the properties that ran; the keyframe properties | Only `opacity` and `transform` ever transition, on any element; `.field` and `.tl` have no transition; no keyframe in a copy or a start names `visibility`, `strokeDashoffset` or anything but `opacity` and `transform`; `copy-check` holds an `svg` as its only child | minors MO-14, R07 |
| W1-M14 | `redeem` and `flipped`; D; and P1 to P4 where `fit().why` is true | Computed colour of the painted sentence in `turn-why` | `rgb(212, 212, 216)`, alpha 1 | minor C-12 |

Also unchanged and still required: every always-due row of the gate (run health, the source scans, custody,
words, the keep list), the existing checks in `gift/shoot-gift.mjs` (no console error, no remote request, no
sideways scroll) at every size above, and the palette, ramp, radius and motion audits. The builder runs that
script and does not edit it; the sizes it lacks are in the pass report's list (section 5, step 9), and the
reviewer adds them.

### 7.7 Frames to read by eye

Shot at device scale factor 3 for phones and 2 for desks, settled, no lab bar.

1. `redeem`, front and back, at 390x664, 393x660, 360x640, 375x553 and 390x844. Read: does the first screen look
   composed, not squeezed; is the turn control findable without its sentence; is the card the hero at S; does the
   S cover hold together without its centre note (W1-X01, gate OBJ-40, is W4's, but the frame is read now).
2. `redeem` at 390x664 at 0, 400, 900, 1400, 1800 and 2400 ms. Read: the baseline's arrival in the new layout,
   so W2 sees what it inherits.
3. `gone`, both readings, at 390x664, 360x640, 768x1024 and 1440x900. Read: the words lead; the started envelope
   reads as opened and empty, with no fragment.
4. `mint` at 390x664, 360x640, 1024x768 and 768x1024, settled and at the frame of contact. Read: the square, the
   numeral and the seal read as one event; 7 and 9 px squares still read as squares, and the ringed one as ringed.
5. `give` at 1024x768 and 768x1024. Read: the compact year under the form sits as part of the column.
6. `mint` and `give` at 320x640. Read: nothing clipped.
7. `redeem` and `mint` at 390x664 with forced colours. Read: the card, the envelope and every control have an edge.
8. `redeem` at 1440x900 and 1280x800 beside the baseline frames. Read: no difference except the hint's colour and
   its one sentence.
9. Every button on hover at 1440x900, and the Copy check mid-reveal. Read: the hover answers look as they did.

### 7.8 The hand check on two real phones

The gate cannot slide a browser's bars. Before pack 1 is shown to the founder (PLAN.md section 5, step 6), a
person opens the built file on one iPhone in Safari and one Android phone in Chrome (served from the machine over the local
network; nothing is published) and fills this table. It takes about ten minutes. It is a person's act, so it is
listed in section 9.

| # | Do | Pass when |
|---|---|---|
| 1 | Open `?scene=redeem` in a new tab, bars showing. Do not touch. | "Start your plan" is wholly visible above the browser's bottom bar, and the card and the turn control are whole. |
| 2 | Scroll down slowly until the bars collapse, then back up. | Nothing jumps or resizes; the arrival, if still playing, plays on. |
| 3 | Press "Turn it over" at its lower edge, then at its upper edge. | It turns each time; a press never lands on "Start your plan" or the card. |
| 4 | Turn the phone on its side and back during a turn. | The page repaints once to the other layout and back; nothing is left half way. |
| 5 | Open `?scene=mint`. Press "Give another" at five points across it. | Every press answers. |
| 6 | Open `?scene=gone`. | The heading and the sentence are on the first screen. |

Record the phone, the browser's version, and `__gift.view()` (typed into the address bar as a `javascript:` URL,
or read from a remote inspector) for row 1.

## 8. Must not regress

The eleven items in the review's must-not-lose list stand, and the gate's keep list (KEEP-01 to KEEP-11) holds
them. The ones W1 works closest to:

- The desk compositions at 1440x900 and 1280x800 on every scene (W1-F10, W1-S07, gate KEEP-11, frame set 8). The
  only intended differences on a desk are the hint's colour and its one sentence.
- The card front, the turn, and turning by pressing the card (W1-T04).
- Code custody: no code before the press on the venue's side, and no control that shows a code under the place of
  the previous screen's main button (W1-S08, the gate's custody rows). W1 leaves `backHTML()` and the moment the
  code enters the couple's page exactly as they are; tightening that is W4's (minor R16).
- Every moment's total and every ladder. W1 changes no delay and no duration anywhere. The contact beat (gate
  KEEP-01) is reached by the same clock; only the positions it joins have moved.
- Exactly 80 squares, one shelf (W1-S02).
- Reduced motion: no `html.anim`, fades of at most 220, nothing that moves. The fit runs the same with motion off
  (W1-F01 at `motion=off`).
- Focus is never animated; every focus ring is whole and visible; hit areas are at least 44 px (W1-T03, W1-T05,
  gate HIT-02).
- The 18 colours outside the forced-colours block; no `position: fixed`; no filter; no opacity used to dim text.
- One self-contained file; no console error; no remote request; no sideways scroll at any size.
- The give screen's sticky "Make their plan" bar on a phone (line 765), untouched.
- The print sheet prints on one A4 page (the `#svh` probe is in the print block's hidden list) and the email image
  is untouched.
- A press still settles a moment at once, as at the baseline. A resize does not (W1-F13), and never did by
  design: the baseline's resize handler repaints only when the width class changes. What a press does on the
  couple's page while W2's opening is under way is W2's and W3's (ruling J1), not W1's; W1 changes nothing a
  press does.

## 9. Founder checkpoints and delegated decisions

W1 assumes no design pick and nothing in it waits on the founder. It works for either order of envelope and
words and for any seal, so the founder's picks in W2 and W4 are not pre-empted.

**Shown as work at the top of pack 1, not asked.** Pack 1 follows plan step 6. Each item is rendered from the
real file. Each is a delegated decision the founder can overturn; none is a question in the pack, and none holds
up the reviewer's commit of W1.

1. The phone first screens at 390x664, 360x640 and 375x553, front and back (frame set 1).
2. The compact turn control on a phone in place of the full-width button, with its sentence shown only where it
   fits and always spoken (frame set 1, W1-F16).
3. The phone mint's order, and the compact shelf at 1024x768 and 768x1024 (frame sets 4 and 5).
4. The dead end with its words first at every width, and the started envelope with no seal fragment (frame
   set 3).
5. A recorded gap: from W1 until W4 pass 2 (plan step 14), on short phones (360x640, 375x553, 375x629 and 320
   wide) the back of the S cover shows the code and Copy code without the brief's one line on what the code is
   for. W1-X01 (gate OBJ-40, owner W4) holds it against W4 pass 2. The gap is shown and stated, not asked. If the
   founder raises it, the answer available is to hold the phone sizes that need S out of a showing until W4
   pass 2 lands; W1 does not choose that for the founder.

**A person's act, not a pick.** The hand check on two real phones (7.8), about ten minutes, before pack 1 is
shown (plan step 6). The gate cannot do it. If no person does it, every phone claim in this spec stays
"proved in emulation only", and the pass report says so in those words.

**Not built.** V15, hiding the email option until email exists, because it changes brief C6. It needs a ruling,
not a build, and it is put to the founder in pack 2 (item 2.4), which W5a's passes carry. W1 builds nothing
for it.

**Delegated decisions**, each recorded by the builder in W1's own section of `gift/gift-h.notes.md` with its
reason. None is a founder pick.

| # | Decision | Reason |
|---|---|---|
| D1 | `svh` with a `vh` fallback, not `dvh` | A layout that resizes while the bars slide would change the card's size under the thumb. |
| D2 | The object steps between native sizes and is never scaled at rest | Scaling takes 11 px labels under the ramp's floor and softens type. |
| D3 | The order of giving: the privacy line, the hint sentence, the sub line, the heading (28 to 20), the object's size, then scroll. The action never gives. | The action is the page's job; the card is the gift, so the words give before it does; the sentences can be read one scroll down. |
| D4 | The first screen is a flex column, with the actions block sticky and given a ground only when it is stuck | A sticky grid item is confined to its own grid area and would never stick. The ground appears only below every height the fit can solve. |
| D5 | One compact turn control on a phone, before the card in the DOM and under it on screen, described by the same sentence at every width | C-12 and R11: one way to turn, labelled, with Copy code as the next stop. The cost is one step of focus that moves up the screen. |
| D6 | 24 px above the card and 16 px under its face, with the control's lower 12 px of target inside the stage | The gate's clearances (PH-04), and a target the actions block cannot cover. |
| D7 | The hint sentence is painted only where it costs no size and no heading step; it is always the control's description | A sentence is not worth a smaller card. Where it is clipped the control's label still says what it does. |
| D8 | The arrival is not retimed | W2 replaces the arrival. An interim retime would be a second moment to review and a brief change that lives for one workstream. The overlap it would have hidden is measured and reported (4.5). |
| D9 | The dead end: words first at every width, S on phones, and the started plan's state renamed `env: "used"` with no seal painted | Finding 5 and decision 2. W4 draws the used envelope; W1 only stops painting a fragment. |
| D10 | From 768 to 1199 the year sits in the left column in a compact form; the fold promise is for the mint, not the give screen at 1024x768 | Finding 26 is about the mint. On the give screen the form comes first. |
| D11 | The phone mint's order, tiles of 9 and 7 px, and the mint's actions in flow | The only arrangement found that puts the heading, both actions, the seal, the numeral and the square inside 664 and 640 px with 80 squares. A sticky bar there would sit where "Make their plan" was one tap earlier. |
| D12 | The compact year leaves out the legend's note | It is the one line of the year that is not needed to read the squares, and the full year carries it from 1200. V13's legend stays W5a's. |
| D13 | A resize settles nothing; the fit waits for a running moment or turn; the height class changes the page on a desk only | Nothing but a press changes a moment. A phone's bars change the height many times a minute. |
| D14 | System colour keywords inside the forced-colours block | R12: there is no other way to draw an edge that a forced palette keeps. |
| D15 | The S envelope is 216 by 306 | Whole pixels for the S card (finding 31). W4 lists the same change; it is made once, here. |
| D16 | A two-rule stopgap for the Copy target on the S cover | W1 is the first to show the S cover to a couple, and HIT-02 must not go red between W1 and W4. W4 owns R06 and replaces the stopgap. |
| D17 | "Opacity and transform only" is read strictly for controls: no colour, border or shadow transition | W0's reading of the brief. Hover answers by a layer that fades. |
| D18 | A short desk window steps XL to M | The same rule as the phone, and better than a cut action. Not reached at any gated desk size. |
| D19 | A phone on its side is not designed | At 844x390 the page falls to level 0: S, scrolling, with the action stuck to the foot. It works and is not composed. Recorded as open in section 11. |

## 10. Brief amendments this spec needs

No builder edits `gift/GIFT-BRIEF.md`; Fable 5.2 alone does. Every row below is unconditional: it is true from
the commit that lands W1, and it goes into the brief in the plan's one brief commit (PLAN.md section 5, step 3),
which Fable 5.2 writes and which lands before W1's pass starts (step 4). W0 lists the same viewport row and it
is written once. No row waits on a pick, no row states an answer the founder has not given, and no row is
temporary. The authority for each is the review finding named, together with the founder's instruction of
3 December 2026 to follow the review's recommendations. PLAN.md section 9 holds the merged rows (14, 16, 20 to
25 are these) and wins where its wording differs.

| Rule in the brief | Change | Authority | Trigger | Carried by |
|---|---|---|---|---|
| The sizes the build is shot and audited at (390x844 as the only phone) | Add 390x664, 360x640 and 375x553 as gated phone sizes and 320x640 for reflow. `gift/audit-h/elevate.config.json` and `gift/shoot-gift.mjs` follow at W1's review: Fable 5.2 changes them as W6 from the list in W1's pass report (ruling J15). No builder edits either. | Finding 1 | W1 lands | The plan's brief commit; the same row as W0's |
| Section 6, `redeem`: the phone heading at 28/36 | On a phone where the M card would not otherwise fit, the heading steps to 20/30, and the sub line and the privacy line may sit below the first screen. The length line stays on the page once. | Finding 1; decision 5 | W1 lands | The plan's brief commit |
| Section 6, `redeem` and `flipped`: a full-width "Turn it over" button and a hint line | On a phone, one compact labelled control under the card. Its sentence is painted where it fits and is always its description. The coarse-pointer hint string is retired. | Minors C-12, R11 | W1 lands | The plan's brief commit |
| Section 6, `gone`. The brief states no order, size or seal for the object here; the envelope at M, the object first and the half seal for a started plan are the baseline's build, and the word "broken" is in the build's header comment and the notes, not in the brief. Whoever writes the step 3 commit quotes the brief's actual sentences | Words first in the DOM at every width; S under 768; no seal fragment for a started plan. The used envelope's drawing is W4's row. | Finding 5; minor CR-13; decision 2 | W1 lands | The plan's brief commit |
| Section 6, `mint` below 1200, and the notes' "the flight runs only when its seat is on screen" | The phone order of 4.9; the year in the left column from 768 to 1199; compact tiles of 12, 9 and 7 px; the flight always runs. T10's 80 squares is unchanged. | Finding 26 | W1 lands | The plan's brief commit |
| The colour rule: the 18 colours only | System colour keywords are allowed inside `@media (forced-colors: active)` and nowhere else. | Minor R12 | W1 lands | The plan's brief commit |
| The size table: the S envelope at 216 by 305 | 216 by 306. | Finding 31 | W1 lands | The plan's brief commit; W4 lists the same row and it is written once |
| Section 9: "any press settles the moment" | Clarified, not changed: a resize is not an input. It settles nothing, and repaints only when the width class changes. | Section 9 itself | W1 lands | The plan's brief commit |

No change to: C10 and the arrival's budget; section 9's totals and ladders; "opacity and transform only" (read
strictly, as W0's item 6 does; the plan's row 15 records that reading in the step 3 commit); T4 (tightening code custody is W4's row, minor R16); C6 (V15 is not built).

## 11. Dependencies, order and size

The order is PLAN.md section 5, and it wins over anything said here. W1 is step 4: after W0 pass 1 (step 1),
W0 pass 2 (step 2) and the one commit of unconditional brief amendments (step 3), and before every other pass
that touches `gift/gift-h.html`. Step 5 is W3 pass 0, step 6 is W2's passes X1 to X3 with pack 1 and the hand
check, and step 7 is W5a's passes 1 and 2. One writer at a time.

**Needs from W0, before W1 starts.**

- Baseline rects recorded at `89742348` for the elements named in W1-F10, W1-G02 and W1-S07.
- The new rows of 7.1 accepted into the catalogue under the ids 7.1 numbers, with owner W1 (W1-X01 as OBJ-40
  with owner W4), and the three extra phone sizes (393x660, 375x629, 430x740) counted for PH-01 and PH-06.fit
  from W1's pass on, and for nothing else.
- **PH-06 gains a clause.** W0's PH-06 keeps its id, its owner KEEP and its baseline pass. W1's size floor is
  its second clause, PH-06.fit, owner W1 through `ownerFor`, with `fit.sizeFloor` in W0's `fit` block and the
  `shelf` block of 7.1 beside it.
- **PH-02 changed.** "The page does not scroll at P2 and P3" cannot hold while the privacy line, which carries
  the length line (decision 5), stays on the page. W1 asks for: no scroll at P1; at P2 to P4 the card, the turn
  control and the action inside the first screen. W2's own skeleton also puts those lines below the first screen.
- **VEN-11 changed.** Its owner is W1 (finding 26). The seal and both actions join it; the give clause is due at
  D1, D2 and T2 and logged at T1 (D10); the phone give screen has no shelf at the baseline and gains none.
- **A11Y-07** has owner W1 and asserts order and absent words, never a sentence, so W4 can rewrite the words.
- **MOT-03 and MOT-11** are W1's and are due at `--stage=W1`. So are MOT-06 and MOT-17. MOT-18, the seal's
  press, is W3's.
- **HIT-02's report** names `turn-btn` and `copy-code` separately.
- The palette check skips the forced-colours block.

If W0 lands without any of these, the builder does not weaken a W1 row to fit: the difference is reported to the
reviewer, and the gate's catalogue is changed by the procedure in W0's 4.11.

**Gives to the others.**

- **W2:** the layout system and the list at the end of 4.3 (the three blocks and the after block, the cap, the
  `afterFit` callback, the names). The started dead end is `env: "used"`. The arrival is untouched, and the
  builder's measurement of the liner over the heading at 390x664 is in W1's pass report for W2 to design
  against. W2 adds the seal's button to W1-T02's allowed list, and adds `openState` to W1-F13. W2 re-proves
  PH-06.fit sealed and opened, and may not lower a floor. On a couple's
  short phone the S envelope hides its "For" label and sets its line at 11 px; W2 and W4 decide what the sealed
  state shows at S.
- **W3:** `__gift.view()`; the flight now runs at every size, from a 12, 9 or 7 px square, between centres at
  most 239 px apart under 768 and 538 px apart from 768 (chords; the curved path stays inside W3's 256 and
  576), with the new square at least 16 px above the resting card on a phone; `.su` is
  in flow; line 1933 is gone and the Copy check's markup is `.chk-w > svg.chk`; lines 124, 125 and 141 are not to
  be restored; R09's hand-off is kept through the rewrite of `playStart` (gate MOT-11, which is W1's row and
  which W3 keeps green). W3 owns the speed limits; W1 changes no time and supplies the lengths.
- **W4:** the S cover is now on the couple's page on short phones, so it needs the code's line (W1-X01, gate
  OBJ-40, which is W4's and goes green in W4 pass 2 or is retired by the reviewer, by W0's procedure), a 44 px
  Copy target without the stopgap (W1-T03), and a fit under text spacing. `fitObjects` clears all three step
  classes. `hintText()` and the live sentence in `turn()` hold W1's strings, and `#turn-why` is where W4's words
  go. `env-used` is W4's to draw. W4 calls `fitCouple(true)` after anything that changes the card's height. The
  S envelope is already 306. R05, R16, CR-09 and CR-10 are untouched by W1.
- **W5a:** the compact year and its hooks (`[data-year]`, `[data-ph-row]`); the captions, the legend and the
  counts are untouched, so V13, V14 and V16 start from the baseline's words and are W5a's alone (ruling J16).
  At 1024x768 the left column has about 30 px before the register's new row meets the fold. The handover screen
  must pass W1-S06 at 320. W5a's passes are plan step 7 and need only this from W1.
- **W5b:** an in-flow `.su` (4.6) for the stand-in it rebuilds, and one `main` on the print sheet and the email.
- **W6 (Fable 5.2):** the list in W1's pass report of the stills, moments, states and sizes the presentation
  needs (section 5, step 9).

**Order inside W1.** The nine steps of section 5. Each step carries its own gate wiring. The builder commits
nothing; the reviewer commits the pass as one commit.

**Size.** About 320 lines of CSS and markup changed or added and about 150 lines of script, in one file, plus
the rows, roles and limits of 7.1 in the gate's files. The fit (4.3) and the phone mint (4.9) are the two places
to expect a second pass. Review by eye is the nine frame sets of 7.7.

**Still open when W1 is done.**

- The hand check on real phones (7.8) needs a person. Until it is done, `svh` is proved only where it equals the
  window.
- The line on the code at S (W1-X01, gate OBJ-40) is not met until W4 pass 2 (plan step 14).
- What the sealed S envelope shows a couple on a short phone (no "For", an 11 px line) is W2's and W4's.
- A phone on its side is not designed (D19).
- The hint sentence is seen only where it fits (D7). It is shown as work at the top of pack 1 (section 9,
  item 2) and is not asked. Seeing it everywhere would cost a smaller card at 390x664; that would be a founder
  pick, and no pack asks it.
- V15 waits on the founder's answer in pack 2 (item 2.4).
- W0's five changes above (PH-02, VEN-11, A11Y-07, the PH-06.fit clause, the extra sizes) are requests until
  W0's final catalogue carries them.
