# Venue console · design language

Binds every treatment after the second steer in `lock.md`. Technique only: no copy, and no deck content, only craft.

## 1. The idea

The decks are world class because each frame gives one idea one object at a scale that cannot be missed, draws every
number as something you can count rather than a chart you must read, and moves it on one curve, all inside four
materials and one short type ramp. The console takes that grammar whole (two grounds, alpha greys, one meaning for
indigo, mono capitals for where and how many, tiles and ticks for every count, choreography that plays once and always
lands) and changes only the dose, because a coordinator opens it every morning, out of order, to get something done.

## 2. The lock

THE LOCK (binding, enforced by the measured gate, identical for every treatment):
- Colour: only these, at any alpha. From the three decks: Ink #111111, Indigo #4f46e5, White #ffffff, Indigo on ink #6f68ee. From signal-design-system/tokens/tokens.css: #4338ca and #6366f1 (accent hover on paper and on ink), neutrals #fafafa, #f4f4f5, #3f3f46, #71717a, #d4d4d8, #a1a1aa, #0f0f10, #161618, #1d1d20, and the status tokens #10b981 (done), #f59e0b (in flight), #ef4444 (blocked), each with one job. Greys in the decks are white or ink at an alpha; do the same. Gradients, shadows, borders, SVG fills and strokes count.
- Type: Geist and Geist Mono only, weights 400 and 600 only. Sizes only from 11, 12, 13, 15, 16, 17, 20, 28, 38, 64, 96, 128, 288 px. Every text element has an explicit line-height.
- Radii: 0, 2, 4, 6, 8, 10, 12, 16, 24 or 999 px. Durations: 0, 80, 140, 220, 360, 400, 500, 560, 900, 1200, 1400 ms. Easing: cubic-bezier(0.23, 1, 0.32, 1) or cubic-bezier(0.77, 0, 0.175, 1).
- Contrast: WCAG AA for every text node on its real backdrop. Hit areas at least 44 px on the phone.

A component names a role, never a hex. A ground is a scope (`.g-ink`, `.g-paper`) that sets every role, so one
component renders on either ground and the App's dark theme comes free.

| Role | On paper `#ffffff` | On ink `#111111` | Job |
|---|---|---|---|
| `--bg` | `#ffffff` | `#111111` | the ground, painted as `background-color` on an ancestor of its text (never a gradient, image or shadow) so contrast is measured on the real backdrop |
| `--fg` | `#111111` | `#ffffff` | headlines, names, figures, started tiles, selected controls, the focus ring |
| `--fg2` / `--fg3` | ink .72 / .62 | white .72 / .60 | sentences and cells / kickers, labels, meta. fg3 is the text floor |
| `--rule` / `--rule2` | ink .12 / .34 | white .16 / .36 | row hairlines and empty seats / top rules, axes, control rings, outlines of "not yet". Never text |
| `--wash` / `--fill` | ink .04 / .06 | white .06 / .08 | row hover / pressed, field wells |
| `--tile-1..5` | ink .12 .26 .44 .66 1 | white, same steps | ranked shades in Insights |
| `--acc` / hover | `#4f46e5` / `#4338ca` | `#6f68ee` marks, `#4f46e5` fills / a 1px `#6366f1` ring on the fill | the plan being given / hover of the one indigo control |

The neutral hexes are allowed, not preferred, and only for parity with App surfaces: `#161618`, `#1d1d20`, `#0f0f10`
as the App's dark canvas, raised and sunken steps; `#f4f4f5` or `#fafafa` a field well or switch track on paper;
`#d4d4d8` a strong field ring on paper; `#3f3f46` long text on paper; `#71717a` meta on pure white only (fails on
`#f4f4f5`); `#a1a1aa` meta on ink. Never a third ground, never a card tint.

**Ink** is the rail, the stage, the type on paper and every started thing. **Paper** is the working sheet, and the
plan card on any ground. **Indigo has one meaning: the plan being given.** Five places only: the one give action per
view (`#4f46e5` fill, white label 6.3:1), the next empty seat on the shelf, the ampersand on the plan card and the start
button in the email preview, the ping when a plan is given, and the wordmark's full stop. Never words in a sentence,
links, focus, current or selected navigation, filters, hover fills, the rail, Insights, the term ruler, today on the
season ruler, a status, a large area (no indigo wall, stage or card ground) or a gradient. On ink it is a mark, a fill
or type at 20px 600 and up; white labels never sit on `#6f68ee` or `#6366f1` (4.29 and 4.47:1).

**Status**, one job each, always a mark beside ink or white words, never a fill behind text, never text on paper:
- `#ef4444` blocked means **it failed and needs you**: a plan that could not be delivered, a field that cannot be
  accepted, an action that did not go through. An 8px dot before the words, a 2px ring outside a seat, or a 2px left
  rule on a needs-attention line. Withdraw and remove are not failures: they stay ink.
- `#f59e0b` in flight means **money in flight**: payment is due. An 8px dot in a ruled notice; never on a plan or tile.
- `#10b981` done means **that worked, just now**: the check in a confirmation (copied, sent, saved, invited), gone
  within 1400ms. Never a lasting state: started plans are solid fg, never green.

## 3. Type

Geist for words and figures; Geist Mono for where, when and how many, always 400, never a sentence, name or claim.
Tracking tightens as size grows; mono runs wide. Leading is set on every style, never `normal`. Figures are tabular, so
a value changes without the line moving. No fluid sizes. Headlines balance, sentences wrap `pretty`, emphasis is colour.

| Style | Desk | Phone (under 768) | Weight | Tracking | Job |
|---|---|---|---|---|---|
| Display numeral | 288/240 on Home's stage; 128/112 at 768 to 1279 | 96/96 | 600 | -0.06em; -0.055em at 128; -0.05em at 96 | plans left. One per screen, ends in a full stop in its own colour, hangs -0.04em so the glyph sits on the margin |
| Headline | 64/64 on Home and the given moment; 38/40 on working views | 38/40 | 600 | -0.04em; -0.03em at 38 | the view's question or answer, one per view, sentence case |
| Lead | 28/36 | 20/30 | 400; names 600 | -0.015em | the couple's names heading the panel, a section's one line |
| Kicker | 15/20 mono caps | 11/16 mono caps | 400 | 0.08em | above every headline: where you are and how many |
| Body | 17/24; the one paragraph on Home or the given moment 20/30, max 580px | 16/24 | 400 | 0 | sentences |
| Row | names 17/24, cells 15/20 (compact: all 15/20) | 16/24, 15/20 | 600 names, 400 cells | 0 | register lines |
| Row figure | 20/24, unit after it in 15/20 fg2 | 17/24 | 600 | -0.015em | months left at the end of a line |
| Object figure | 38/40 | 28/36 | 600 | -0.03em | a figure standing on its object: above a week's stack, the shelf legend's lead count |
| Label | 11/16 mono caps | 11/16 | 400 | 0.08em | column heads, legend, tick and axis labels, rail counters, the "as of" line |
| Control | 15/20; fields 17/24 400; the counter field 20/30 400 | 16/24 | 600 | 0 | buttons, tabs, filters |
| Small | 13/18 | 13/18 | 400 | 0 | field messages, captions under an object, hints, breadcrumb |
| Chip | 12/16 | 12/16 | 600 | 0 | a count inside a control; the only use of 12 |
| Footer | wordmark 17/24 600 -0.03em lowercase; sentence 13/18 fg3; mono 11/16 | same | | | the end of a page or panel: what it holds, as of when |

## 4. Grounds and composition

Two grounds, and a surface is wholly one or the other: never a grey panel, a card on a card, a diagonal or a gradient
seam. The second surface on a view is the opposite ground inside an object (the white card on ink, an ink stage on
paper). A ground changes where the job changes, never for decoration. Three options, one per treatment:
- **Ink-led.** Rail, top bar and work panel all ink; the panel keeps the App's geometry (inset 8, radius 12, ring white
  .10). Paper appears once per view: the plan card. The shelf and numeral glow and every status mark is legible.
  Risk: long registers on ink tire; names fg, cells fg2, rules white .16, nothing dimmer.
- **Paper-led.** The App's light theme: ink rail and top bar, white work panel. Ink appears once per view as an object
  (the counter's card stand, an ink block of radius 12 holding the white card, or the panel's head). The register reads
  as a printed ledger. Risk: the first build's flatness; scale and objects must carry every view.
- **Ink stage over paper.** Home opens on an ink stage the full width of the work panel holding the counter and the
  shelf; the register continues on paper below a straight horizontal seam. The given moment is wholly ink; Plans,
  Insights, Team and Account are paper; on the phone the stage is the first screen. The decks' rhythm (the ground turns
  where the story turns) applied to a page that scrolls.

**Shell and grid.** The App's shell, unchanged: ink sidebar 248px (collapsed 60), top bar 48 with a 13/18 breadcrumb,
work panel inset 8 with radius 12; below 1024 a top bar and a second row of the five places, no drawer, no bottom bar.
Twelve columns, 24px gutters inside the work panel. Margins 72 on Home's stage and the given moment from 1440, 48 on
working views from 1280, 32 at 1024 to 1279, 24 at 768 to 1023, 16 on the phone. Splits land on seams: 6 and 6 for
counter and shelf, 8 and 4 for the register and needs attention. Furniture sits in one place on every view, as in the
decks: kicker top left, headline 8px under it, one object in the zone below, a foot at the end.

**Edges.** `--rule` between lines; `--rule2` for a sheet's top rule, axes, outlines; a 2px fg rule heads a checkpoint
(needs attention, a confirmation); a 5px double rule (1px fg top and bottom) over the register's total, paper only.
Every edge is a zero-blur ring (`box-shadow: 0 0 0 1px`), inset on marks so size never shifts. One drop shadow, for a
float (a menu, the card on paper): `0 1px 2px` ink .06 plus `0 12px 32px` ink .10. No shadow on ink.

**Density.** One headline, one object, one list per view; whole areas stay empty. A register line is 60px (compact
44); on the phone two stacked rows, at least 64px. Sentences stop at 580px. A figure appears once per view: the
numeral is never echoed in the rail, a band or a sidebar card.

**The rail**, from the decks' thumbnail rail. Live thumbnails do not translate (a daily tool needs no picture of where
it is); the grammar does. Labels 15/20 at fg3 (white .60 as colour, never opacity), current label fg; a 2px white bar
on the left edge marks the current place and glides 220ms; a mono 11/16 counter right-aligned (Plans `23`); an 8px red
dot on Plans only while a plan is undelivered; no indigo, current item included. `[` collapses to the 60px strip. The
wordmark heads the rail; its foot holds the person and a mono `AS OF` line. Below 1024 the row of places keeps this
grammar, the bar under the current label gliding sideways, each place 44px tall.

## 5. Signature moves

**5.1 The shelf: eighty plans as tiles.** One tile is one plan of the year, always 80, so the shape never changes and
only fills do. Order: started, then given and not started (undelivered first), then left: it reads as one sentence from
the top left, a gift fills the first empty seat, and nothing else moves. Sizes: 16 x 5 at tile 26, gap 6 (506 x 154)
from 1440; tile 22, gap 5 at 1024 to 1439; tile 20, gap 4 at 768 to 1023; 10 x 8 at tile 28, gap 6 (334 x 274) on the
phone. Radius 4. Each tile is an `<i>` (the seat ring) holding a `<b>` (the fill), so fills fade by opacity.
- Started: solid `--fg`. Given, not started: `inset 0 0 0 1.5px var(--fg)`, no fill. Left (and withdrawn before
  starting): `inset 0 0 0 1px var(--rule)`. Undelivered: the given outline plus a double ring,
  `0 0 0 2px var(--bg), 0 0 0 4px #ef4444`. Next seat (the first left tile, only for someone who can give now): the
  same double ring in `--acc`.
- Legend, no box: a 13/18 sentence ("One square is one plan.") then three counts, each a 13px tile, a mono label and a
  figure: `STARTED 16 · GIVEN 7 · LEFT 57`. The counts are filters (section 7).
- The grid is `role="img"` labelled with the allowance sentence shown on screen. A viewer's shelf draws the undelivered
  plan as given and has no next seat.

**5.2 Plans left.** The display numeral in fg (never indigo) with its full stop, above the shelf, sharing its left edge;
12px under it the unit in mono 15/20 caps fg (`PLANS LEFT OF 80 THIS YEAR`), then a 17/24 fg2 sentence on when the year
renews with a text link to ask for more plans, no price. With nothing given it reads 80.

**5.3 Time left on every started plan: the term ruler.** One tick per month of the 548-day term (18 ticks), pitch 6,
1px wide, 103px long, in one aligned column so remaining time scans down the register without reading a number.
Months gone 1 x 8 `--rule2`; months left 1 x 12 `--fg`; the current month 2 x 12 `--fg`. The row figure follows (`16`
then `months left`) with the run-until date in mono 11/16 fg3 under it at desk. Not started: the same span as one
1.5px dashed `--rule2` line, because the clock is not running. Withdrawn: words only. In the panel: pitch 16, ticks
1 x 24 and 1 x 16, mono month labels, and the sentence that says "at least". On the phone: under the names, pitch 8.

**5.4 Kickers and counters.** Every view has a mono kicker, place then counts, middot-separated (`PLANS · 23 GIVEN`).
Counters read like a folio (`16 OF 23 STARTED`); two-digit padding only in the register's index column. Mono says
where, when and how many; the sentence beside it says what.

**5.5 The wordmark.** Lowercase `signal studio`, 17/24 600 -0.03em, its full stop an `::after` mark in `--acc`, the one
decorative glyph exempt from text contrast. Once per screen (the rail or the phone's top bar); 13/18 on the card's foot.

**5.6 The plan card**, the one object a couple receives. Portrait A6 (105:148), radius 6, white on any ground; on paper
a `--rule2` ring and the float shadow, on ink nothing. 296 x 418 on the counter, 200 x 282 in the panel, full width up
to 296 on the phone. Inside a 24px margin: a mono 11/16 line saying who it is from; the **monogram**, carried from the
last round: the two initials at 96/96 600 -0.05em ink with the ampersand between at 64/64 400 in indigo, the card's
one indigo; their names 20/30 600; the wedding date in mono 15/20 caps when known; a 1px rule; a 13/18 fg2 foot line
and the small wordmark. Initials keep their accents; names arrive as typed, instantly. Before anything is typed the
ampersand stands alone over `Their names` in fg3, never hollow outline type or a blank rule. Never landscape, a
gradient, sheen, guilloche, rings, a chip, a code on its face, a tilt, or a dark or indigo ground: those read as a
bank card. The email is the card's second face (section 7).

**5.7 Needs attention**, the last round's best rail. On Home beside or under the counter: the 2px fg checkpoint rule,
the kicker `NEEDS YOU · 1`, then up to three lines, each an 8px red dot only if something failed, the names 17/24 600,
what happened in one 15/20 fg2 sentence, and the fix as an underlined 15/20 600 text action (hit 44). Then
`STARTED LATELY`, three lines with the term ruler; then `THIS WEEK`, seven 26px day squares (a planning day solid fg,
fewer than three couples a `--rule` seat) over mono day initials, and a link to Insights. Nothing to fix: one fg
sentence, no illustration, no green. Order matches the register: undelivered, then soonest wedding.

**5.8 The season ahead.** On Plans, above the register: a ruler from today to the year's renewal across eight or
twelve columns. A 1px `--rule2` baseline; ticks for days 1 x 5 `--rule2` (desk only), Mondays 1 x 9 `--fg3`, months
1 x 15 `--fg` with a mono 11/16 label 6px under; today a 2 x 15 fg line labelled `TODAY`; renewal a labelled end mark.
Each dated wedding is a 10px mark above the line in the shelf's grammar (solid started, 1.5px ring given, red outer
ring undelivered); weddings after renewal gather as `+N LATER` at the end; plans with no date are counted, not drawn.
On the phone it scrolls sideways in its own row, today at the left edge. Not drawn for a viewer.

## 6. Motion

`--ease: cubic-bezier(0.23, 1, 0.32, 1)` for anything that arrives, answers or changes state.
`--ease-travel: cubic-bezier(0.77, 0, 0.175, 1)` for anything that travels and stays: the rail bar, a panel over the
page, the flown tile, the card stack, a switch thumb. Durations by job: 80 press; 140 hover, exits, cross-fades; 220
select, value swap, bar glide; 360 land; 400 a panel over the page; 560 one object moving; 900 to 1400 only as the
total of the first Home of the day or the given moment.
- The settled frame is designed first and says everything; motion lives under `html.anim`, added only when reduced
  motion is off. Animate opacity and transform only. Never transition `color`, `background-color`, shadow colour,
  `fill` or `stroke` between two hexes (every in-between frame is off the lock): change one hex's alpha, or cross-fade.
- Every transition and keyframe takes a ladder duration and one of the two curves, never `ease` or `linear`. Delays
  are not durations; keep staggers to 16, 40 and 80ms steps. Any key, press or wheel settles everything at once
  (`.is-still` drops transitions for one frame). Nothing loops. Nothing waits: controls are live from the first frame.

| Moment | Choreography | Verdict |
|---|---|---|
| First Home of the day | Each part fades in and rises 12px over 360: kicker 0, headline and numeral 80, sentence 160, shelf 240, needs attention 320; the card rises 24px over 560 with opacity in 140; lines +40 each, first six only | **Animate, once a day.** The morning opening; later arrivals are settled |
| Any later arrival | One 140 fade, no rise, no stagger | **Restrained.** Daily use must feel instant |
| View change | Outgoing fades and rises 8px over 140; incoming starts at 80 by the arrival rule; the rail bar glides 220 on the travel curve; focus goes to the heading at once. Across grounds a work-panel overlay in the new ground fades in over 400 on the travel curve and content enters at 140. Never a wipe | **Animate, briefly.** It says where you went; under 560 in all |
| The numeral | Arrives whole. On a change only the changed digits roll: old out to -0.25em, new in from 0.25em, opacity with them, 220 | **Animate on change, restrained on arrival.** Counting up from zero shows wrong numbers every morning |
| Tiles filling | First Home of the day: seats appear together over 140; started fills land 220 each (opacity, scale .6 to 1), delay 140 + 16 per tile; given outlines fade 220 from 360 + 16 per tile, the failure ring with them; the next seat's indigo ring closes from scale 1.4 over 360 at 640; one ripple ring grows 1 to 3.2 and fades over 560 at 820 | **Animate, once a day.** The year assembling is the console's opening image; done by 1380 |
| A plan is given | 0 the send button presses. 80 the form fades out over 140; the card holds. 140 the given headline cross-fades in over 220. 160 a copy of the card lifts to 1.04 and up 8px over 140. 300 the copy flies on a rising arc into the next seat, scaling to a tile, 560 on the travel curve; in its last third its face fades to a plain outline so it lands as the seat. 860 the seat takes over: the indigo ring closes from 1.4 over 360 and one ripple runs 500; the numeral's digit rolls 220. 980 the new line is written at the top of its group, in from -12px over 360. The card stays as the receipt. Phone: no flight; the card presses and settles over 220, the headline swaps, the digit rolls | **Animate: the main delight.** The moment the console exists for. It shows where the plan went and what it took from the year, once per gift, done by 1360 |
| Hover | Rows take `--wash` over 140; rail and chrome labels go fg3 to fg (one hex's alpha); the primary fill shows a `#4338ca` layer by opacity over 140 (on ink a `#6366f1` ring); a text action's underline goes `--rule2` to fg. No lift, scale or glow | **Restrained.** It answers; it does not perform |
| Press | Scale .98 over 80; .99 for full-width lines and the counter's 56px button | **Restrained.** Felt, not seen |
| Focus | 2px solid fg outline, offset 3px, inset -2px inside lines and the rail, no transition, never indigo; fields take the same ring | **Restrained.** Instant and certain |
| Panel | Beside the register (1024 and up): in by 24px and opacity over 360; names at 40, card 80, lines +40. Over the page (768): scrim ink .36 fades over 220, panel slides in over 400 on the travel curve. Close: 220 out by 16px; Escape a 140 fade; focus returns to the line. Phone: a view change | **Animate, briefly.** The plan arrives beside its line |
| Copy confirmation | Label becomes `Copied` and a 12px `#10b981` check draws (dash offset 1 to 0) over 220 beside it; the button keeps its longer label's width; reverts after 1400 with a 140 fade; the live region says it | **Animate, small.** Local proof, no toast |
| Loading | A still tracing of the settled layout in `--rule` and `--fill`, said once | **Restrained.** No shimmer: nothing loops |
| Reduced motion | No `anim` class: no transition, stagger, flight, ripple or roll; states change at once; a live media change settles everything and drops the class | **Settled frame only** |

## 7. Interaction set pieces

Only where they help a coordinator; never carried objects on navigation, wheel-to-advance, typing or hint lines.
- **Scrub the season.** On the season ruler, a 4-week window drawn as a 4px radius-2 `--tile-3` band above the line,
  driven by a native `<input type="range">` (keyboard and assistive tech for free) with a 26px tile knob, hit 44. Drag
  snaps to weeks, arrows step a week; the register filters live to weddings in the window and a mono caption names
  the window and how many weddings it holds. Transitions are off while dragging so the band tracks the finger; Escape
  clears. It answers the daily question: who marries soon.
- **The shelf's counts filter.** `STARTED`, `GIVEN` and `LEFT` are a pressable group (`aria-pressed`, hit 44): one
  press filters the register and fades non-matching tiles to .24 over 220, 16ms per column from the first, so the
  change travels from a source. Pressed is solid fg with `--bg` text, never indigo; focus stays put; the live region
  says what shows.
- **Card and email as a stack.** What the couple receives has two faces and two tabs turn them: front at rest, back at
  `translateY(-16px) scale(.96)` under a `--bg` .5 dim layer; a turn is 560 on the travel curve; arrow keys step.
- **How it reaches them.** A two-option switch (email or hand over), a solid fg thumb sliding 220 on the travel curve,
  options 44 tall; the address field appears below with a 360 land.

## 8. What not to do

From the last round: **off-token palettes** (no navy, bone, cream, lavender, mint, gold, blush, botanical green or
safety orange; no hex "close to" a token; no `color-mix`, filter or blend mode that makes a new colour; greys are
alphas); **a tech-poster feel** (no electric contrasts, glows, blur, glass, grain or noise; one numeral or one headline
leads a zone, never both at full size, and no figure appears three times); **credit-card plans** (see 5.6: a plan is
stationery, portrait, white, typeset); **decoration that slows the task** (no festoons, glasshouses, illustrations or
textures; a picture of the eighty must be the data; every beat skippable and at most once a day); **loud error slabs**
(no saturated fill behind words, nothing overhanging its column; a failure is a dot, a ring or a 2px rule beside a
sentence that says what happened and what to do).

From the first build: **no scale** (largest thing a 40px line; each view needs a statement at 64 or a numeral at 96
and up); **no object** (a blank card, an empty names line, a card clipped at the fold, the eighty said but not drawn);
**no motion** (two keyframes; the console needs the opening, the gift and the roll).

Against the gate and the reader: dimming text with `opacity` (the gate cannot see it and real contrast fails); fluid
type; weights 500 or 700; a missing line-height; a radius off the ladder, including one interpolated mid-flight (scale
with transform instead); indigo as small text on ink; status colours as text on paper; white on light indigo fills;
controls under 44px on the phone (grow the hit area with an absolutely placed `::after` at negative insets); any remote
request (fonts are local Geist and Geist Mono; drawing is CSS and inline SVG).
