# Venue console · full build spec · Ink

Written 3 December 2026 at the close of the deck-language round. Design only: technique from the founder's decks,
never their words, figures, names or images. Invented venue and couples only, exactly as `fixture.js` gives them.

**Status.** The recommended base and this spec are a **delegated decision**, not a founder pick. Choosing the look
is the founder's design lock (`lock.md`, second steer). If he overrules the base, sections 2, 3, 9 and 10 still
bind, and section 11 says what changes.

This file binds the full build together with `LANGUAGE.md`. Where they differ, this file wins, and section 0.4 lists
every departure with its reason.

---

## 0. The decision

### 0.1 The field

| Treatment | Fidelity | Craft | Feeling | Utility | Motion | Studio | Mean | Lowest |
|---|---|---|---|---|---|---|---|---|
| **Ink (k8), the base** | **8.6** | **8.5** | **8.6** | 7.5 | 8.2 | 8.2 | 8.3 | **7.5** |
| Ink and paper (k10), runner-up | 8.4 | 8.3 | 8.5 | 7.3 | **8.8** | **8.4** | 8.3 | 7.3 |
| Paper (k9) | 8.0 | 7.8 | 8.4 | 7.8 | 7.9 | 7.5 | 7.9 | 7.5 |
| Gallery (reference, off-token) | 3.9 | 7.2 | 7.8 | 8.4 | 8.5 | 7.2 | 7.2 | 3.9 |
| First build (control) | 5.0 | 6.4 | 6.3 | 8.1 | 5.2 | 6.3 | 6.2 | 5.0 |

All three new treatments read zero drift on the measured gate at 1440 and at 390 by 844. Gallery and the first
build are references and are never a base.

### 0.2 Why Ink

1. **The gate is the lowest seat, and Ink's lowest seat is the highest.** Ink and Ink and paper tie on the mean.
   Head to head, Ink leads on four lenses (fidelity, craft, feeling, utility) and trails on two (motion, studio).
2. **It answers the founder's steer most directly.** He said the last round had fallen far from Signal Studio's
   tokens. Three of six judges (fidelity, craft, feeling) ranked Ink first, each citing the same things: it never
   leaves the decks' ground, its insights are drawn only in the decks' tile and tick marks, and one material holds
   on every screen and at both sizes.
3. **Its register is already the most legible of the three.** Bold names, wedding dates in sentence case, large
   row figures, one underlined next step. Utility is the lowest lens for every new treatment, and Ink starts with
   the fewest legibility defects to fix there.
4. **Its weaknesses are composition and code, not identity.** The wireframe card, the dead void, the repeated
   constant, the dense insights screen, the kinked flight and the hidden scrub handle are all fixable inside the
   look. The runner-up's best work (its motion engine, numbered rail, insights opener and give stage) transfers
   onto Ink without its change of ground.

### 0.3 Grafts and cuts

| From | Graft |
|---|---|
| Ink and paper | The motion engine: a live reduced-motion listener, `still()` on any key or press, navigation timers kept apart from settling so a key can never strand a view change |
| Ink and paper | The numbered mono rail, `01` to `05`, the decks' slide rail turned into product chrome |
| Ink and paper | Insights opens as a slide: a 64 headline stating the finding, the seven days beside it, and the "still being counted" line |
| Ink and paper | Give: the stack shows exactly the back sheet's first line, never clipped fragments, and one caption says what each sheet is |
| Ink and paper | Needs you lines: one plain sentence, then exactly one action |
| Ink and paper | The open plan orders its sections by standing (waiting: hand it over first; started: time left first) |
| Ink and paper | The cooling "Send again in 18 min" with its reason, and the exact term sentence ("548 days from ...") |
| Ink and paper | Loading that holds final geometry and says "Getting your plans" after 400ms |
| Paper | The flight arc built from two wrappers (x on the travel curve; y rising then falling), so the card is placed, not thrown |
| Paper | The give headline rewrites itself as names are typed: "A plan for Orla & Conor." |
| Paper | The empty card: the indigo ampersand alone at 128 over "Their names", replacing the dashed initial slots |
| Paper | Insights day tiles carry the weekday large and the date small, so no tile reads as a count |
| Paper | The "So far" history in deck dots, with each action at the step it answers |
| Paper | Complementary suppression: a split is withheld whenever its small side could be worked out from the total |
| Paper | The card's caption anchored under the card: "The next one is plan 24 of 80." |
| Gallery (reference) | Days waiting as the time signal on every plan not yet started, re-drawn on the lock |

| Cut from Ink | Why |
|---|---|
| Dashed initial slots on the empty card | Four seats read them as a wireframe |
| The floating "The next one is plan 24" note in the void beside the card | Unanchored; the caption moves under the card |
| "18 months" as a large figure on every waiting line, over a dashed rule | A constant drawn seven times; the term is said once in the group head |
| Boxed legend chips | The legend has no box; pressed is solid fg |
| Seven insights on one 1440 by 900 screen | One idea per band, in sequence |
| The panel and phone card built as the 296 card scaled by transform | Its type rendered at 7 to 9px while the gate read 11 and 13 |
| The season scrub's invisible handle | The window and knob are drawn at rest |
| The three-keyframe flight with a 0.34 midpoint | It kinked at the apex and looked thrown |
| The flight starting from a re-rendered receipt on another screen | The card she made must be the one that sends the copy |
| `position: fixed` on the flight layer | The master contract forbids it; the Design Console embeds the page |
| The date in the top bar as well as the rail foot | One as-of line per screen |
| Mono used for a sentence (the footer's privacy line) | Mono says where, when and how many, never a sentence |
| Hard-coded milliseconds | Durations are tokens (section 9.1) |

### 0.4 Departures from `LANGUAGE.md`

1. **Waiting lines show days waiting, not a dashed ruler.** A plan not yet started carries how long since it was
   given ("43 days"). The clock not running is said once, in the group head. Seven identical marks were noise to
   every seat; days waiting is the one variable a coordinator acts on.
2. **Needs you sits in the stage, under the allowance**, and lists only what failed or what only this person can
   do. Waiting couples to chase are in the register, already sorted. "Started lately" is the register's started
   group; "This week" is the register's foot.
3. **The shelf legend's LEFT carries no figure.** Plans left is said by the numeral and the sentence; a third copy
   breaks the rule that no figure appears three times.
4. **The phone's Home card is the 200 by 282 card beside the 96 numeral**, not full width, so the field, the count
   and the card all fit the first phone screen.
5. **The 200 by 282 card is its own layout** with its own type on the ramp (section 5.3). Text is never scaled.
6. **The allowance-year ruler** under the shelf on Home and on Account. It carries the renewal day, so the sentence
   above it does not repeat it.
7. **Insights day tiles** are large (one seventh of the content width) with the weekday at 28; Home's "This week"
   keeps 26px squares.
8. **The open plan is ink like the page**, separated by a rule, not a raised slab. One ground.

---

## 1. Thesis

The console is the house in the evening. Everything sits on ink, the way the decks' rail and title slides do, and
the only paper on the page is the plan itself: a white card with the couple's monogram and an indigo ampersand.
The year is a shelf of eighty seats under a numeral you cannot miss, and every count is drawn as something you can
count: tiles, ticks and rulers, never a chart you must read. One thing moves at length: when a plan is given, the
card the coordinator just made sends a copy into the next empty seat, the seat pings, and the year counts down by
one. Everything else answers, arrives once, and gets out of the way, because a coordinator opens this every
morning, out of order, to get something done.

A first-time visitor reads three things, in order: **"Who is it for?"** with the indigo **Give a plan**; the
**"57."** with PLANS LEFT OF 80 THIS YEAR; and **the card** they are about to give.

---

## 2. The lock, with roles

### 2.1 The lock (binding, enforced by the measured gate)

THE LOCK (binding, enforced by the measured gate, identical for every treatment):
- Colour: only these, at any alpha. From the three decks: Ink #111111, Indigo #4f46e5, White #ffffff, Indigo on ink #6f68ee. From signal-design-system/tokens/tokens.css: #4338ca and #6366f1 (accent hover on paper and on ink), neutrals #fafafa, #f4f4f5, #3f3f46, #71717a, #d4d4d8, #a1a1aa, #0f0f10, #161618, #1d1d20, and the status tokens #10b981 (done), #f59e0b (in flight), #ef4444 (blocked), each with one job. Greys in the decks are white or ink at an alpha; do the same. Gradients, shadows, borders, SVG fills and strokes count.
- Type: Geist and Geist Mono only, weights 400 and 600 only. Sizes only from 11, 12, 13, 15, 16, 17, 20, 28, 38, 64, 96, 128, 288 px. Every text element has an explicit line-height.
- Radii: 0, 2, 4, 6, 8, 10, 12, 16, 24 or 999 px. Durations: 0, 80, 140, 220, 360, 400, 500, 560, 900, 1200, 1400 ms. Easing: cubic-bezier(0.23, 1, 0.32, 1) or cubic-bezier(0.77, 0, 0.175, 1).
- Contrast: WCAG AA for every text node on its real backdrop. Hit areas at least 44 px on the phone.

### 2.2 Grounds and roles

A component names a role, never a hex. Two scopes set every role: `.g-ink` (the console) and `.g-paper` (inside
the plan card, the email face and the print host). One ground per surface; the card is the only paper object.

| Role | `.g-ink` (console) | `.g-paper` (card, email, print) | Job |
|---|---|---|---|
| `--canvas` | `#0f0f10` | n/a | the App's dark canvas: rail, top bar, the gutter round the work panel |
| `--bg` | `#111111` | `#ffffff` | the ground, painted as `background-color` on an ancestor of its text |
| `--fg` | `#ffffff` | `#111111` | headlines, names, figures, started seats, selected and pressed controls, focus ring |
| `--fg2` | white .72 | ink .72 | sentences, cells, captions |
| `--fg3` | white .60 | ink .62 | kickers, labels, meta, placeholders. The text floor |
| `--rule` | white .16 | ink .12 | row hairlines, empty seats. Never text |
| `--rule2` | white .36 | ink .34 | top rules, axes, control rings, "not yet" outlines, field rings. Never text |
| `--wash` | white .06 | ink .04 | row hover, pressed lines |
| `--fill` | white .08 | ink .06 | field wells, skeleton blocks |
| `--tile-1..5` | white .12 .26 .44 .66 1 | ink, same steps | ranked shades in Insights, the scrub window (tile-3) |
| `--acc` | `#6f68ee` marks; `#4f46e5` fills | `#4f46e5` | the plan being given |
| `--acc-hover` | a 1px `#6366f1` ring over the fill | a `#4338ca` layer by opacity | hover on the one give action |
| `--done` `--flight` `--blocked` | `#10b981` `#f59e0b` `#ef4444` | same, marks only | one job each (2.4) |

Work panel: `#111111`, inset 8, radius 12, ring `0 0 0 1px` white .10. The rail and top bar sit on `--canvas`.
No grey panels, no card on a card, no gradient, no glow, no blur and no drop shadow anywhere on screen: on ink the
card has no ring and no shadow.

The neutral hexes stay in the config for App parity. In this build `#0f0f10` is the canvas, `#f4f4f5` the field
well inside the email face, `#3f3f46` the email's body text and `#fafafa` the print page. `#161618`, `#1d1d20`,
`#71717a`, `#a1a1aa` and `#d4d4d8` are not used, because greys are alphas. A component never reaches for a hex
directly.

### 2.3 Indigo has one meaning: the plan being given

Five places, and nowhere else:
1. The one give action per view: `#4f46e5` fill, white label (6.3:1). On Home "Give a plan"; on Give "Send their
   plan" or "Make their plan"; on the given moment "Give another"; on Plans "Give a plan".
2. The next empty seat on the shelf: a double ring, `0 0 0 2px var(--bg), 0 0 0 4px #6f68ee`.
3. The ampersand on the plan card (`#4f46e5` on paper) and the "Start your plan" button in the email face.
4. The ping when a plan lands: one ripple ring in `#6f68ee`.
5. The wordmark's full stop.

Never: words in a sentence, links, focus, the current place, a pressed filter, hover fills, the rail, Insights,
the term ruler, today on any ruler, a status, a large area, a gradient. On ink, indigo is a mark or a fill, never
text under 20px 600. A white label never sits on `#6f68ee` or `#6366f1`. When giving is closed (cancelled,
unavailable, a viewer, no plans left), the give action and the next seat disappear; the card's ampersand and the
wordmark stay, because they belong to the objects.

### 2.4 Status: one job each, always a mark beside words

- `#ef4444` **it failed and needs you**: an undelivered plan, a field that cannot be accepted, an action that did
  not go through. An 8px dot before the words, a 2px ring outside a seat or season mark, or a 2px ring on an
  invalid field. Never text, never a fill. Withdraw and remove are not failures; they stay fg.
- `#f59e0b` **money in flight**: payment is due. An 8px dot in a notice and beside Account in the rail. Never on a
  plan, seat or tile.
- `#10b981` **that worked, just now**: the 12px check in a confirmation (copied, sent, saved, invited), gone by
  1400ms. Started plans are solid fg, never green.

---

## 3. Type

Geist for words and figures. Geist Mono for where, when and how many, always 400, caps at .08em, never a sentence,
a name or a claim. Figures tabular. Leading declared on every style. No fluid sizes. Headlines `text-wrap: balance`,
sentences `text-wrap: pretty`. Emphasis is colour (fg against fg2), never weight 500 or 700.

| Style | 1280 and up | 768 to 1279 | Under 768 | Weight | Tracking | Job |
|---|---|---|---|---|---|---|
| Display numeral | 288/240 (Home, Totals) | 128/112 | 96/96 | 600 | -0.06em; -0.055em at 128; -0.05em at 96 | plans left. One per screen. The full stop is a square in fg; hangs -0.04em |
| Given numeral | 128/112 | 128/112 | 96/96 | 600 | -0.055em | plans left on the given moment |
| Headline | 64/64 on Home, Give, given, Totals, the Insights opener; 38/40 on Plans, Team, Account | 38/40 | 38/40 | 600 | -0.04em; -0.03em at 38 | the view's question or answer, one per view |
| Lead | 28/36 | 28/36 | 20/30 | 400; names 600 | -0.015em | the couple's names in the panel; a band's one line |
| Object figure | 38/40 | 38/40 | 28/36 | 600 | -0.03em | a figure standing on its object (a week's stack, "16 of 23", the panel's months left) |
| Kicker | 15/20 mono caps | 15/20 | 11/16 | 400 | 0.08em | above every headline: where, then how many |
| Body | 17/24; Home and given paragraph 20/30, max 580px | 17/24 | 16/24 | 400 | 0 | sentences |
| Row names | 17/24 | 17/24 | 16/24 | 600 | 0 | a register line's couple |
| Row cells | 15/20 | 15/20 | 15/20 | 400 | 0 | standing, how given, wedding |
| Row figure | 20/24, unit 15/20 fg2 | 20/24 | 17/24 | 600 | -0.015em | months left, days waiting |
| Label | 11/16 mono caps | 11/16 | 11/16 | 400 | 0.08em | column heads, legend, ticks, rail index and counter, as-of |
| Control | 15/20; the counter's button 17/24 | 15/20 | 16/24 | 600 | 0 | buttons, tabs, filters, text actions |
| Field text | 17/24; the counter field 20/30 | 17/24 | 16/24 | 400 | 0 | what is typed, placeholders in fg3 |
| Code | mono 17/24 in the panel; mono 28/36 on the given moment | same | 17/24 | 400 | 0.04em | a plan's code, where a couple types one |
| Link address | mono 13/18 fg2 | same | 13/18 | 400 | 0 | a plan's link, breaking only after `/` |
| Small | 13/18 | 13/18 | 13/18 | 400 | 0 | field messages, captions, hints, breadcrumb |
| Chip | 12/16 | 12/16 | 12/16 | 600 | 0 | a count inside a control; the only use of 12 |
| Footer | wordmark 17/24 600 -0.03em; sentence 13/18 fg3; mono 11/16 | same | same | | | the end of a page or panel |

The card has its own table in 5.3. Wedding dates in the register are Geist sentence case ("Wedding 16 Oct 2027"),
never mono caps.

---

## 4. Grid and composition

### 4.1 Shell

- **1024 and up:** rail 248 on `--canvas` (collapsed 60 with `[`), top bar 48 with a 13/18 breadcrumb
  (`Glenmara House / Plans / Emma & Oisín`), the work panel inset 8, radius 12. The page never scrolls; `.main`
  and `.panel` scroll inside the shell. No `position: fixed` anywhere.
- **Under 1024:** a 48 top bar (wordmark left; venue name right in 13/18 fg2) and a row of the five places, each
  44 tall, a 2px fg bar under the current one. No drawer, no bottom bar. The work panel runs edge to edge with no
  radius.

### 4.2 Columns and margins

Twelve columns, 24 gutters, inside the work panel.

| Width | Home stage and the given moment | Working views | Shelf | Numeral |
|---|---|---|---|---|
| 1440 and up | 72 | 48 | 16 x 5, tile 26, gap 6 (506 x 154) | 288/240 |
| 1280 to 1439 | 48 | 48 | 16 x 5, tile 22, gap 5 (427 x 130) | 288/240 |
| 1024 to 1279 | 32 | 32 | 16 x 5, tile 22, gap 5 | 128/112 |
| 768 to 1023 | 24 | 24 | 16 x 5, tile 20, gap 4 (380 x 116) | 128/112 |
| under 768 | 16 | 16 | 10 x 8, tile 28, gap 6 (334 x 274) | 96/96 |

At 1440 the Home allowance zone is 506 wide: the shelf sets it and the centre gutter gives up 2px. Sentences stop
at 580px.

### 4.3 Furniture

Every view: a mono kicker top left, the headline 8px under it, one object in the zone below, one list, a footer.
One headline, one object, one list per view. A figure appears at most twice per view. Whole areas stay empty.

### 4.4 Edges

`--rule` between lines. `--rule2` for a band's top rule, axes, outlines. A 2px fg rule heads a checkpoint (Needs
you, a confirmation, a notice). A 5px double rule (1px fg top and bottom) only over the register's foot total on
Plans. Every edge is a zero-blur ring (`box-shadow: 0 0 0 1px`), inset on marks so size never shifts.

### 4.5 First-screen acceptance

These are gate conditions for the full build's frames, not hopes.

| View | Must be wholly in the first screen |
|---|---|
| Home 1440 x 900 | the question, the field and Give a plan, the whole card and its caption, the numeral, the whole shelf and legend, the year ruler, the Needs you head and its first line (names, what happened, the fix) |
| Home 1280 x 800 | the question, the field and button, the whole card, the numeral, the shelf, the Needs you kicker and first names line |
| Home 390 x 844 | the kicker, the headline, the field and button, the card beside the numeral and its unit |
| Give 1440 x 900 | every field, the delivery choice, Send their plan with its consequence line, the whole card |
| Given 1440 x 900 | the headline, the card, the hand-over kit or next steps, the numeral and the seat the copy lands in |
| Plans 1440 x 900 | the headline, find and filters, the season ruler, the Waiting head and at least five lines |
| Plan panel 1440 x 900 | the names, the standing sentence, the card and facts, and the first section of its standing |
| Plan 390 x 844 | the names, the standing sentence, the action for its standing as a full-width button, the link and the code with their copy buttons |
| Insights 1440 x 900 | the headline, the seven days and their legend, the threshold sentence, the next band's kicker |

---

## 5. Components

### 5.1 Shell and navigation

**Rail (1024 and up).** Top: the wordmark `signal studio` 17/24 600 -0.03em lowercase, its full stop an `::after`
square in `#6f68ee`; beside it the collapse toggle (16px icon, 44 hit). Then `VENUE` label and `Glenmara House`
15/20 600. Then the places, each a 44px row:

- a mono index 11/16 fg3 (`01` to `05`; a viewer sees only `01 Totals`);
- the label 15/20 fg3, the current one fg 600 (colour by alpha of one hex, never opacity);
- a mono counter 11/16 fg3 right-aligned (Plans `23`);
- an 8px `#ef4444` dot straight after the Plans label (apart from the counter, so it reads with the word, not the
  number) while a plan is undelivered; an 8px `#f59e0b` dot beside Account while a payment is due. While loading,
  the counter is a 14 x 12 fill and no dot is drawn;
- a 2px white bar on the left edge of the current place, gliding 220 on the travel curve.

Foot: a rule, the person (32px initials in a `--rule2` ring, radius 999, mono 11/16; name 15/20 600; role 13/18
fg3), then `AS OF 14 APR 2027 · 10:40` mono 11/16 fg3. The as-of lives here and in footers, never in the top bar.

Collapsed (60): the wordmark becomes `s.` with its indigo stop, each place shows only its index with the bar, the
label moves to `aria-label` and a 13/18 tooltip on hover and focus. The counter and dots stay as an 8px mark.

**Places row (under 1024).** Five labels at 16/24 (15/20 from 768), each 44 tall and padded to a 44 hit, fg3 with
the current fg 600, the bar under it gliding and resizing over 220 travel, the red dot after Plans. No indices.

**Skip link** first in tab order, white with ink label, radius 8, 44 tall, visible on focus only. **Live region**
`[data-live]` polite, one sentence per action.

### 5.2 Kickers, headlines and footers

Kicker: place then counts, middot-separated (`PLANS · 23 GIVEN THIS YEAR`). Counters read like a folio
(`16 OF 23 STARTED`). Footer of a page: a `--rule` top, the sentence 13/18 fg3 left ("Glenmara House · 24 plans
in your register · as of Wednesday 14 April 2027, 10:40."), the privacy line 13/18 fg3 right ("What a couple plans
inside their plan stays theirs. It is never shown here."). Two lines on the phone.

### 5.3 The plan card

The one object a couple receives. Portrait A6 (105:148), radius 6, white, `.g-paper` inside. On ink: no ring, no
shadow. Never landscape, a gradient, sheen, rings, a chip, a code on its face, a tilt, or a dark or indigo ground.
Names arrive as typed, instantly. Initials keep their accents (`Á`, `Ó`). Built natively at two sizes; transform is
allowed only on the flight copy in motion.

| Part | Counter card 296 x 418 (margin 24) | Small card 200 x 282 (margin 16) |
|---|---|---|
| From line | mono 11/16 fg3, two lines: `WITH THE COMPLIMENTS OF` / `GLENMARA HOUSE` (fg) | the same, 11/16 |
| Monogram initials | 96/96 600 -0.05em ink | 64/64 600 -0.05em |
| Ampersand between them | 64/64 400 `#4f46e5`, baseline-aligned | 38/40 400 `#4f46e5` |
| Ampersand alone (nothing typed) | 128/128 400 `#4f46e5`, over `Their names` 20/30 fg3 | 64/64 over `Their names` 15/20 fg3 |
| Names | 20/30 600 ink | 15/20 600 |
| Wedding date | mono 15/20 caps fg2 (`10 JUNE 2028`), omitted when unknown | mono 11/16 |
| Rule | 1px `--rule` | 1px `--rule` |
| Foot | 13/18 fg2 "A private wedding plan." left; small wordmark 13/18 600 right | wordmark 13/18 only |

The monogram is set when the field holds two names joined by `&` or `and`; one name shows that initial alone
with the ampersand after it; more than two words per side take the first letter of the first word. No dashed
slots and no blank rule at any time.

**Caption under the card** (Home, first): 13/18 fg2 "The next one is plan 24 of 80." 12px below the card's
bottom edge, left-aligned to it.

**The email face** is the card's second face, the same size, `.g-paper`: a mono 11/16 head (`FROM` Signal Studio
for Glenmara House, `TO` the address, `SUBJECT` "Your wedding plan, with the compliments of Glenmara House"), a
rule, the greeting 17/24 600 ("Orla & Conor,"), two sentences in 15/20 `#3f3f46`, the "Start your plan" button
(`#4f46e5`, white label, 44, radius 8), and a 13/18 foot. The sender wording is the recommendation, not a decision
(open question 5).

**Print host** `[data-printhost]`: the card at 105 x 148mm on `#fafafa` page, ink on white, indigo ampersand.

### 5.4 The 80: shelf, legend, year ruler, and the line

**The shelf.** One seat is one plan of the year; always 80, so the shape never changes and only fills do. Order
from the top left: started, then given and not started (undelivered first), then left; a gift fills the first
empty seat and nothing else moves. Each seat is an `<i data-slot>` (the ring) holding a `<b>` (the fill), radius 4.

| Seat | Drawing |
|---|---|
| Started | solid `--fg` |
| Given, not started | `inset 0 0 0 1.5px var(--fg)`, no fill |
| Undelivered | the given outline plus `0 0 0 2px var(--bg), 0 0 0 4px #ef4444` |
| Left, or withdrawn before starting | `inset 0 0 0 1px var(--rule)` |
| Next (first left seat, only for someone who can give now) | left, plus `0 0 0 2px var(--bg), 0 0 0 4px #6f68ee` |

The grid is `role="img"` labelled with the allowance sentence on screen. A viewer's shelf draws the undelivered
plan as given and has no next seat.

**Legend**, no box, 12px under the shelf: "One square is one plan." 13/18 fg2, then three pressable counts
(`button[data-shelf-filter]`, `aria-pressed`, each 44 tall): a 13px seat drawn in its grammar, a mono 11/16 label
and a 15/20 600 figure: `STARTED 16`, `NOT STARTED 7`, `LEFT` (values `started`, `waiting`, `left`). Pressed:
solid fg, `--bg` label, radius 8. One press
filters the register and fades non-matching seats (9.4). The live region says what shows.

**Year ruler** (Home under the legend; Account). From the day the allowance year started to the day it renews, the
shelf's width. A 1px `--rule2` baseline; Mondays 1 x 5 `--rule2`; month starts 1 x 9 fg3; a 2px fg bar on the
baseline from the start to today ("so far"); today a 2 x 15 fg line labelled above in mono 11/16
`TODAY · 14 APR`; the end a 1 x 15 fg mark labelled `RENEWS 1 MAR 2028`; the start labelled `1 MAR 2027` below
left. It is the only place on Home that says the renewal day.

**The line** (register room, `allowance="line"`): the allowance sentence, then 80 ticks at pitch 6 (480 wide), 1px
wide: started 1 x 12 fg, given 1 x 12 `--rule2`, undelivered 2 x 12 `#ef4444`, left 1 x 6 `--rule`, next 2 x 12
`#6f68ee`. The same order as the shelf. Under it a still key, 10px below, in the legend's type: a tick swatch drawn
in its grammar, then `STARTED 16`, `NOT STARTED 7`, `LEFT`, so nobody has to guess what a tall or short tick is.

### 5.5 Plans left

The display numeral in fg with its square full stop, `[data-allowance-figure]` sharing its left edge with the shelf;
12px under it the unit in mono 15/20 caps fg (`PLANS LEFT OF 80 THIS YEAR`); then one 17/24 sentence: fg "23 of 80
given this year. 57 left." then fg2 "More plans are available at a reduced rate." as a text action to Account. No
price, ever. Nothing given yet: "80." and "80 plans, ready to give." Each digit is its own `[data-digit]` span so a
change rolls only the digits that change (9.4).

### 5.6 A register line and its time element

`li.row[data-row]` holding `a.line[data-plan-row]` (opens the plan) and, as its sibling, the next step. Regular 60
tall from 1240; compact 44. Below 1240 two stacked rows, at least 64 (76 with a ruler). Hover `--wash`; open line
`--wash` with a 2px fg bar inset on its left edge.

Columns at 1240 and up, by group (the group head carries its own column heads, mono 11/16 fg3, over a `--rule2`):

| Group | 1 · Couple (4 cols) | 2 · Where it stands (3) | 3 · Time (3) | 4 (2) |
|---|---|---|---|---|
| Waiting to start | names 17/24 600; wedding 15/20 fg2 ("Wedding 16 Oct 2027", "No wedding date yet") | standing 15/20 fg (8px red dot first when undelivered); how 15/20 fg2 ("By email, 12 Apr") | **WAITING**: days waiting | **NEXT STEP**: one text action |
| Started | same | "Started 9 Apr" fg; how fg2 | **TIME LEFT**: figure over the term ruler | **RUNS UNTIL AT LEAST**: the date 15/20 fg |
| Withdrawn | same | "Withdrawn 26 Mar" | "Back on the shelf" 15/20 fg2 | nothing |

**The time element.**
- *Waiting:* the row figure is days since the plan was given: `43` 20/24 600 then `days waiting` 15/20 fg2; "Given
  today" in 15/20 fg2 on the day itself; `1 day waiting` for one. No ruler: a plan that is not running draws no
  time. The group head says it once, 15/20 fg2 at the right: "Each plan runs 18 months from the day its couple
  starts. Nothing counts down until then."
- *Started:* the figure `17` then `months left`, and under it the term ruler: 18 ticks, one per month of the 548-day
  term, pitch 6, 1px wide, 103 long, in one aligned column so remaining time scans down without reading. Months gone
  1 x 8 `--rule2`; months left 1 x 12 fg; the current month 2 x 12 fg. On the phone the ruler sits under the names at
  pitch 8.
- *Withdrawn:* words only.

**Next step** (waiting only): exactly one of "Fix the address", "Send again", "Copy link", or a quiet state "Send
again at 10:58" in 15/20 fg2 with no underline while the hour's cooldown runs. On the phone a line has no next step;
it is reached by opening the line (deliberate, from the master).

Order inside Waiting: undelivered first, then the soonest wedding, then no date. Started on Home: the latest three.

### 5.7 The season ahead (Plans)

Above the register: a ruler from today to renewal across all twelve columns. A 1px `--rule2` baseline; days 1 x 5
`--rule2` (desk only); Mondays 1 x 9 fg3; months 1 x 15 fg with a mono 11/16 label 6px under; today a 2 x 15 fg line
labelled `TODAY`; renewal an end mark labelled `RENEWS 1 MAR 2028`. Each dated wedding is a 10px mark above the line
in shelf grammar (solid started, 1.5px ring given, red outer ring undelivered); marks within a week stack upward by
13. Weddings after renewal gather as `+5 LATER`; plans with no date are counted in the caption, never drawn.

**Scrub.** A four-week window drawn at rest as a 4px radius-2 `--tile-3` band above the line with a 26px seat-shaped
knob (`inset 0 0 0 1.5px var(--fg)`, `--bg` fill), driven by a native `input[type=range]#season` with a 44 hit. At
rest the window sits at today and the register is unfiltered; the caption (mono 11/16, right) says
`SHOWING ALL 24 · 16 WEDDINGS BEFORE RENEWAL · 2 WITH NO DATE`. Moving it snaps to weeks, arrows step a week, the
register filters live and the caption names the window (`3 MAY TO 30 MAY · 3 WEDDINGS`) with a "Show all" text
action. Escape clears. Not drawn for a viewer. On the phone it scrolls sideways in its own row, today at the left.

### 5.8 Needs you

A checkpoint: a 2px fg rule, the kicker `NEEDS YOU · 1`, then one line per item, at most three, ordered like the
register:

- the names 17/24 600 and, right-aligned on the same line, the one fix as a text action ("Fix the address");
- under them one 15/20 fg2 sentence of what happened ("The address did not accept the email. Given 12 Apr.");
- an 8px red dot before the names only if something failed.

What counts: an undelivered plan; for an owner, a payment due (an amber-dot line first, 6.1 `due`). Plans waiting
to start do not count: they are chased from the register. Nothing to fix: one fg sentence, "Nothing needs you
today." No illustration, no green.

### 5.9 The open plan

`[data-panel="plan"]`, heading `#panel-h`. Beside the register from 1024 (440 wide, its own scroll, a 1px `--rule`
on its left edge, same ink); over the page at 768 to 1023 (a scrim of `#0f0f10` at .72 fading in, the panel
sliding from the right, `inert` behind, Tab kept inside); the whole page on a phone with an "All plans" back link.

Head: kicker `SENT, NOT STARTED` (the standing; no plan number, because a plan's id is not its seat) and a Close
action (text plus the close icon, 44 hit). The names as Lead
28/36 600. One standing sentence 17/24 fg2 ("Sent by email today, 09:58. They have not started yet."). Then the small
card (200 x 282) beside a fact column: `WEDDING`, `GIVEN`, `TO` (the address, only here and in the give form,
breaking only at `@`), `BY`; labels mono 11/16 fg3, values 15/20 fg. "Add their wedding date" as a text action
when none (`add-date`, an inline `form[data-form="date"]`), with the sentence "It sits beside their names. It does
not change how long their plan runs."

Sections, each under a `--rule2` top with a mono kicker, ordered by standing:

| Standing | Order |
|---|---|
| Undelivered | FIX THE ADDRESS (red dot, the failure sentence, `form[data-form="address"]` with "Send to this address", solid fg) · HAND IT OVER · HOW LONG IT RUNS · SO FAR · TAKE IT BACK |
| Sent or ready, not started | HAND IT OVER · HOW LONG IT RUNS · SO FAR · TAKE IT BACK |
| Started | TIME LEFT · SHARED WITH YOU · SO FAR · a sentence: "A plan that has started stays with its couple, so it cannot be taken back." |
| Withdrawn | SO FAR only |

- **Hand it over:** the link in mono 13/18 fg2, the code in mono 17/24 fg, "Copy link" and "Copy code" side by side
  (quiet buttons, 44), "Print the card" text action. Then "Send again" (quiet), or while cooling, a disabled quiet
  button "Send again in 18 min" with 13/18 fg2: "An email can go again an hour after the last one, so nobody is sent
  two by accident."
- **How long it runs** (not started): a 1.5px dashed `--rule2` line the panel's width, then 17/24 fg: "18 months
  from the day they start, not from today. Nothing counts down until then."
- **Time left** (started): the panel ruler (pitch 16, months left 1 x 24 fg, gone 1 x 16 `--rule2`, current 2 x 24,
  mono month labels every third month); the object figure `17` 38/40 with `months left` 17/24 fg2; then 17/24, in
  this form (a plan started 9 April 2027): "It runs 548 days from the day they started, 9 April 2027, so until at
  least 8 October 2028." No code and no link on a started plan.
- **Shared with you** (started): only what the couple chose to share. When they shared their timeline, 15/20:
  "**Their timeline.** Mara & Finn chose to share it with Glenmara House on 20 March." and a quiet "Open their
  timeline" button. Otherwise: "Nothing. Sharing is their choice, and they have not shared their timeline."
- **So far:** deck dots down a 1px `--rule2` spine: done is a 14px fg dot with a 9px check in `--bg`; to come is a
  1.5px `--rule2` ring; a failure is the red dot. Each step 15/20 ("Made today, 09:58 by Dara Flynn", "Sent by email
  to emma@example.com, today, 09:58", "Started 9 Apr", never an hour for a start). The action sits at the step it
  answers: "Send again" under the send, "Fix the address" under the failure.
- **Take it back:** "Withdraw this plan" text action (fg, not red); `confirm` inline with heading `#confirm-h`:
  "Withdraw the plan for Emma & Oisín? Their link and code stop working, and the plan goes back on your shelf. This
  cannot be undone." "Withdraw" (solid fg) and "Keep it" (text). Escape steps back: confirmation, then edit, then
  close.

### 5.10 The give form and the delivery choice

`form[data-form="give"]`, the counter's full form. Left zone (6 columns):

- Kicker `GIVE A PLAN · PLAN 24 OF 80`. Headline 64/64 "Who is it for?", which becomes "A plan for Orla & Conor."
  as names are typed (instant, no motion; the heading is not live).
- `#names` "Their names" (label 15/20 600), `#wedding` "Wedding date" with "if you know it" 15/20 fg2, and its echo
  13/18 fg2: "Saturday 10 June 2028. It sits beside their names and does not change how long their plan runs."
- **How it reaches them**: a two-option switch, 44 tall (radio inputs `name="how"`, values `email` and `hand`), a
  1px `--rule2` ring, radius 8. The chosen option sits under a solid fg thumb with a `--bg` label; the other is fg2.
  Under it one 13/18 fg2 consequence that follows the choice: email "Signal Studio sends it for Glenmara House.
  You can send it again later."; hand "You get a link and a code to copy, text or print."
- `#email` "Their email address" inside `[data-email-field]`, only for email.
- The give action "Send their plan" (or "Make their plan" for hand), 56 tall, indigo, with 15/20 fg2 beside it:
  "This is plan 24 of 80. 56 will be left." Then "Cancel" and "Give several at once" as text actions.

Right zone (6 columns): kicker `WHAT THEY RECEIVE`, underline tabs "The card" and "The email"
(`[data-preview-tab]`, 44, a 2px fg bar under the current gliding 220 travel; arrow keys step). The stack centred
in the zone: the front sheet at rest, the back sheet at `translateY(-16px) scale(.96)` under a `--bg` .5 layer,
showing exactly its first line above the front sheet and nothing else (the rest is covered, and the back sheet is
`aria-hidden` while behind). Caption 13/18 fg2 centred under: "The card is the plan. The email carries it to them."
In hand mode there is no email tab and the caption reads "Hand them the link or the code. The card prints too."

**Give several at once** (`form[data-form="several"]`): `#several`, one couple a line, up to 25, by hand only;
`#several-sum` 15/20 fg2 "6 couples. This uses 6 of your 57 plans left."; the preview shows the first card with
up to two sheets behind it offset -8px each and a mono `1 OF 6` under it.

**Email not set up** (`noemail`): the email option is disabled with 13/18 fg2 under the switch: "Email is not set up
for Glenmara House yet, so this plan is handed over as a link and a code." Hand is chosen.

### 5.11 Insights visuals

Bands, one idea each, each under a `--rule2` top rule with a mono kicker, an object figure or a 28/36 line, its
drawing, and a 13/18 fg2 caption. Two bands per row from 1280, one below. Withheld values are said in words over a
1px dashed `--rule2` seat of the shape they would have had, so a gap reads as withheld, never as zero.

1. **The opener (a slide).** Kicker `INSIGHTS · ALL YOUR COUPLES TOGETHER`. Headline 64/64 across eight columns: "Your
   couples planned on 6 of the last 7 days." Body 20/30 fg2: "A day counts when three or more couples used their
   plans. A smaller number is never shown, so nobody can be picked out." Then seven day tiles across all twelve
   columns (each one seventh of the width less 16 gaps, square, radius 8): a planning day is solid fg with the
   weekday 28/36 600 in `--bg` at its foot and the date mono 11/16 at its head (`6 APR`); a fewer-than-three day is a
   1px `--rule2` ring with the weekday in fg3 and mono `FEWER THAN 3`. No number inside a tile reads as a count.
   Under the tiles, the legend (a 13px solid seat `3 OR MORE COUPLES`, a 13px ring `FEWER THAN 3`) and the as-of
   `COUNTED TO MON 12 APR` in mono 11/16, then 13/18 fg2: "The last two days are still being counted."
2. **Couples planning each week.** Four whole weeks as stacks, one 12px square per couple, three wide, the count as
   an object figure 38/40 above each; the running week a dashed seat with "Fewer than 3 so far". Caption: "One square
   is one couple who used their plan at least once that week, Monday to Sunday."
3. **Started against waiting.** 23 squares in two rows (started solid, waiting 1.5px outline), the object
   figure "16 of 23" and 17/24 fg2 "have started. 70 in 100." A rate shows only when its base is 5 or more and both
   sides are 3 or more.
4. **Plans given.** The venue's own gifts: a stack per week, one square per plan, running total as the figure over
   the last. These are the venue's own records (every gift is in the register with its day), so exact counts show.
5. **How plans reached them.** By email 19, by hand 4: two rows of squares. The started share by route is
   **withheld whenever either side is withheld**, because the other side and the total would give it away:
   "Started by route is not shown while one side is too small to show."
6. **From given to started.** Columns for the same day, the next, two days, three or more, one square per couple;
   a column under 3 is a dashed seat. Object figure "2 days", label `TYPICAL WAIT`.
7. **Time left on started plans.** Stacks on an 18-month ruler. Caption: "Every started plan has at least 16 months
   left. Each runs 18 months from the day its couple started."

Never drawn: one couple, a time of day, a ranking, who added a date, how many added a date.

### 5.12 Buttons

| Kind | Look | Use |
|---|---|---|
| Give | `#4f46e5` fill, white 15/20 600 (17/24 at 56), radius 8, 44 tall (56 on the counter and Give), padding 0 20 | the one give action per view |
| Solid | white fill, ink label, radius 8, 44 | "Send to this address", "Send invitation", "Withdraw", "Remove" |
| Quiet | no fill, `0 0 0 1px var(--rule2)` ring, fg label, radius 8, 44 | Copy link, Copy code, Send again |
| Text action | 15/20 600 fg, underline 1px at offset 4 in `--rule2` | next steps, Cancel, Show all, Give several at once |
| Filter | 15/20 600 fg2 with a chip count 12/16 600; pressed solid fg with `--bg` label, radius 8, 44 | Plans filters, shelf legend |
| Disabled | quiet ring at `--rule`, label fg3, with a reason in words beside it | cooling resend, closed giving |

Hover: Give takes a 1px `#6366f1` ring by opacity; Solid takes an ink .06 layer by opacity; Quiet and Filter take
`--wash`; a text action's underline goes `--rule2` to fg. Press: scale .98 over 80 (.99 for full-width and 56px
buttons). Every control's hit is at least 44 on every size, grown with an absolutely placed `::after` where the
drawn box is smaller. No icons inside buttons.

### 5.13 Fields

48 tall (56 for the counter field), `--fill` well, `0 0 0 1px var(--rule2)` ring, radius 8, text 17/24 fg (20/30 on
the counter), placeholder fg3 ("Their names, like Orla & Conor"). Label 15/20 600 above, hint inline 15/20 fg2.
Hover: ring alpha .36 to .60. Invalid: `aria-invalid="true"`, a 2px `#ef4444` ring, and under it `#<field>-error`
13/18 fg with an 8px red dot, linked by `aria-describedby`; focus moves to the first bad field; the live region says
the sentences; nothing is made. Select (`data-role-for`) and radios share the ring and the 44 height.

### 5.14 Notices

One grammar: the 2px fg checkpoint rule, an optional 8px status dot, one sentence 15/20 or 17/24, one text action.
No fill, no banner, no toast, nothing overhanging its column.

| Notice | Dot | Words |
|---|---|---|
| Undelivered | red | "The address did not accept the email." + "Fix the address" |
| Payment due (owner) | amber | "A payment is due. You can keep giving plans, and nothing changes for your couples." + "See Account" |
| Payment due (coordinator) | amber | "An owner has an account matter to look at. Giving carries on." |
| Giving unavailable | none | "Plans cannot be made right now. Everything you have already given still works. Try again in a little while." |
| Cancelled | none | "Glenmara House is no longer giving plans through Signal Studio, so new plans cannot be made. Couples who have started keep their plans." + "See Account" (owner) |
| Confirmation | green check, gone by 1400 | "Invitation sent to siobhan@glenmara.example." |

### 5.15 Focus ring

2px solid fg outline, offset 3, no transition, never indigo; inset -2 inside register lines and the rail. Fields
take the same ring outside their own. On the card and email (paper) the ring is ink. Focus is never removed and
never left on `<body>`.

### 5.16 Icons

Inline SVG, 16px box, 1.5px fg stroke, round caps, `aria-hidden`: close, back chevron, rail collapse, the 12px
confirmation check (`#10b981`, stroke drawn by dash offset), and the 9px history check (`--bg` on a fg dot). Nothing
else: no icons in navigation, buttons, choices or Insights. Labels carry meaning.

### 5.17 Find and filters

`#find` "Find a couple" (field, 44, 280 wide), filters `button[data-filter]` All 24, Waiting 7, Started 16,
Withdrawn 1 as filter buttons. Both keep focus and repaint only `[data-sheet]`. Nothing matches: `[data-empty]`
15/20 fg "No couple matches "Orla". Names are found as you entered them." with "Clear the search".

---

## 6. The sixteen states

The full build keeps `master.html`'s structure: one file over `foundation.css`, `fixture.js` and `lib.js`; the
sixteen states in `SCEN`; `window.__elevate` with `states`, `controls`, `presets`, `presetCopy`, `setState`,
`mount`; the root (`.deck` or `html`) carrying `data-state`, `data-role`, `data-front`, `data-allowance`,
`data-density`; every hook and `data-action` in `notes-master.md` with the same name and meaning; validation,
place-keeping, roles (`VC.can`), privacy and numbers (`VC.counts`, `VC.term`) exactly as there. New hooks:
`[data-shelf-filter]`, `#season`, `[data-year-ruler]`, `[data-needs]`, `[data-digit]`, `[data-written]`,
`[data-fly-layer]`. New lab parameters: `?opening=1` (play the first-of-day opening), `?motion=off`.

| State | Who | What the screen is |
|---|---|---|
| `home` | Dara | Home, the counter room (below) |
| `give` | Dara | the give form with the fixture's draft (Orla & Conor, email chosen) |
| `noemail` | Dara | the give form with email not set up; hand over chosen |
| `given` | Dara | the moment after a plan is made by hand |
| `plans` | Dara | the whole register |
| `plan` | Dara | Plans with the waiting plan `F.openPlanId` open |
| `started` | Dara | Plans with the started plan `F.startedPlanId` open |
| `insights` | Dara | the insights bands |
| `team` | Róisín | people, roles, the open invitation, the invite form |
| `account` | Róisín | standing, the allowance year, more plans, who manages |
| `first` | Róisín | Home with nothing given |
| `loading` | Dara | Home's still tracing |
| `due` | Róisín | Home with a payment due |
| `cancelled` | Róisín | Home after cancelling |
| `unavailable` | Dara | Home with giving switched off |
| `viewer` | Pauline | Totals: one place, no couple |

**`home`.** At 1280 and up, a two-zone stage, then the register full width.
- *Left zone (6 columns), the counter:* kicker `GOOD MORNING, DARA · GLENMARA HOUSE`; headline 64 "Who is it for?";
  `form[data-form="ask"]` with `#names` (56, counter field) and "Give a plan" (56, indigo) on one line; body 17/24
  fg2 "They get a private wedding plan, with the compliments of Glenmara House." with "Give several at once"; 32px
  under, the counter card (296 x 418) writing itself as names are typed; its caption under it.
- *Right zone (6 columns), the year:* kicker `YOUR PLANS THIS YEAR`; the numeral; unit; sentence; the shelf; the
  legend; the year ruler; then Needs you (5.8), whose first line sits in the first screen at 1440 x 900.
- *Below, full width:* the register's Waiting group (all seven), its Started group (latest three) and "All 24
  plans"; then a "This week" foot strip: seven 26px day squares (planning day solid fg, fewer than three a `--rule`
  seat) over mono day initials, and 17/24 fg2 "Your couples were planning on 6 of the last 7 days." with "See
  insights"; then the footer.
- 1024 to 1279 and 768 to 1023: two bands. The counter band (field column left, card right) and the year band
  (numeral, unit and sentence left; shelf right), then the year ruler full width, Needs you, the register.

**`give`.** 5.10 at desk. The Home field's names carry over; focus lands in the next empty field.

**`noemail`.** 5.10 with email disabled and its sentence.

**`given`, the moment after a plan is made.** The layout is Give's, so the card never moves.
- *Right zone:* the card exactly where it sat on Give, now the receipt (tabs and caption gone); under it the kicker
  `WRITTEN IN YOUR PLANS` and the new register line, `data-new="true"`.
- *Left zone:* kicker `GIVEN · BY HAND` or `GIVEN · BY EMAIL`; headline 64 ("Ready for Niamh & Ruairí." by hand; "Sent to Orla &
  Conor." by email); body 20/30 fg2 (hand: "Hand them the link or the code. They start their plan with either,
  whenever they are ready."; email: "Signal Studio emailed it to them for Glenmara House. If it does not arrive, you
  can send it again from their line."). By hand, the kit: link in mono 13/18 with "Copy link", the code in mono
  28/36 with "Copy code", "Print the card". Then the allowance, compact: the given numeral 128 and its unit on one
  line, the shelf (tile 22, gap 5) with the next seat ringed. Then "Give another" (indigo), "Open their plan" and
  "Done" (text actions).
- No address appears on this screen. Focus lands on the headline.
- Reached by sending, it plays the gift (9.3); reached directly (`?state=given`), it is the settled frame.

**`plans`.** Kicker `PLANS · 23 GIVEN THIS YEAR`; headline 38 "16 of 23 couples have started." with "Give a plan"
right-aligned; find and filters; the season ahead; the register in three groups (Waiting 7, Started 16, Withdrawn 1)
full width; the foot total under the double rule ("24 plans in your register since 1 March 2027: 23 given, 1 withdrawn and
back on the shelf."; with nothing withdrawn, "23 plans given since 1 March 2027."); footer.

**`plan` and `started`.** Plans with the panel open (5.9). The register keeps 8 columns beside it at 1440, with the
time column narrowed to the figure only; the open line carries the inset bar. `plan` is the waiting plan in its
cooldown; `started` shows TIME LEFT first, no code, no withdraw.

**`insights`.** 5.11 in order. At 1440 x 900 the opener fills the first screen with the next band's kicker in view.

**`team`.** Kicker `TEAM · 4 PEOPLE · 1 INVITED`; headline 38 "Owners share the keys."; one 17/24 fg2 sentence on
what each role can do. People as 68px lines: initials, name 17/24 600 (with "you" in fg3), what their role does
15/20 fg2, role as `select[data-role-for]` for an owner (mono caps text for anyone else), joined date mono 11/16. The
invitation `[data-invitation]`: a dashed initials ring, the address, the role, mono `NOT JOINED YET · SENT 12 APR`,
"Cancel invitation" (acts at once, confirmation notice). Remove a person asks once inline. With one owner left,
that owner's role cannot change and a sentence says why. Owner's invite form `form[data-form="invite"]`:
`#invite-email`, three role options (`name="role"`) each with its one-line consequence, `[data-owner-note]` when
owner is chosen ("An owner can invite people, change roles and manage the account. A venue always keeps at least one
owner."), "Send invitation" solid fg, never indigo.

**`account`.** Kicker `ACCOUNT · GLENMARA HOUSE`; headline 38 "Active since 1 March 2027."; fact lines, each a
`--rule` line with a mono label left and words right: STANDING ("Plans can be given, and every plan already given
works."), THIS YEAR'S PLANS (the allowance sentence, the year ruler, "A plan withdrawn before it starts goes back on
the shelf."), MORE PLANS ("More plans are available at a reduced rate. There is no checkout here." and, for an
owner, "Ask about more plans", `ask-more`, answering in place with a confirmation; for a coordinator "An owner can
ask, and Signal Studio will arrange it with them."), WHO MANAGES IT (the owners).

**`first`.** Róisín's Home with nothing given. Numeral "80."; the shelf as 80 left seats with the first ringed in
indigo; sentence "80 plans, ready to give." with no "more plans" line; the year ruler; headline "Who gets the first
one?"; the empty card with the lone ampersand and the caption "The next one is plan 1 of 80."; Needs you: "Nothing
needs you today." In place of the register, a deck-style row of three numbered steps (mono `01` `02` `03`, a 20/30
600 line and a 15/20 fg2 sentence each): "Give a plan" / "Type their names. They get a private wedding plan with
your compliments."; "They start when they are ready" / "By the email, or with the link or code you hand them.";
"It runs 18 months from their start" / "Each started plan shows here with how long it has left, at least." Then one
line: "When you give a plan, its couple appears here." The opening plays (the 80 seats land, the first ring
closes). Insights in this state says "Nothing to count yet" with every band withheld in words.

**`loading`.** A still tracing of Home's settled layout, geometry exact so nothing shifts: the field and button as
`--fill` blocks at their sizes, the card as a white sheet with no type, a `--fill` block the numeral's exact box,
80 seats as `--rule` rings, three 60px register lines in `--wash`. `#main[aria-busy="true"]`; "Loading your plans"
said once; after 400ms mono 11/16 fg3 `GETTING YOUR PLANS` under the headline's place. No shimmer, no spinner, no
loop. Content arrives by the arrival rule (or the opening, if first of the day).

**`due`.** Róisín's Home. Needs you's first line is the payment notice (amber dot, 5.14) before the undelivered
plan; the amber dot sits beside Account in the rail; Account's STANDING line says the same. Giving continues: the
give action, the card and the next seat are unchanged. No amount anywhere.

**`cancelled`.** Róisín's Home. The stage turns from a question to a record: kicker `GLENMARA HOUSE`, headline 64
"Giving has ended.", the cancelled notice (5.14). No field, no give action, no card, no numeral, no shelf, no next
seat (Account still shows the year's allowance). The register stays readable with no next steps. The wording
promises nothing about plans not yet started.

**`unavailable`.** Dara's Home. The field and Give a plan are disabled (`aria-disabled`, fg3, `--rule` ring) with
the unavailable notice under them; the next seat's ring is removed; the numeral, shelf, card and register read as
normal.

**`viewer`.** Pauline. The rail has one place, `01 Totals`. Kicker `TOTALS · GLENMARA HOUSE`; left zone headline 64
"16 of 23 couples have started." with one sentence; right zone the numeral, unit, sentence, shelf (undelivered drawn
as given, no next seat, legend counts not pressable) and year ruler. Under the left zone's sentence, after a rule, THIS WEEK: the 28 line
"Your couples planned on 6 of the last 7 days.", the seven day tiles at a smaller size, the legend and the threshold
sentence, so the left zone is not empty beside the shelf. Then the Insights bands from the weeks band on. No register, no Needs
you, no card, no give action, no season ruler. `#app` holds no couple's name, address or code in text or
attributes.

---

## 7. The two rooms

Presets of the three named decisions, read from the root attributes. Both rooms keep the same palette, type and
motion and must hold the same floor; the panel grades Counter.

| Room | `front` | `allowance` | `density` | Home leads with |
|---|---|---|---|---|
| **Counter** (default) | `counter` | `shelf` | `regular` | the two-zone stage of 6 `home` |
| **Register** | `register` | `line` | `compact` | the sheet, with the counter as its head line |

**Register front.** A head band on the same ink: left 5 columns the kicker, a 38 headline "Every plan you have
given.", the ask form (48 field and 44 Give a plan) and its sentence; centre 3 columns the small card writing itself;
right 4 columns the numeral at 96/96 with its unit and the allowance line (5.4). Then Needs you as a one-line
checkpoint strip, then the register full width, then the footer. No 288 numeral, no year ruler on Home.
`allowance="line"` swaps the shelf for the line anywhere it appears (Home, given, viewer, Account) by CSS alone.
`density="compact"` sets lines to 44 from 1240 and does nothing below.

---

## 8. Phone and tablet

| Width | Shell | Home | Plans and the plan | Give | Insights |
|---|---|---|---|---|---|
| Under 768 | top bar and places row | single column (below) | lines are two rows of 64 or more; the plan is a page | single column; the preview follows the send button | bands stacked; day tiles in one row of seven, each square, with the three-letter weekday 15/20 and no date |
| 768 to 1023 | top bar and places row | the two bands | panel over the page with scrim | form above, preview below centred | one band per row |
| 1024 to 1279 | rail | the two bands | panel beside an 8-column register | two zones | one band per row |

**Home under 768:** kicker 11/16; headline 38 "Who is it for?"; the field and Give a plan on one line (field fills,
button 44 tall at 16/24); the sentence and "Give several at once"; then the small card (200 x 282) beside the 96
numeral, with the unit and the caption "The next one is plan 24" stacked under the numeral; then the allowance
sentence; the shelf 10 x 8; the legend; the year ruler (labels at the two ends only); Needs you; the register;
"This week"; footer.

**The plan under 768:** "All plans" back link and the standing kicker; names 38/40; the standing sentence; the
action for its standing as a full-width button (Fix the address, Send again, or Copy link); HAND IT OVER (link and
code, each with a full-width quiet copy button); then the small card beside its facts; then HOW LONG IT RUNS or TIME
LEFT (ruler pitch 8), SO FAR, TAKE IT BACK. The address breaks only at `@`, on its own line.

Every control is 44 tall or grown to 44. No sideways scroll at 390, 768, 1280 or 1440 in any state.

---

## 9. Motion

### 9.1 Tokens and rules

```css
--ease:   cubic-bezier(0.23, 1, 0.32, 1);    /* arrives, answers, changes state */
--travel: cubic-bezier(0.77, 0, 0.175, 1);   /* travels and stays: bars, panel, flight, stack, thumb */
--t-press: 80ms;  --t-hover: 140ms;  --t-select: 220ms;  --t-land: 360ms;
--t-panel: 400ms; --t-ping: 500ms;   --t-move: 560ms;    --t-total: 1400ms;
```

- The settled frame is designed first and says everything. Motion lives under `html.anim`, added only when reduced
  motion is off. A live `matchMedia` listener settles everything and removes the class when the preference turns on.
- Opacity and transform only. Never transition `color`, `background-color`, shadow colour, `fill` or `stroke`
  between two hexes: change one hex's alpha, or cross-fade two layers.
- Every transition and keyframe takes a token and one of the two curves. Staggers in 16, 40 and 80ms steps.
- `still()`: any key except Tab, any press or wheel adds `.is-still` for one frame, which drops transitions and
  lands every element. Navigation keeps its own timers, so a view change is never stranded half way. Nothing loops.
  Nothing waits: every control is live from the first frame.
- A radius never interpolates: size changes by transform, so corners stay on the ladder.
- The flight uses one overlay `[data-fly-layer]`, `position: absolute; inset: 0; pointer-events: none` inside the
  shell root, with coordinates taken relative to the shell. No `position: fixed`.

### 9.2 First Home of the day

Once per day (keyed by date in `localStorage`; `?opening=1` forces it). Later arrivals are a 140 fade.

| t (ms) | What moves |
|---|---|
| 0 | kicker fades and rises 12px over 360 |
| 80 | headline and numeral, same |
| 120 | the unit |
| 140 | all 80 seats appear together over 140; started fills land 220 each (opacity, scale .6 to 1) from 140 + 16ms per seat |
| 160 | the ask form, the sentence and the allowance sentence |
| 200 | the card rises 24px over 560, its opacity over 140; its caption travels with it |
| 240 | the legend |
| 360 + 16 per seat | given outlines fade in over 220, the red ring with them |
| 320 | Needs you |
| 420 | the year ruler's "so far" bar draws (scaleX from the start) over 560 |
| 400 + 40 per line | the register's first six lines rise in over 360 |
| 640 | the next seat's indigo ring closes from scale 1.4 over 360 |
| 820 | one ripple leaves it, scale 1 to 3.2, fading over 560 |
| 1380 | still. The class clears at 1420 |

### 9.3 The gift (desk, 1024 and up)

| t (ms) | What happens |
|---|---|
| 0 | "Send their plan" presses, .99 over 80 |
| 80 | the form's fields fade over 140; the left zone holds its height; the card does not move |
| 140 | the given words cross-fade in over 220; the tabs and caption under the card fade out over 140; the compact allowance fades in over 220 with the numeral still at 57 and seat 24 ringed |
| 160 | a copy of the card lifts from the card's own place to 1.04 and up 8px over 140 (`--ease`) |
| 300 | the copy flies 560 to seat 24 on two wrappers: x and scale on `--travel`; y rising to an apex (30% of the distance, 120 to 640px, and never past 16px inside the top of the shell) at 34% on `--ease`, then falling on `--travel`. Its face (type and paper) holds to 62% of the flight, then fades out by 88%; under it an outline layer drawn as `inset 0 0 0 (1.5 / final scale)px` fg stays, so it lands as the seat's given outline |
| 860 | the copy is removed; seat 24 takes its given outline (140); one ripple in `#6f68ee`, scale 1 to 3.2 over 500; seat 25's indigo ring closes from 1.4 over 360; the numeral's changed digit rolls (old out to -0.25em, new in from 0.25em, opacity with them, 220); the rail's Plans counter updates without motion |
| 980 | the new line is written under the receipt, in from -12px over 360 |
| 1340 | still. The receipt card stays; focus is on the headline; the live region says "Plan sent to Orla & Conor. 56 plans left this year." |

Under 1024: no flight. The given view arrives by the arrival rule, the card presses .98 to 1 over 220, the
headline swaps, the digit rolls, the line is written. Reduced motion: the settled frame, no copy ever exists.

### 9.4 Everything else

| Moment | Choreography |
|---|---|
| Any later arrival | one 140 fade, no rise, no stagger |
| View change | outgoing fades and rises 8px over 140; incoming at 80 by the arrival rule; the rail bar glides 220 `--travel`; focus to the heading at once. Under 560 in all |
| Panel, beside | in by 24px and opacity over 360; names at 40, card at 80, sections from 120 at +40; close 220 out by 16px; Escape a 140 fade; focus returns to the line |
| Panel, over the page | scrim fades over 220; panel slides in over 400 `--travel` |
| The numeral | arrives whole; on a change only the changed digits roll, 220 |
| Card writes itself | instant |
| Give headline rewrites itself | instant |
| Delivery switch | the fg thumb slides 220 `--travel`; a clipped copy of both labels in `--bg` rides inside the thumb, counter-translated, so each label's colour changes exactly at the thumb's edge; the email field lands 12px over 360 and leaves by a 140 fade |
| Card and email turn | the sheets exchange places over 560 `--travel`; arrow keys step |
| Shelf filter | non-matching seats fade to .24 over 220, delayed 16ms per column from the first; the register re-lists at once |
| Season scrub | no transition while dragging; on a click or arrow the band and knob ease 220; marks outside the window fade to .24 over 220; the register re-lists at once |
| Copy | the label becomes "Copied" at the button's kept width; a 12px `#10b981` check draws (dash offset 1 to 0) over 220; reverts at 1400 with a 140 fade; the live region says what was copied |
| Hover | rows take `--wash` over 140; chrome labels fg3 to fg; Give's `#6366f1` ring by opacity over 140; underline `--rule2` to fg |
| Press | scale .98 over 80; .99 for full-width and 56px buttons |
| Focus | instant, never animated |
| Withdraw confirm | appears in place, no motion |
| Loading | no motion; content arrives by the arrival rule |

### 9.5 Delight moments

| Moment | Verdict | Why | Reduced motion |
|---|---|---|---|
| The gift: the copy flies into the next seat, the seat pings, the ring moves on, the year counts down | **Animate, desk only** | The moment the console exists for. It shows where the plan went and what it took from the year, a few times a day, done by 1340 | Settled frame; the seat is filled and the number is 56 |
| The year assembles on the first Home of the day | **Animate, once a day** | The morning's opening image; it teaches the shelf without a word and is skippable by any input | Settled frame |
| The numeral rolls only its changed digit | **Animate, restrained** | Small, rare and informative; counting up from zero would show wrong numbers every morning | The number changes in place |
| The card writes itself as names are typed | **Restrained, instant** | Typing is high frequency; the change is the delight and motion would lag the key | Same |
| The give headline becomes "A plan for Orla & Conor." | **Restrained, instant** | The page names who it is for without moving | Same |
| Copy confirmation with the drawn check | **Animate, small** | Copying has no other visible result; the check leaves on its own | The word "Copied" and the check, no draw |
| The card and email turn | **Animate** | Both are what the couple receives; the turn keeps both in mind | The faces swap in place |
| Shelf counts filter by column | **Animate, quiet** | Shows which squares a count means without a second chart | Seats dim in place |
| Delivery switch thumb | **Animate** | The choice is physical and exact; no colour ever transitions | The thumb jumps |
| The panel arrives beside its line | **Animate, briefly** | The plan arrives where it was asked for | Appears in place |
| Season scrub | **Restrained** | A working tool; motion would lag the hand | Same |
| Withdraw confirm | **Restrained** | A consequential action should not perform | Same |
| Insights | **Restrained, static** | Counts across couples should read as fact, not show | Same |
| Nothing needs you | **Restrained** | One sentence, no illustration, no green | Same |

---

## 10. `elevate.config.json` for the full master

Replace `palette`, `families`, `weights` and `ladders` in the lab's `elevate.config.json` in the same commit that
takes the new look. `states`, `variants`, `defaultVariant`, `viewports`, `console` and `explore` stay. In
`report.captions.home` and `report.variants`, "a shelf of 80 cards" becomes "a shelf of 80 squares". Durations are
in seconds, as the audit reads them.

```json
{
  "palette": [
    { "name": "Ink", "hex": "#111111" },
    { "name": "Indigo", "hex": "#4f46e5" },
    { "name": "White", "hex": "#ffffff" },
    { "name": "Indigo on ink", "hex": "#6f68ee" },
    { "name": "Indigo hover on paper", "hex": "#4338ca" },
    { "name": "Indigo hover on ink", "hex": "#6366f1" },
    { "name": "Paper soft", "hex": "#fafafa" },
    { "name": "Paper deep", "hex": "#f4f4f5" },
    { "name": "Ink soft", "hex": "#3f3f46" },
    { "name": "Ink faint", "hex": "#71717a" },
    { "name": "Ink ghost", "hex": "#d4d4d8" },
    { "name": "Faint on ink", "hex": "#a1a1aa" },
    { "name": "Canvas", "hex": "#0f0f10" },
    { "name": "Raised", "hex": "#161618" },
    { "name": "Raised deep", "hex": "#1d1d20" },
    { "name": "Done", "hex": "#10b981" },
    { "name": "In flight", "hex": "#f59e0b" },
    { "name": "Blocked", "hex": "#ef4444" }
  ],
  "families": ["Geist", "Geist Mono"],
  "weights": [400, 600],
  "ladders": {
    "radii": [0, 2, 4, 6, 8, 10, 12, 16, 24, 999],
    "durations": [0, 0.08, 0.14, 0.22, 0.36, 0.4, 0.5, 0.56, 0.9, 1.2, 1.4],
    "easings": ["cubic-bezier(0.23, 1, 0.32, 1)", "cubic-bezier(0.77, 0, 0.175, 1)"],
    "typeRamp": [11, 12, 13, 15, 16, 17, 20, 28, 38, 64, 96, 128, 288]
  }
}
```

`lock.md`'s mechanical lock section is replaced by a pointer to this file and `LANGUAGE.md` in the same commit.

---

## 11. Why the others lost

**Ink and paper (runner-up).**
It tied on the mean but had the lowest seat of the three (utility 7.3): mono caps for wedding dates and a repeated
mono caption made the least legible register, and three equal heroes split its first screen.
Two seats read its paper register as a second product stacked under the stage; everything it does best (the motion
engine, the numbered rail, the insights opener, the give stage) moves onto Ink without the change of ground.

**Paper.**
Lowest on the mean (7.9) and on studio (7.5): it spent indigo as a series colour for every started plan, against the
one-meaning rule, so the accent stopped marking the gift.
Its open plan visibly broke the card across the ink head at desk and phone, and its give stack showed clipped words;
its best ideas (the arc, the named headline, the weekday tiles, complementary suppression) are grafted.

**Gallery and the first build** were references, not candidates: the founder rejected one for leaving the tokens
(328 off-token colour uses at desk) and the other as underwhelming (355, no scale, no object, no motion).

**If the founder overrules to Ink and paper:** keep sections 2, 3, 5.3 to 5.17, 6, 9 and 10; set Home's stage,
the given moment and the Insights opener on ink and every working sheet (the register below the stage, Plans, Give's
form, Team, Account, Insights bands) on `.g-paper`, with the 400 `--travel` veil between grounds; wedding dates stay
Geist sentence case and waiting lines keep days waiting.

---

## 12. The truths that bind

- **No price.** Not for the plans, not for more plans, not in Account, not in an email. "More plans are available at
  a reduced rate" is a sentence and a way to ask.
- **548 days from the start.** A plan runs 548 days from the day its couple starts, said as "18 months" and as "runs
  until at least" a date. It is never tied to the wedding date: `WEDDING_SETS_TERM` stays `false`, no screen says or
  implies a date changes the term, and "three months after the day" appears nowhere. Nothing counts down before a
  couple starts.
- **The privacy boundary.** A venue sees what it entered (names, the wedding date, the address it typed), each plan's
  state and the day its couple started (never the hour), and totals under the suppression rules. Never: anything
  inside a couple's plan (except a timeline the couple has chosen to share, and only once they have), the redeeming account's address, last-active times, per-couple activity or rankings.
  Addresses appear only in the give form and the plan's panel. A started plan shows no code and cannot be withdrawn.
  A viewer's page holds no couple at all. Days waiting is computed only from the day the venue gave the plan.
- **Small numbers withheld.** A count of couples under 3 and a rate out of fewer than 5 are replaced by words; a day
  counts as planning only when 3 or more couples used their plans; a split is withheld when its small side could be
  worked out from a total. Withheld is drawn as a dashed seat and said, never shown as zero.
- **No "added a date".** The console never says a couple added or changed a date, never counts couples who did (the
  fixture's `insights.addedDate` is not drawn), and never logs it as an event. The date the venue enters only sits
  beside the names.
- **Plain copy.** Plain English, sentence case, active voice, no exclamation marks, no em dashes. "Plan" for what a
  couple receives; "code" only where a couple types one. Mono never carries a sentence.
- **Two sentences are not decided:** the email's sender line ("Sent by Signal Studio for Glenmara House") is the
  recommendation of open question 5; the cancelled wording promises nothing about plans not yet started.
- **Invented data only**, from `fixture.js`. No deck words, figures, names or images in this repository. No remote
  requests: local Geist and Geist Mono, CSS and inline SVG.

---

## 13. Acceptance for the full build

1. Measured gate at 390 x 844, 768 x 1024, 1280 x 800 and 1440 x 900 across all sixteen states, both rooms: every
   total zero.
2. Behaviour gate (`interaction-check.mjs`) green, with the `.sr` exemption noted in `notes-master.md` item 2
   recorded as a gate correction, plus new assertions: the shelf filter, the season scrub (keyboard and Escape), the
   delivery switch, the stack's arrow keys, the first-screen table in 4.5, no text-bearing element under a
   transform scale at rest, no `position: fixed`, and the viewer's `#app` holding no couple name.
3. Frames for every state at four sizes, plus a recorded run of the gift and the first-of-day opening at 1440,
   watched before round one. No treatment in this round ever saw them run.
4. Then round one of the blind panel as the baseline, and the loop toward 9.5 from every seat.

---

## 14. For the founder

1. **The pick.** Ink as the base, or overrule to Ink and paper. The judges tied them on the mean; Ink had the higher
   lowest seat. This is your design lock.
2. **A dark console.** Ink makes the venue console dark throughout while the rest of the App is light, and the
   original brief listed a dark theme as out of scope. If the console should match the App's light sheets, Ink and
   paper is the answer (11).
3. **Days waiting** on plans not yet started, taken from the day the venue gave them. Show it, or show nothing until
   a couple starts?
4. **Needs you lists only what failed or what only you can do.** Couples to chase are found in the register. Agree?
5. **Still open from earlier:** who sends the couple's email; what happens to unstarted plans when a venue cancels;
   the price of more plans; ADR-009 section 5; the Phase A amendment in Studio PR 301; and the delegated readings
   (the year runs from joining, a withdrawn unstarted plan goes back on the shelf, "at least", three couples a day).
