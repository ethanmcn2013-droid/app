# W5 · The ends of the journey and the venue's flow

Baseline for every line number below: `gift/gift-h.html` at `89742348`. Other workstreams land before
parts of this one and will have moved lines, so find each anchor by its function name or selector and
treat the number as a hint. Source of truth for what is wrong: `gift/review-r1/REVIEW.md` and
`gift/review-r1/reviewers/*.json`. This spec does not restate them.

W5 is built in two parts, by one writer at a time. **W5a** is the venue's flow: it needs only W0 and
W1 and holds no design choice of the object's. **W5b** is the ends of the couple's journey, the
email and the paper: it needs W2, W3 and W4. The order is PLAN.md section 5: W5a is
step 7 and W5b is step 15 (section 11). Every section below says
which part carries what.

Words used here: "the builder" writes the code, "the reviewer" reads frames and runs the gate, "the
founder" decides what section 9 lists.

## 1. Outcome

The journey has a designed first frame and a designed last frame, and the venue's flow has a way
back from every mistake and a finish. A coordinator can copy one message that holds a sentence and the
link; the study shows how that link looks in a text thread, and its preview shows the same sealed
envelope the couple's page opens on. After the couple start, the square that sealed the envelope lands
as the mark of their plan on a labelled stand-in for the first screen inside it, and on the venue's
next visit a labelled stand-in for the register reads "Started" with the day. At the desk the envelope
is never un-sealed: the link and code appear beside it behind the press, inside the brief's 360, with
a line to read out on a call, a "Done" that marks the plan as handed over, and two quiet controls to
change the names or take the plan back. The give form notices a couple who already have a plan, reads
the dates people type, and tells the truth about the numbers on the second give. Print is one A4 sheet
that folds twice into its own envelope, with their card and the way in inside. The email, still
switched off, is drawn for a phone first and its image is the link.

## 2. Findings owned

| Review # | Reviewer id | One line | Part |
|---|---|---|---|
| 7 | C-07, CN-07 (MO-08 is W3's) | What Start lands on: the sign-up stand-in's object, and the last frame inside the plan. W3 owns the sheet's motion | W5b |
| 10 | V6, CN-06 | "Copy a message" (W5a), and the `message` scene with its link preview (W5b) | both |
| 11 | C-06 | The email's image is the link, drawn phone-first, with one beat a phone can see | W5b |
| 17 | V1 | "Change their names or date" and "Take it back" while the plan is not started | W5a |
| 18 | V3 | A line when the typed names match a couple in the register | W5a |
| 19 | V2 | The date field reads common forms, marks itself, and questions a past date | W5a |
| 21 | V4 | Handover has a "Done", a "Give another", and a register line that says what was marked | W5a |
| 22 | CN-05 | The envelope stays sealed on handover | W5a |
| 23 | V5 | The count carried through the sitting | W5a |
| 24 | V7 | A line to read out on a call; the address in the view turned to the couple | W5a |
| 25 | V8, CN-09 | Print: a fold that is its own envelope | W5b |
| minor | V11 | Returning from print keeps the link and code showing | W5a |
| minor | V12 | The history is mentioned once before the press and stated as a fact after it | W5a |
| minor | V13 | "The ringed square" becomes "the next square"; the legend names both rings; one count fewer | W5a (4.2) |
| minor | V14 | Long names never move the give button or split the couple in a headline | W5a (4.5) |
| minor | V15 | The disabled email choice. Carried as a flagged proposal, not built (section 9, pack 2 item 2.4) | none |
| minor | V16 | The register's count rolls with the other figures | W5a (4.2) |
| minor | C-12 | The phone's turn control. Built by W1 (its 4.4). W5 adds no turn control and changes no string; one row in section 7 guards it | none |
| minor | C-13 | The plain-text email's order | W5b |
| minor | CN-10 | The email part only: one start, not three. The page headline is W2's and the card's greeting is W4's | W5b |
| minor | CR-11, R17 | The email image: nothing under 11 px on a phone, one flap edge, no rings | W5b |
| minor | CR-12 | The sign-up stand-in's object | W5b |
| minor | R14 | The email button's focus ring is white on white | W5b |
| minor | R15 | Print: solid ink for small text, and a couple's page that prints | W5b |
| minor | MO-12 | The email's beat cannot be seen on a phone. W5b owns the beat and states it in full (4.13) | W5b |

**V13, V14 and V16 are W5a's alone.** W1 builds no part of them: it changes no caption, adds no legend
entry, adds no wrapper to a headline and leaves the register's count alone (PLAN.md section 8, J16).
W5a builds them to the names in 4.2 and 4.5 and owns their acceptance.

Ideas carried: **B** (one square all the way: sealed handover, the sign-up still, the `home` scene, the
"Started" state), **D** (the paper is the envelope), **F** (the boundary table in 4.12).
Decisions carried: **6** (the venue sees "Started" with the day on its next visit, never live),
**8** (the message, with a proposed sentence the founder must approve). Decision 5 binds the print:
no length line on paper. Decision 3 binds every moment: no ladder changes, and the brief's budget
table is kept as written (4.7), and no new moment plays by itself until the founder says yes (4.9,
4.10). Decision 7 is not built here.

## 3. Source map

All in `gift/gift-h.html`. "Today" means at `89742348`.

| Anchor | Today | Changes | Part |
|---|---|---|---|
| `YEAR`, `REG` (838 to 842) | Fixed counts; two register rows | Adds `REGISTER` (4.1), the clock, and the session state `S` | a |
| `SCENES`, `ALIAS`, `O` (846 to 861) | Nine scenes | Adds `register` (a), `message` and `home` (b), new parameters and aliases (section 6) | both |
| `parts` (950), `parseDay` (956), `longDay` (971) | One numeric form, one written form | `parseDay` rewritten (4.4); new `dupKey` | a |
| `sealHTML` (1181), `objHTML` (1200) | W4 will have rebuilt both | Called, never edited: `sealHTML("w")`, `objHTML({ sealKept })`, and two additions agreed with W4, `bare` and `.obj.is-mail` (section 6) | b |
| `copyBtn`, `copyText`, `doCopy` (1232 to 1268) | Copies the code or the link | Adds `data-copy="message"` and its live sentence | a |
| `shellHTML` (1271) | Rail count 23 or 24, fixed date strings | Takes the session's numbers and the clock of the state | a |
| `seatKinds`, `shelfHTML`, `figSwap`, `legendHTML`, `numeralHTML`, `yearHTML` (1291 to 1327) | `after` is a boolean; every figure is a literal | All take a before and an after count set. W1's compact forms (`.year.is-compact`, `.ph-year`) are fed by the same functions | a |
| `giveHead`, `dateEcho`, `giveFormHTML`, `giveHTML`, `liveCard` (1331 to 1381) | Literal "plan 24 of 80"; hint in one grey; no duplicate check | 4.3, 4.4, 4.5 | a |
| `wed`, `NM`, `regHTML`, `mintWords`, `mintEnv`, `mintHTML` (1385 to 1415) | Literal "24 plans", "By hand · Today", "square 24" | Session numbers; register vocabulary; the `.fix` row (4.6) | a |
| `playMint` (1437), line 1445 | Says "56 plans left this year." | Says the session's number. No timing change: W3 owns the timeline | a |
| `linkHTML`, `handCard`, `handHTML` (1534 to 1564) | A bare card that turns to show the code | The sealed envelope, the new kit, the finish row (4.7) | a |
| `showHTML`, `openShow`, `closeShow` (1565 to 1627) | "Turned to" label, QR 216, no address | 4.8 | a |
| `playPress` (1588) | Turns the card, 900 | The envelope answers inside 360; nothing turns (4.7) | a |
| click handler, line 2076 | `data-go="handover"` paints `handHTML(false)` | Paints the session's handover state (V11) | a |
| `printCardHTML`, `sheetHTML`, `printHTML`, `fitSheet`, `playPrint` (1630 to 1674); CSS `.pr` to `.sheet .wm` (574 to 609); `@page`, `@media print` (611 to 619) | A cut-out spread with crop marks and a length line | Replaced by the fold (4.11). `playPrint` is W3's | b |
| `SUBJECT`, `PREHEADER`, `ALT`, `emailText`, `emailHTML`, `fitEmailImage`, `playEmail` (1677 to 1726); CSS 673 to 682 | Image not a link; a 600 px drawing scaled to 0.65 | 4.13. `playEmail` is W5b's, and 4.13 states its beat in full | b |
| `coupleHTML` (1736), `hintText` (1733) | The couple's page | Not touched by W5 (4.14) | none |
| `startHTML` (1898), CSS `.su-*` (549 to 568) | A whole seal with an ampersand on a strip of paper | The square alone (4.9). The ampersand has already gone, in W4 pass 0. `playStart` (1907) is W3's and W5b does not edit it | b |
| `goneHTML` (1940) | Unchanged by W5 | Read only | none |
| `TITLES`, `NAV`, `paint`, `sceneHTML`, `go`, `play`, `replay` (1961 to 2032) | Nine scenes | Three more; `paint` and `still` treat `message` and `home` as couple scenes, in W2's list | both |
| input, submit, click, keydown handlers (2035 to 2081) | Names check only | Duplicate, date, edit mode, confirm, Done, Escape for the confirm | a |
| resize handler (2098) | Repaints `handHTML(true)` | Repaints the session's handover state | a |
| `window.__gift` (2105) | Six members at the baseline | Section 6 | both |

Outside the file: the builder does not edit `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or
`gift/audit-h/elevate.config.json`. It lists in its report the stills, moments, states and sizes the
presentation needs (section 6 names them), and Fable 5.2 applies the list as W6 when it accepts the
pass (PLAN.md section 13). The builder adds the notes named in section 5 to W5's own section of
`gift/gift-h.notes.md`. `gift/gate/selectors.json`, `limits.json`, `words.json`, `proposals.json` and
`copy-lock.json` gain W5's own rows from section 7's "Gate wiring", by W0's procedure, in the same
pass as the markup they describe.

## 4. Design

Everything in this section obeys the Ink lock, the two curves and the ladder. Animations change opacity
and transform only; W5 adds no CSS transition and no colour change over time. Every speed limit is
W3's (its 4.1, held in `gift/gate/limits.json`); this spec quotes those numbers and never sets its own.
Every string is final unless it is marked **proposed**, in which case it is built as written, carries
`data-proposal` with an entry of the same id in `gift/gate/proposals.json`, and is shown to the founder. W5 makes no object smaller and sets no text under the
size W1 or W4 gave it, with one stated exception: the last step of the give heading in 4.5, which
applies only to labels longer than any in the brief.

Shared names used below, each owned by the workstream named: `--vh`, `roomy()`, `.year.is-compact`,
`.ph-year`, `.made-more`, `.cp-turn` (W1); `__gift.open()`, `?opened=1`, `openState`, `tailOpen()`,
the sealed pose, the couple-scene list `COUPLE` read by `still()` and `paint()` (W2);
`sampled(name, el, d, delay, fn, o)` and its closed list of names, `sm5`, `TRAVEL_AT`, `[data-su-in]`,
`[data-su-late]`, `[data-su-bg]`, `[data-su-seal]` (W3); `sealHTML("w" | "k" | "f")`,
`.seal-sh.is-rest`, `.seal-sh.is-up`, `.seal.is-line`, `[data-seal-seat]`, `__gift.sealSeat()`,
`objHTML({ sealKept })`, `env: "used"`, `.obj.is-flat`, the `OBJ` table (W4). W5 uses them as built
and renames none. `.nm-keep`, `.give-head` and `fitHead()` are W5a's own (4.5). PLAN.md section 7 and
`gift/plan-r2/GLOSSARY.md` hold the one name for each shared thing; where this spec differs from
them, they win.

### 4.1 The session, the register and the clock (W5a)

One object holds the sitting. It lives in memory only: nothing is written to storage, to the address
or to the console.

```js
var CLOCK = { give: { y: 2027, m: 3, d: 14 }, visit: { y: 2027, m: 3, d: 16 } };   // months from 0
function today() { return O.started ? CLOCK.visit : CLOCK.give; }   // Wednesday 14 April 2027, or Friday 16 April
var S = { plans: [], cur: null };                // plans newest first
// a plan: { names, wedding, no, state }   state: "new" | "shown" | "handed" | "back" | "started"
function tally() {                               // n: plans of this sitting still given; s: those of them started
  var n = 0, s = 0;
  S.plans.forEach(function (p) { if (p.state === "back") return; n += 1; if (p.state === "started") s += 1; });
  return { n: n, s: s };
}
function counts(n, s) {
  return { given: 23 + n, waiting: 7 + n - s, started: 16 + s, left: 57 - n, reg: 24 + S.plans.length, ring: 24 + n };
}
```

| Plan state | Means | Set by |
|---|---|---|
| `new` | Made; link and code not shown | the give |
| `shown` | Link and code shown, not marked | the press |
| `handed` | Marked handed over by the venue | Done |
| `back` | Taken back; its row stays in the register | Take it back, confirmed |
| `started` | The couple started it | only the `started=1` boot (decision 6: never live) |

`waiting` counts the plan that was not delivered, as the baseline's 7 does. Check the three sets the
gate reads: before a give 23, 7, 16, 57, ring 24; after one give 24, 8, 16, 56, ring 25; after that
plan starts 24, 7, 17, 56, ring 25.

- A give pushes a plan with `no = 24 + tally().n` (read before the push) and state `new`.
- `counts()` never reads a literal elsewhere: every figure on every venue page comes from it.

**What each address boots.** With an empty session the page creates what it needs, so every baseline
state keeps working by address.

| Address | Session at boot |
|---|---|
| `give` | empty |
| `mint`, `give&edit=1`, `mint&confirm=back`, `handover&press=0` | one plan for `DRAFT`, `no` 24, state `new` |
| `handover`, `print`, `handover&confirm=back` | the same plan, state `shown` |
| `register` | empty: the top row is Emma & Oisín |
| `register&arrive=done` | the same plan, state `handed` |
| `register&arrive=back` | the same plan, state `back` |
| `register&started=1` | the same plan, state `started`; the clock is the visit's |
| `give&gives=1`, `register&gives=1` | one earlier plan: Orla & Conor, 10 June 2028, `no` 24, state `handed`. The give form is empty and reads plan 25 |

The study has one invented code. Every plan made in a sitting shows `VENUE-RCNW6-GFTH8`. This is a
limit of the study and is written in the notes, never on screen.

`REGISTER` is the venue's own register, copied from `../fixture.js` without the addresses and without
the codes. It is used for the duplicate check and for the rows of the `register` scene. It is never
written into a couple's page or into the view turned to the couple.

| Label | State | Day shown |
|---|---|---|
| Emma & Oisín | not started | given 14 April |
| Niamh & Ruairí | not started | given 13 April |
| Clodagh & Marcus | not started, not delivered | given 12 April |
| Jenny & Cormac | not started | given 8 April |
| Áine & Stephen | started | started 9 April |
| Sadhbh & Eoin | not started | given 6 April |
| Bríd & Colm | started | started 1 April |
| Laura & Pádraig | not started | given 29 March |
| Deirdre & Niall | started | started 30 March |
| Fiona & Declan | started | started 24 March |
| Caoimhe & Rory | started | started 21 March |
| Kate & Daniel | taken back | 26 March |
| Róisín & James | started | started 17 March |
| Eimear & Seán | started | started 10 March |
| Hannah & Mark | started | started 11 March |
| Aisling & Tom | started | started 8 March |
| Nora & Cian | started | started 6 March |
| Mara & Finn | started | started 4 March |
| Orlaith & Brian | started | started 9 March |
| Megan & Liam | not started | given 2 March |
| Sinéad & Kevin | started | started 5 March |
| Gráinne & Paul | started | started 2 March |
| Aoife & Darragh | started | started 3 March |
| Ciara & Shane | started | started 2 March |

That is 16 started, 7 not started and 1 taken back, which matches the shelf and the "24 plans" of the
register's head. Wedding days for the four rows the `register` scene draws: Emma & Oisín none,
Niamh & Ruairí 21 May 2028, Clodagh & Marcus 16 October 2027, Jenny & Cormac none.

**Register vocabulary.** Every plan goes by hand today, so "By hand" says nothing. The second label of
a register row now says where the hand-over stands. It is a label, set in the existing `.lab` style.

| Plan | First line (`.p15`) | Label (`.lab`) | Under 768, the `.sub.is-how` line |
|---|---|---|---|
| `new` | Not started | `Not handed over yet` | Not handed over yet |
| `shown` | Not started | `Shown today, 10:40` | Shown today, 10:40 |
| `handed` | Not started | `Marked handed over · Today` | Marked handed over today |
| `back` | Taken back | `Today` | none |
| `started` | Started | `15 Apr` (the day, never a time) | none |
| A fixture row, not started | Not started | `Given 13 Apr` (its day from the table) | Given 13 April |
| Clodagh & Marcus | Not started | `Not delivered · 12 Apr` | Not delivered, 12 April |
| A fixture row, taken back | Taken back | `26 Mar` | none |
| A fixture row, started | Started | `9 Apr` | none |

The fixture holds no mark for a hand-over, so a fixture row never claims one. At 767 and below
`.rl .st .lab` is hidden today (line 777). Keep it hidden and add the words of the last column as a
second `.sub` line under the names (`<p class="sub is-how">`). The row of a plan in state `handed`
carries `data-handed="true"`.

### 4.2 The numbers, wherever they appear (W5a)

Replace every literal with the session's counts. `b` is `counts()` before the give, `a` after it.

| Where (today) | Today | Becomes |
|---|---|---|
| Kicker on give, 1357 | `Give a plan · Plan 24 of 80` | `Give a plan` (V13: the sentence by the button already says it) |
| Beside the button, 1344 and 1353 | `This is plan 24 of 80. 56 will be left.` | `This is plan {b.given + 1} of 80. {b.left - 1} will be left.` |
| Numeral, 1320 | digits 5 and 7, or 5 and 7 to 6 | `numeralHTML(b.left, a.left)`: one cell per digit; a cell gets `data-roll` only when its digit differs. 57 to 56 rolls one digit; 60 to 59 rolls two |
| Numeral's hidden text, 1321 | `56 plans left` | `{a.left} plans left` |
| Given line, 1325 | `23 of 80 given` | `figSwap(b.given, a.given, true, "fig")` |
| Shelf label, 1302 | two literals | `80 squares, one for each plan this year: {started} started, {waiting} given and not started, {left} left. The next square is ringed. One given plan was not delivered.` (all of it W5a's) |
| Legend, 1315 to 1317 | 16, 7 or 8, 57 or 56 | from `b` and `a`; then two uncounted entries W5a adds, `Next` (`.sw.is-next`) and `Not delivered` (`.sw.is-failed`). Each new swatch is a `.sw` that repeats, at the swatch's 13 px, the mark its square carries on the shelf, in that rule's own colours; no colour is added |
| Rail, 1273 | 23 or 24 | `b.given`, `a.given` |
| Register head, 1392 | `24 plans` | `figSwap(b.reg, a.reg, true, "fig")` + ` plans` (V16; W5a writes it). The roll loop at 1486 takes every `.fig`, so it rolls at contact with the rest |
| Caption on mint, 1413 | `Sealed with square 24 of your 80. Their code is on the card inside.` | `Sealed with square {plan.no} of your 80. Their code is on the card inside.` |
| Live sentence, 1445 | `56 plans left this year.` | `Plan made for {names}. {a.left} plans left this year.` |
| `seatKinds`, 1291 | `after` boolean | `seatKinds(c, fresh)`: `c.started` started, 1 not delivered, `c.waiting - 1` given, then left, with the ring on index `c.ring - 1`. `fresh` is the index of the square given in this moment, if any |
| Captions, 1347 and 1360 | `… the ringed square …` | W5a writes these strings: desk `As they receive it. When you make their plan, it goes into its envelope and the next square of your 80 seals it.`; phone `As they receive it. The next square of your 80 seals it.` |

The second give therefore reads "This is plan 25 of 80. 55 will be left.", the numeral rolls 56 to
55, the ring moves from square 25 to 26, the caption says square 25 and the register head rolls 25 to
26. The gate's second couple is `Siobhán-Áine & Maximilian`, the brief's long label, typed into the
empty form.

### 4.3 The give form: a couple who already have a plan (finding 18; W5a)

**Matching.** Two labels match when their keys are equal.

```js
function dupKey(label) {
  return parts(label).map(function (s) {
    return s.normalize("NFD").replace(/\p{M}+/gu, "").toLocaleLowerCase("en-IE").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }).filter(Boolean).sort().join("&");
}
```

So case, spacing, "&" against "and", the order of the two names, punctuation and accents do not
matter: `clodagh and marcus`, `  Marcus  &  Clodagh ` and `Aine & Stephen` all match. One name alone
never matches a pair. A plan that was taken back never matches. In edit mode (4.6) the plan being
edited is left out. Check that `parts()` splits on the word "and" as well as on "&"; if it does not,
`dupKey` splits on both and `parts()` is left alone.

**The line.** Under the names field, after the error line's place, as the names are typed:

```html
<p class="f-note" id="names-dup"><i class="dot-warn" aria-hidden="true"></i><span>…</span></p>
```

`.f-note` is `.f-err` (line 146) with the same metrics. `.dot-warn` is `.dot-bad` (147) in `#f59e0b`.
The field is **not** marked as an error: this is information. `#names` gets
`aria-describedby="names-dup"` (joined with `names-error` when both exist). The text, using the label
as the register holds it:

| The earlier plan | Text |
|---|---|
| Not started, fixture | `Clodagh & Marcus already have a plan from you, given 12 April and not started. Making another takes a second square.` |
| Not started, this sitting | `Orla & Conor already have a plan from you, given today and not started. Making another takes a second square.` |
| Started | `Áine & Stephen already have a plan from you. They started it on 9 April. Making another takes a second square.` |

A label of one name uses "has" in place of "have" and "It was started" in place of "They started it".
The line appears and leaves with no motion, and its space is not reserved: the form below it moves
down by the line's height, once, when it appears. The live region says the first sentence only
(`Clodagh & Marcus already have a plan from you.`), once, 500 ms after the last keystroke, and only
when the state changes from no match to a match. Submitting is never blocked.

In the console the line would end with a link to that plan's page. The study has one plan page, so it
draws no link. The notes say so.

### 4.4 The give form: the date (finding 19; W5a)

`parseDay(text)` returns one of: `null` (empty), `false` (not read), `"year"` (a day and month with no
year), or `{ y, m, d, wd }`. Lower-case the text, turn commas into spaces, collapse spaces, drop a
leading weekday word, drop "of", and drop `st`, `nd`, `rd`, `th` after a day number. Then:

| Form | Rule | Examples that must read as 10 June 2028 |
|---|---|---|
| Year first | `yyyy-m-d` | `2028-06-10` |
| Numbers, day first | `d m y` with `/`, `.`, `-` or a space between; the year is 4 digits, or 2 digits read as 20yy | `10/6/28`, `10/06/2028`, `10.6.2028`, `10-06-2028`, `10-6-28`, `10 6 2028` |
| Day, month name, year | month by any prefix of 3 or more letters | `10 June 2028`, `10 Jun 28`, `10th June 2028`, `10th of June 2028`, `Sat 10 June 2028`, `Saturday, 10 June 2028` |
| Month name, day, year | the same | `June 10 2028`, `June 10, 2028`, `Jun 10 28`, `June 10th 2028` |

Numbers are day first, always, for Ireland: `6/10/28` is 6 October 2028, and `6/13/28` is not read,
because there is no month 13. There is no month-first reading of numbers. A day that does not exist
(`31/6/28`) is not read. A day and month with no year (`10 June`) returns `"year"`. "Past" means before
`today()`; the study never reads the machine's clock.

**The hint** (`#wedding-echo`, line 1348) is live on every input, as today. Its states:

| State | Field | `data-kind` on the hint | Hint |
|---|---|---|---|
| Empty | plain | none | `It goes on their card. It doesn't change how long their plan runs.` |
| Being typed, not yet read | plain | none | `Write it like 10 June 2028.` |
| Read, today or later | plain | none | `Saturday 10 June 2028. It goes on their card and doesn't change how long their plan runs.` |
| Read, past | plain; the hint gets `.dot-warn` and `color: var(--fg)` | `past` | `Monday 10 June 2019. That day has passed. Check the year.` |
| No year | marked (below) | `unread` | `Add the year, like 10 June 2028.` |
| Not read | marked (below) | `unread` | `That doesn't read as a date. Write it like 10 June 2028, or clear the field.` |
| Not read, after the stopped press | marked | `unread` | `That doesn't read as a date. Fix it or clear it, or press again to make their plan without a date.` |

The hint never repeats the typed text, so a typed `10/06/28` is never on screen outside the field. No
sentence names the button by its label.

**When the marks apply.** While a date is half typed it would flicker between states, so the two marks
(past, and not read or no year) apply only when typing has paused for 500 ms, when the field loses
focus, or on submit. Until then a half-typed date keeps the neutral words. A marked field has
`aria-invalid="true"` (the red ring at line 143 already styles it), keeps
`aria-describedby="wedding-echo"`, and its hint gets `.dot-bad` and `color: var(--fg)`. A past date is
readable, so it never sets `aria-invalid`.

**Submit.** With a date that is not read (or has no year):

1. The first press makes nothing. The field is marked, focus moves to it, the hint takes its last
   form, and the live region says `That date can't be read. Fix it, or press again to make their plan without a date.`
2. A second press with the text unchanged makes the plan with no date. The card and the register say
   "No wedding date yet", as today.

Any edit to the field resets step 1. A past date never stops the press.

### 4.5 Long names (V14; W5a)

W5a adds these rules and `fitHead()`, and keeps them true once the names come from the session:

```css
.nm-keep { display: inline-block; max-width: 100%; }
.give-head { min-height: 80px; }
.give-head.is-28 { font-size: 28px; line-height: 36px; letter-spacing: -0.02em; }
.give-head.is-20 { font-size: 20px; line-height: 30px; letter-spacing: -0.015em; }
.give-head.is-17 { font-size: 17px; line-height: 24px; letter-spacing: 0; }
```

- `fitHead()`, called whenever the headline's text changes and on resize, removes the step classes, then adds `is-28` if `scrollHeight > 80`, swaps to
  `is-20` if it is still over, and swaps to `is-17` if it is still over. The block is
  never taller than 80, so the form below never moves. In edit mode (4.6) the headline is fixed text
  and `fitHead()` is not called.
- The names are one unit wherever a headline holds them: `A plan for <span class="nm-keep">…</span>`,
  `Sealed for <span class="nm-keep">…</span>`, `Hand it to <span class="nm-keep">…</span>`, with the
  full stop inside the span. W5a builds the unit in all three, and in the new headlines that hold names
  (4.6, 4.10).
- `fitHand()`, new, called after `handover` paints and on resize: the headline is `.h64` only when
  `wide()`, `innerHeight >= 860` and the `.nm-keep` unit is one line tall at that size; otherwise
  `.h38`. If the unit is still more than one line at `.h38`, its only break is before the ampersand.

Test labels: the brief's `Siobhán-Áine & Maximilian`, and the composed
`Siobhán-Áine Maximilian & Maximilian Siobhán-Áine` for the longest case. Both are made only of
names the brief already holds.

### 4.6 The correction path (finding 17; W5a)

A row of two text controls, `.fix`, on `mint` and on `handover` (sealed and shown). Only for a plan
that has not started.

```html
<div class="fix"><button type="button" class="tl" data-act="change">Change their names or date</button>
<button type="button" class="tl" data-act="take-back">Take it back</button></div>
```

`.fix { display: flex; flex-wrap: wrap; gap: 24px; margin-top: 24px; }`. `.tl` (116) grows its hit
area to 44 px high around a 20 px line, so two rows of the wrap sit 44 px apart and their hit areas
never overlap.

| Scene | 768 and up | Below 768 |
|---|---|---|
| `mint` | Last child of `.co`, under the envelope's caption | After W1's `.made-more`, before the register |
| `handover` | Last child of `.hand-obj`, under the facts and the caption | The same element; `.hand-obj` already follows the words |

It belongs with the object because it acts on the plan, and there it costs the words column no height
(4.7's fit). It is in the page and enabled from the first frame and takes no part in any moment.

**Change their names or date.** Opens `give` in edit mode (`G.mode = "edit"`, address `?scene=give&edit=1`):

| Part | Edit mode |
|---|---|
| Kicker | `Their plan · Not started` |
| Headline | `Change their names or date.` |
| Fields | Names and date, filled with the plan's; the card writes itself as today. "How it reaches them" is not drawn |
| Button | `.btn.is-solid.is-56`, label `Save the change`. Not the indigo give button: no plan is made |
| Beside it | `No new plan is made. Their link and code stay the same.` |
| Under it | `<button class="tl" data-act="keep-names">Keep it as it was</button>` |
| Empty names | `Type their names first, like Orla & Conor. Nothing changes until you do.` |

The duplicate line and the date rules apply. Saving returns to where the press came from (`mint`,
settled with no replay, or `handover` in the state it was in, with no new press). The headline, the
envelope, the register row, the facts and the print all take the new names. No square, count or code
changes. Focus goes to `#head`; the live region says `Changed to {names}. Their link and code are the same.`
"Keep it as it was" returns the same way and says nothing.

**Take it back.** The `.fix` row is replaced in place by a confirmation. Nothing else on the page is
disabled.

```html
<div class="confirm" data-confirm role="group" aria-labelledby="cf-h" aria-describedby="cf-p">
  <p class="p17" id="cf-h"><b>Take back the plan for <span class="nm-keep">Orla &amp; Conor?</span></b></p>
  <p class="s13" id="cf-p">Their link and code stop working at once. The square goes back on your shelf, and 57 will be left.</p>
  <div class="acts"><button type="button" class="btn is-48" data-act="keep">Keep it</button>
  <button type="button" class="btn is-solid is-48" data-act="take-back-yes">Take it back</button></div>
</div>
```

`.confirm { margin-top: 24px; padding-top: 16px; box-shadow: inset 0 1px 0 var(--rule2); max-width: 540px; }`,
`.confirm .s13 { margin-top: 6px; }`, `.confirm .acts { margin-top: 16px; }`. The number is
`counts(n - 1, s).left`. It arrives by a 140 opacity fade. Focus moves to "Keep it". The live region
says `Take back the plan for Orla & Conor? Their link and code stop working at once.` Escape, or
"Keep it", restores the row and returns focus to "Take it back".

Confirming sets the plan's state to `back` and goes to the `register` scene with `arrive=back` (4.10).
The square goes back on the shelf: square 24 is "left" again and carries the ring, the numeral reads
57, and the register keeps the row, marked "Taken back". The live region says
`Taken back. Orla & Conor's link and code no longer work. 57 plans left this year.`

### 4.7 Handover: sealed, with a finish (findings 10, 21, 22, 24; V11, V12; W5a)

**The act (a delegated decision, section 9).** The envelope stays sealed and stays whole. The link and
code appear **beside** it, as text, behind the press. Nothing lifts out of the envelope, nothing turns
and nothing travels: a sealed envelope cannot give up its card, and the kit already holds everything
the venue passes on. The envelope answers the press by giving once, as it gave when the seal landed.

`handCard()` (1538) is replaced by the sealed envelope that `mintEnv()` draws, at `xl` when
`vSize() === "xl"`, `s` on a phone, `m` otherwise, with `id="card"`. The `back: "venue"` branch of
`backHTML` (1159) has no caller left on the venue side: remove it if W4 has not already. The facts
list under the envelope is unchanged.

**Sealed state** (`?scene=handover&press=0`; what `replay()` paints first):

| Part | Content |
|---|---|
| Kicker | `Their plan · Not started` |
| Headline | `Hand it to <span class="nm-keep">Orla &amp; Conor.</span>` |
| `.p17` | `Their plan is sealed. Show the link and code when you are ready to hand it over.` |
| Button | `.btn.is-solid.is-56[data-press]`: `Show the link and code` |
| `.s13.q` | `Showing the link and code is noted in the plan's history.` (the only mention before the press; the same sentence replaces line 1401 on mint) |
| Caption under the envelope | `Sealed. It is theirs to open.` |
| `.fix` | 4.6, under the caption |

No character of the code or the link is in the page in this state, in text or in any attribute.

**Shown state** (`?scene=handover`, the default, as today). Words column, in order:

1. Kicker and headline as above; the headline's size is `fitHand()`'s (4.5).
2. `.p17`: `Text them the link, read the code out, or turn the screen so they can scan it.`
3. `.kit` with two rows.

```html
<div class="kit" data-kit>
  <div class="kit-row is-msg" data-k>
    <div><p class="lab">Message</p>
      <p class="msg-txt" data-proposal="message-1">Orla &amp; Conor, Glenmara House has given you a wedding plan in Signal Studio, and this link opens it:</p>
      <p class="link-txt">https://app.signalstudio.ie/redeem/<span class="nw">VENUE-RCNW6-GFTH8</span></p></div>
    <div class="kit-btns">[copyBtn("message", "Copy a message")] [copyBtn("link", "Copy link")]</div>
  </div>
  <div class="kit-row is-code" data-k>
    <div><p class="lab">Code</p><p class="code-big">VENUE-RCNW6-GFTH8</p>
      <p class="lab call-k">To read out on a call</p>
      <p class="s13 call">Go to app.signalstudio.ie and make your account. Then open Settings, choose Access code, and type the code I read out.</p></div>
    [copyBtn("code", "Copy code")]
  </div>
</div>
```

   `.msg-txt { margin-top: 6px; font-size: 15px; line-height: 20px; color: var(--fg); max-width: 440px; }`,
   `.kit-btns { display: grid; gap: 8px; align-content: end; }`, `.call-k { margin-top: 12px; }`,
   `.call { margin-top: 4px; max-width: 440px; }`. The link keeps `linkHTML()`'s breaking rule. At 767
   and below both rows stack and every button is full width (the rules at 779 to 780 already do this).
4. `.kit-more[data-k]`: `Show to the couple` (`.btn.is-solid.is-48`, `data-act="show"`), `Print the card` (`.btn.is-48`, the existing `data-go="print"`).
5. `.kit-tail[data-k]`, one group holding two parts:
   - `.kit-end`: `Done` (`.btn.is-48`, `data-act="done"`), `Give another` (`.btn.is-48`, the existing
     `data-go="give-another"`), then `.s13.q`: `Done marks it as handed over in your register. Nothing goes to the couple.`
     `.kit-end { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; margin-top: 24px; padding-top: 20px; box-shadow: inset 0 1px 0 var(--rule2); }`
   - `.kit-note`, three lines: `The link is theirs to open. Opened here, it would start the plan on your own account.`
     (unchanged, protected), `Email isn't switched on for Glenmara House, so this plan goes by link and code.`
     (unchanged), and `.q`: `Shown today at 10:40 by Dara Flynn.` (the fact only; replaces line 1557).

Caption under the envelope in this state: `Still sealed. Its link and code are beside it, for you to pass on.`
The `.fix` row follows it (4.6).

**Copy a message (decision 8). The sentence is proposed and waits on the founder.** It is one
sentence that ends in a colon, with no digit in it, so the gate's rule for the payload holds: one
sentence, one space, the link, and nothing else. Three candidates are built. The first is the
default; the others render with `?msg=2` and `?msg=3`. The sentence is on the kit, so the founder
reads it in pack 2. It is decided in pack 4 (item 4.1), after the founder has pasted it into a real
thread. Until then candidate 1 stands, marked as a proposal.

| | Sentence (the names and the venue come from the session) | Note for the founder |
|---|---|---|
| 1, recommended | `Orla & Conor, Glenmara House has given you a wedding plan in Signal Studio, and this link opens it:` | Says who, what and how, and describes the product in no way |
| 2 | `Orla & Conor, it's Dara at Glenmara House, and your wedding plan opens here:` | Personal, shortest; does not name the product. Uses `ME.first` |
| 3 | `Orla & Conor, Glenmara House has given you a wedding plan in Signal Studio, a place to plan your wedding together, and this link opens it:` | Adds a description of the product in the brief's own words. Approving it approves that description as positioning |

None names a sum, a length or a word T2 bans. The element that shows the sentence carries
`data-proposal="message-1"`, `"message-2"` or `"message-3"`, here and in the `message` scene.

- **The clipboard holds** the sentence, one space, then the link, on one line, with nothing after the
  link. For candidate 1: `Orla & Conor, Glenmara House has given you a wedding plan in Signal Studio, and this link opens it: https://app.signalstudio.ie/redeem/VENUE-RCNW6-GFTH8`.
  No full stop follows the link, because messaging apps pull trailing punctuation into the address.
- The button behaves as the other copy buttons do (kept width, "Copied", the check, back at 1400).
- Live region: `Message copied, with their link.` `Copy link` and `Copy code` are unchanged, and the
  clipboard still holds exactly the link or exactly the code.
- With `?nav=1` on `handover` and `message`, the study bar adds: `The message's sentence is a proposal. The founder approves the words.`

**The press, inside the brief's 360.** `playPress()` paints the shown state and focuses
`[data-copy="message"]`, the first copy control of the kit, in the same frame. The brief's row, "The
link and code land after the press, 360, Copy is live at once", is kept as written. The gate holds
the 360 under the one key `budget.pressMaxMs` (MOT-16's press line). W3 builds none of the press.

| At | What | Duration | Curve | When |
|---|---|---|---|---|
| 0 | The whole shown state is in the page; every control is live; focus is on Copy a message | 0 | | always |
| 0 | The envelope gives: `.o-arr` scale 1 to 0.985 | 80 | travel | the press came from the sealed state of `handover`: the envelope's box is the same before and after the paint |
| 80 | The envelope returns: 0.985 to 1 | 220 | ease | the same |
| 0 | The new envelope: opacity 0 to 1 | 140 | ease | the press came from `mint`: the envelope's box differs, so it does not move and does not give |
| 0, 40, 80, 120 | The four `[data-k]` groups, in order (message row, code row, `.kit-more`, `.kit-tail`): opacity 0 to 1, translateY 12 px to 0 | 220 | ease | always |

Still by 340. The envelope never travels between the two pages: from `mint` at 1440 its box moves by
about 292 px, and W3's limit for a large object on `--travel` allows 0.44 of its length in 360, which
is less. A short fade is the honest form inside the budget. The builder decides which case applies by
comparing the envelope's rect before and after the paint: the same within 1 px on all four sides is
the first case, anything else the second. Live region:
`Their link and code are showing. The time is noted.` The plan's state becomes `shown`.

**Back from print (V11).** The control on print reads `Back to their link and code`
(`data-go="handover"`) and returns to the shown state with no new press and no new line in the notes:
line 2076 paints the session's state, never `handHTML(false)`. `Print the card` is offered only in the
shown state, so print is never reached without the press.

**Done.** Sets the plan's state to `handed` and goes to `register` with `arrive=done` (4.10).
**Give another** leaves the state as it is and opens an empty give form with focus in the names field,
as today.

**Fit.** In the shown state `Done` sits wholly above the fold, its bottom edge at or above
`innerHeight - 16`, at 1440 by 900, 1280 by 800 and 1366 by 768 (estimated bottom at 1366 by 768:
about 708). At 1024 by 768 and below the page may scroll to reach it; no promise is made there. At
320 wide nothing is clipped and the page does not scroll sideways (W1's reflow rule).

### 4.8 The view turned to the couple (finding 24; W5a)

`showHTML()` (1565). The envelope, the headline and the warm sentence are protected and do not change.

| Part | Today | Becomes |
|---|---|---|
| Top bar, left | `Turned to Orla & Conor` (a stage direction the couple read) | `<span class="wm">signal studio</span>` |
| Top bar, right | button `Done` | button `Close` (`data-act="close"`, as today). "Done" now means the finish |
| QR | 216 on a desk, 196 on a phone | On a desk 264 in a 288 tile when `innerHeight >= 860`, otherwise 240 in a 264 tile. 196 on a phone |
| Under the QR tile | nothing | `<p class="show-url">app.signalstudio.ie</p>`: Geist Mono 15/20, `var(--fg)`, `margin-top: 10px` |
| Code sentence | `Or type this code in Signal Studio, in Settings under Access code:` | `Or go to app.signalstudio.ie, make your account, and type this code in Settings, under Access code:` |

`openShow` still says `Showing their envelope and the QR code. Press Escape to close.` The view is
still a labelled modal dialog that holds nothing about any other couple.

### 4.9 After Start: the sign-up still and the last frame (finding 7; CR-12; idea B; W5b)

**The square, standing alone.** W4's seal is placed absolutely on an envelope's flap, and the S object
is 200 by 284, so the seal cannot be dropped into a row by wrapping it in an object. One wrapper
gives it a box of its own. It is not an `.obj`, so no fit pipeline touches it.

```html
<span class="seal-solo" aria-hidden="true">[sealHTML("w")]</span>
```
```css
.seal-solo { position: relative; flex: none; display: block; width: 40px; height: 40px; --sl: 40px; --slr: 8px; --sli: 4px; --sir: 4px; }
.seal-solo .seal { position: relative; left: auto; top: auto; margin: 0; width: 40px; height: 40px; }
```

The seal is `position: relative`, not static, because W4's layers inside it are absolute and must
keep it as their box. The four variables are W4's S values.

**The sign-up stand-in** (`startHTML`, 1898). The page cannot know the names, the venue or the code,
so its object must be none of them. After W2 the seal lifts off whole, and rests on the card if the founder
keeps the seat at pack 1 item 1.2; it must
not reappear broken, and it must not reappear with an ampersand.

```html
<main class="su-in" id="main"><span class="wm" data-su-in>signal studio</span>
  <span class="su-obj" data-object aria-hidden="true"><span class="seal-solo" data-su-seal>[sealHTML("w")]</span></span>
  <div class="su-msg" data-su-msg data-su-in><h1 class="h28" id="head" tabindex="-1" data-head>Make your account, and your plan starts.</h1>
    <p class="p15">Use any email address you like. Your plan is there when you are in. Add your partner from inside it.</p></div>
  <div class="su-form" data-su-in>…</div></main>
```

- `.su-in` is the page's `main`, as W1 4.6 makes it, inside W1's in-flow `.su`; W5b keeps both.
- `.su-obj` moves out of `.su-msg` and holds the square alone, with no paper strip under it.
  `.su-obj { margin-top: 40px; display: flex; justify-content: center; }`, `.su-msg { margin-top: 24px; }`,
  `.su-msg .h28 { margin-top: 0; }`. Delete `.su-seal`, its `::before`, `.su-edge` and the
  rule at line 568. The ampersand and its rule went in W4 pass 0, which removes every ampersand from
  every seal. The still is 48 px shorter than the baseline's.
- The two sentences and the placeholder are unchanged, character for character.
- **The hook `data-su-seal`** marks the square's box. The name is W3's (its 4.8), because W3's
  hand-off lands at plan step 11, before W5b: on the baseline W3 puts the hook on `.su-seal`, and W5b
  moves it to its own square when it redraws the still. The square is not part of any `[data-su-in]`
  group. W3's hand-off brings it in: it holds `[data-su-seal]` at opacity 0 until its travelling seal
  arrives and then shows it at once (W3-39 holds that exactly one seal is painted throughout). W5b
  changes nothing in `playStart`, and re-runs W3-39 after it redraws the still. The same box is the
  origin of the square's move in `home`. The gate holds one role for it, `su-seal`.
- No control is painted on the stand-in. With `?nav=1` the study bar's `Inside` entry (section 6) goes
  from `start` to `home`.

W3 owns how the sheet arrives. The contract: the sheet's last frame is this still, with the square at
opacity 1 and scale 1, and the square's box in it is the origin of the square's move in `home`.

**The `home` scene: a stand-in for the first screen inside their plan.** White paper (`.g-paper`),
built like `.su`. It draws only what arrives with the card and leaves the rest of the App's screen as
a labelled blank. It invents nothing about the App's real first screen.

```html
<div class="cp-page g-ink"><div class="hm g-paper" data-hm>
  <div class="su-band"><p class="lab" data-stand-in>Stand-in · the first screen inside their plan</p><p class="lab su-host">app.signalstudio.ie</p></div>
  <main class="hm-in" id="main">
    <span class="wm">signal studio</span>
    <section class="hm-plan">
      <div class="hm-card" data-hm-card>[objHTML: size "s", no envelope, front face, sealKept false, id "card", role "img", label "Your card from Glenmara House"]</div>
      <div class="hm-words">
        <p class="hm-from"><span class="seal-solo" data-hm-sq aria-hidden="true">[sealHTML("w")]</span><span class="lab" data-hm-w>From Glenmara House</span></p>
        <h1 class="h38" id="head" tabindex="-1" data-head data-hm-w>Your wedding plan</h1>
        <p class="p17" data-hm-w>Started today.</p>
        <p class="p15" data-hm-w>[the date line]</p>
      </div>
    </section>
    <section class="hm-first" data-hm-first aria-labelledby="hm-k">
      <p class="lab" id="hm-k">First</p>
      <div class="hm-do"><i class="hm-box" aria-hidden="true"></i><div><p class="p17"><b>Add your partner</b></p><p class="p15">They join from inside your plan, with their own account.</p></div></div>
    </section>
    <div class="su-form hm-rest"><p class="s13">The App's own first screen goes here. This study draws only what arrives with the card.</p></div>
  </main>
</div></div>
```

| | 768 and up | Below 768 |
|---|---|---|
| `.hm-in` | `max-width: 720px; margin: 0 auto; padding: 48px 40px 64px` | `padding: 28px 16px 40px` |
| `.hm-plan` | `margin-top: 40px; display: grid; grid-template-columns: 200px minmax(0, 1fr); column-gap: 40px; align-items: center` | `margin-top: 28px; display: block`; the card first, centred, the words 24 px under it |
| Headline | `.h38`, `margin-top: 12px` | `.h28`, `margin-top: 12px` |
| `.hm-words .p17`, `.hm-words .p15` | `margin-top: 8px` | the same |
| `.hm-from` | `display: flex; align-items: center; gap: 12px`; the square 40 px | the same |
| `.hm-first` | `margin-top: 40px; padding-top: 20px; box-shadow: inset 0 1px 0 var(--rule2)` | `margin-top: 28px` |
| `.hm-do` | `margin-top: 12px; display: flex; gap: 14px; align-items: flex-start`; `.hm-box` 20 px, radius 4, `box-shadow: inset 0 0 0 1.5px var(--rule2)`, `margin-top: 2px` | the same |
| `.hm-rest` | `margin-top: 32px; width: 100%; height: 120px` | `height: 96px` |

- **One square.** The card is drawn with its seat empty (`sealKept` false), and the square stands
  beside the venue's name as the mark of the plan. Two squares on one page would break idea B. If the
  founder declines the seat at pack 1 item 1.2, the card has no seat (PLAN.md section 8, J6): the
  card is drawn as W4 builds it, with no seal on it, and the square still stands alone beside the
  venue's name.
- The date line: with names, `Wedding day: Saturday 10 June 2028`. With `?names=0`, `Add your wedding date when you know it.`
- The card: with names, the front as they received it. With `?names=0`, the front's no-names form.
  That the card is kept inside the plan, and that it carries their names and date, are proposals
  (P3 in the brief, and the kept card is new). The notes say so.
- No code, no link, no length, no venue numbers. "Add your partner" is drawn as a row, not a control.
- Title: `Your wedding plan · Signal Studio`. The page uses W1's `--vh` rule for its height, as the
  other couple scenes do. **The fold:** at every phone size the gate runs, the card, `.hm-from` and
  the `h1` are wholly inside the viewport at `scrollY` 0 (at 375 by 553 they end at about 514). The
  rest scrolls. This page has no action to protect, so W0's rule for the start button does not apply
  to it (section 7, "Asked of W0").

**The arrival in `home`.** Until the founder answers pack 4 item 4.4, `home` opens settled with no
moment, however it is reached: every element is at its end state in the first frame, focus is on
`#head`, and `replay()` only repaints it (PLAN.md section 8, J11). The arrival below is a new row for
the brief's time table, so until then it is built only in the pack's exploration copy,
`gift/explore/w5-home.html`: a copy of `gift/gift-h.html` as pass 3 leaves it, with this arrival
added and nothing else changed. There it plays when `home` is reached from `start` in the same
sitting, and on `replay()`, which first paints the settled sign-up still, measures `[data-su-seal]`,
then paints `home` and plays. Opened by address it is settled there too. On a yes the arrival lands
in the build in one short pass, with its limit key, and the brief's table gains its row. On a no
nothing is added to the build. The arrival is still by 1060.

| At | What | Duration | Curve |
|---|---|---|---|
| 0 | The card: opacity 0 to 1 | 140 | ease |
| 0 | The card sets down: translateY 16 px to 0 | 560 | ease |
| 80, 120, 160, 200 | The four `[data-hm-w]` lines: opacity 0 to 1, translateY 12 px to 0 | 360 | ease |
| 140 | The square travels from its box on the sign-up still to its place: translate only, on `.seal-solo`, as the sampled path `seal-in` (W3's `sampled("seal-in", …)` with `sm5`), while the `.seal` inside scales 1 to 1.08 | 560 | sampled on travel |
| 700 | It lands: scale 1.08 to 0.94. This is the press that sealed the envelope in `mint`, the same two numbers | 80 | travel |
| 780 | It settles: 0.94 to 1 | 140 | ease |
| 700 | "Add your partner" arrives: opacity 0 to 1, translateY 12 px to 0 | 360 | ease |

- **Speed.** The square is a small object under W3's L2: never over 1,200 px/s, never further in
  16.7 ms than 0.6 of its width. A sampled path of 560 may cover 358 px. The chord here is about 90 px
  at 1440 by 900 and about 240 px at 390 wide. The 358 is a path length, and a curved path is about
  1.07 of its chord, so the chord's cap is 334.
- **When the chord is over 334 px, or there is no origin** (the scene was not reached from the still):
  the square does not travel. It appears 24 px above its place (opacity 0 to 1, 140, ease, at 340)
  and comes down over 360 on ease from 340, to land at 700 with the same press.
- **The shadow.** While it travels the square is raised: `.seal-sh.is-up` is at 1 and
  `.seal-sh.is-rest` at 0 from 140. At 700 `.is-up` goes 1 to 0 over 80 on travel; from 780 `.is-rest`
  goes 0 to 1 over 140 on ease. It is the same pair W2 uses when the seal comes to rest (its 4.7). In
  the short drop the square is raised from 340 and comes to rest the same way.
- On the couple's side the interruption model is W2's: `home` and `message` are in W2's couple-scene
  list (`COUPLE`), register these animations as a moment, and let W2's rule decide what a press does.
  No playback rate is ever changed.

### 4.10 The `register` scene: where Done lands, and "Started" (finding 21; decision 6; W5a)

A **stand-in** for the venue's register at rest, inside the venue's shell (`here = "Home"`, crumb
`Home`). The console's real Home is designed elsewhere and this scene does not redraw it or claim to
be it: it carries a painted label, and its existence is a founder checkpoint (section 9, pack 2 item 2.1). It is built
only from parts this file already has: the words column, the register rows and the year.

`.counter.is-rest`: two columns on a desk (`grid-template-columns: minmax(0, 1fr) auto`), the words
and register on the left and `yearHTML()` on the right. From 768 to 1023 the columns stack: words,
register, year. Below 768 the order is words, year, register, and the year is W1's
`.year.is-compact`, which needs no envelope beside it.

The first child of the words column, in every state:
`<p class="lab reg-standin" data-stand-in>Stand-in · your register, at rest</p>` with
`.reg-standin { margin-bottom: 20px; padding-bottom: 12px; box-shadow: inset 0 -1px 0 var(--rule2); }`.
With `?nav=1` the study bar adds: `This page is a stand-in. The console's Home is not designed here.`

| Reached by | Kicker | Headline (`.h38`) | `.p17` | Top register row |
|---|---|---|---|---|
| `Done`, or `?scene=register&arrive=done` | `Your register` | `Marked as handed over.` | `Orla & Conor's plan stays as not started until they start it.` | Orla & Conor · Wedding 10 Jun 2028 · Not started · `Marked handed over · Today` |
| Take it back, or `?arrive=back` | `Your register` | `Taken back.` | `Orla & Conor's link and code no longer work. The square is back on your shelf.` | Orla & Conor · Wedding 10 Jun 2028 · Taken back · `Today` |
| `?scene=register&started=1` | `Your register` | `One plan started since you were last here.` | `Orla & Conor started theirs on Thursday 15 April.` | Orla & Conor · Wedding 10 Jun 2028 · Started · `15 Apr` |
| `?scene=register` | `Your register` | `Your plans.` | none | the session's newest plan, or Emma & Oisín |

Under the words: `<a class="btn-give is-48" href="?scene=give" data-go="give-another">Give a plan</a>`.
Then `regHTML()` with five rows on a desk and four on a phone: the session's plans, newest first, then
Emma & Oisín, Niamh & Ruairí, Clodagh & Marcus, Jenny & Cormac from the table in 4.1, with absolute
days. The row for the plan the page is about carries the indigo bar (`.rl.is-new`) and no "New" tag.

**The "Started" state.** This is the venue's next visit: Friday 16 April 2027. The top bar reads
`Friday 16 April 2027` and the rail's foot `As of 16 Apr 2027 · 09:15`.

- Counts: 17 started, 7 given and not started, 56 left, 24 of 80 given, the ring on square 25.
- The shelf follows T10 exactly: squares are in order of state, so the first 17 are white. No square
  carries a special mark. Whether the couple's own square should be the one that fills is a question
  for the founder, asked with the cover (pack 3 item 3.6).
- It shows the plan's state and the day, and nothing else. No time of day, nothing from inside the
  plan, no count of anything the couple did.
- **Never live, and never animated.** This state has no moment. It always loads still, by address
  and by `replay()`, which only repaints it. Nothing on any venue page changes while the venue is on
  it: after a scene settles, the page's content does not mutate until the venue acts.

**Arrivals.** Until the founder answers pack 2 item 2.2, `Done` and a take-back paint `register`
settled, with no animation: every element is at its end state in the first frame, and focus and the
live sentence are set at once (PLAN.md section 8, J11). Opened by address it is settled too. The
arrival below is a new row for the brief's time table. It is built, and it plays only on
`window.__gift.replay()`, for `arrive=done` and `arrive=back`, so that pack 2 can show it. On a yes,
one short W5a pass makes it play after `Done` and after a take-back, the limit key
`ven.registerStillMs` is added and the brief's table gains its row. On a no it is removed.

| At | What | Duration | Curve | States |
|---|---|---|---|---|
| 0 | Kicker, headline, sentence, button: opacity 0 to 1, translateY 8 px to 0 | 220 | ease | done, back |
| 80 | The top row: opacity 0 to 1, translateY -12 px to 0 | 360 | ease | done, back |
| 80 | Square 24's "given" outline: opacity 1 to 0 | 140 | ease | back |
| 80 | The ring arrives on square 24: opacity 0 to 1, scale 1.4 to 1 (the `::after`, as line 1484) | 360 | ease | back |
| 80 | 56 rolls to 57, and the legend, the "of 80 given" figure and the rail roll. Only changed digits. It is the roll W3 leaves on `mint`, with its numbers, run the other way: the new digit comes down from above and the old leaves downward | 220 | travel | back |

Still by 440. No square flies back: taking a plan back does not perform. Focus goes to `#head`. Live
region after `Done`: `You marked Orla & Conor's plan as handed over. It is in your register.`

### 4.11 Print: the paper is the envelope (finding 25; idea D; R15; W5b)

One A4 sheet, printed on one side, folded twice into a piece of 105 by 148.5 mm that is hinged at the
top. The front is the sealed envelope. Lifting it, as the couple lift the flap on screen, shows their
card above and the way in below. Nothing is cut, there are no crop marks, and no instructions are on
the paper.

**Folds.** Fold 1 is the long centre line (x = 105 mm): fold the left half behind, print outside.
Fold 2 is the short centre line (y = 148.5 mm): fold the top half behind, so the bottom right panel
faces out with the fold along its top.

**Panel map.** The sheet is portrait, seen from the printed side. Each panel is 105 by 148.5 mm.

| Panel | Place on the sheet | Printed | What the couple see |
|---|---|---|---|
| A · the outer face | bottom right | upright | The sealed envelope: the flap's two lines, the seal's square as an outline at the flap's tip, their names. The whole panel lifts like the flap |
| B · the card | bottom left | turned 180° | Above the hinge when A is lifted: the front of their card |
| C · the way in | top left | turned 180° | Below the hinge when A is lifted: the scan code, the code, how to start |
| D · the back | top right | turned 180° | The back of the folded piece: the wordmark only |

The map was re-derived by following each quadrant through both folds: after fold 1, B lies behind A
and C behind D; after fold 2, C and D pass behind, so A is the front, D the back, and B and C face
each other across the hinge. Opened, B sits directly above C in one tall column, as the liner sits
above the card when the envelope opens on screen. The builder still folds a sheet by hand before
writing any code (section 5).

**Margins.** The assumed unprintable margin of an ordinary office printer is 6 mm at the top and sides
and up to 14 mm at the bottom of the sheet. Rules: no ink within 8 mm of the top or side edges or
within 14 mm of the bottom edge; no ink within 8 mm of either fold, except the fold marks. Each panel's
content is centred in what is left, so a printer that shrinks the page to fit (about 94 to 97 per cent,
about the centre) still lands every panel inside its folds. Step 1 on screen therefore does not depend
on "actual size".

**Fold marks only.** Four ticks, each 5 mm long, 1 px, solid `#111111`: on x = 105 mm at y 8 to 13 and
y 278 to 283; on y = 148.5 mm at x 8 to 13 and x 197 to 202. Each carries `data-tick`. They lie on the
folds, so they all but vanish once it is folded. Delete `.crop` and every crop mark.

**Ink (R15).** Every text under 17 px on the sheet is `#111111` at full strength; no text on the sheet
is set in a tint. Every line that is not indigo is 1 px solid `#111111`. Indigo is used only as line,
2 px or more, so it reads in black and white. The QR and the code are `#111111` on `#ffffff`. Nothing
is a solid area larger than the QR.

**Panel A, the outer face.** Line work in flat lock fills, following W4's envelope construction.
Positions are in millimetres from the panel's top left.

- Two flap lines, 1 px `#111111`, from (10, 8) and from (95, 8) to the seal's outline. The tip is at
  (52.5, 60.9), the same 0.41 of the height as the screen's flap.
- The seal: `<i data-print-seal>` holding `sealHTML("w")` with the class `is-line` added. That is
  W4's outline form (its 4.3): a 2 px `#4f46e5` outline with **no fill**. It is 17 by 17 mm, centred
  on the tip; `[data-print-seal]` sets W4's four seal variables for a 17 mm seal, in the proportions
  `.seal-solo` uses (4.9). There is no second drawing of the seal: W5b sets its size and place and
  draws nothing of its own. This is the seal across the closing edge of the envelope as it is drawn.
  A printed square cannot bridge the paper's own free edge, because no office printer prints to the
  edge (section 9, pack 4 item 4.5).
- `GLENMARA HOUSE` in the flap, the label style at 11/16, `#111111`, centred, its baseline at 16.
- Under the seal, centred on 52.5: `For` (11/16 label) at 80, their names at 20/30 weight 600,
  `A private wedding plan` at 13/18, and the wordmark at 13/18 with its baseline at 126, all
  `#111111`. Names that need two lines wrap before the ampersand.

**Panel B, the card.** The front of the card at the M size (296 by 418 px, 78.3 by 110.6 mm), drawn
flat by `frontHTML` inside an `.obj.is-flat` (W4's flat fills: the seat is a hairline), with its 1 px
plate outline and a 3 px `#4f46e5` line under its foot for the painted edge. Centred in the panel's
safe area.

**Panel C, the way in.** A frame of the same size with the 2 px `#4f46e5` outline the baseline used
(589), holding, top to bottom: the wordmark; `For` over their names over `From Glenmara House`; the
QR at 132 px (34.9 mm) in `#111111` on `#ffffff` with `Scan with your phone's camera to open it.`
under it; a 1 px rule; `Or go to app.signalstudio.ie and type this code in Settings, under Access code:`
and the code in Geist Mono 20/30 `#111111`. **No length line** (decision 5): delete the foot at line
1635. This layout stands whatever cover the founder picks. If the picked cover changes the order of
these parts on screen, taking that order here is a separate, later change that W4 asks for; W5b does
not wait for it.

**Panel D, the back.** The wordmark at 13/18, `#111111`, centred, its baseline 14 mm above the panel's
foot as read. Nothing else.

**On screen** (`printHTML`, 1653):

| Part | Content |
|---|---|
| Kicker | `Print the card · Orla & Conor` |
| Headline | `Ready to print.` |
| `.p17` | `One sheet of A4 folds twice into its own envelope, with their card and the way in inside.` |
| Actions | `Print` (`.btn.is-solid.is-48`), `Back to their link and code` (`.btn.is-48`, `data-go="handover"`) |
| `.s13.q` | `It prints in black and white too.` |
| Steps | `01` `Print on plain A4.` · `02` `Fold it in half the long way, with the print on the outside.` · `03` `Fold it in half again, so the sealed envelope is on the front.` |
| View switch | a two-way control in the style of `.how`: `The sheet` and `Folded` |

The line about the plan's history is gone from this page (V12). Each step carries a small line
drawing beside its words (inline SVG, 72 by 96, 1 px `var(--rule2)` lines, the moving half in
`var(--fg)`): the flat sheet with its two fold lines, the sheet folded once, the finished piece.
`Folded` (`?view=folded`) shows, upright and at the sheet's scale, panel A on the left labelled
`Closed` and panels B over C on the right labelled `Opened`. The sheet itself stays in the page in
both views, hidden on screen in the folded view, so Print always prints the sheet.

`@media print`: keep the rules at 611 to 619. The sheet is laid out in millimetres in both media, the
panels placed absolutely, each with `data-panel`, panels B, C and D with `transform: rotate(180deg)`.
Line 616 forces `transform: none` on the wrappers only; make sure it does not reach the panels. One
page, always. `playPrint` is W3's and is not changed here.

**A couple's page that prints (R15).** Today a couple who print their page get a full sheet of ink or
white on white. Inside `@media print`, with no script:

- `.cp-page`, `.g-ink` and `.g-paper` grounds are `#ffffff`; `.cp-page` has `height: auto` and no
  minimum height; every text on a couple's page is `#111111`.
- W4's light, floor and contact layers and W2's glow are `display: none`.
- `.cp-page .obj` takes the declarations of `.obj.is-flat` (W4's flat fills), repeated in the print
  block with a comment that ties the two; the face that is showing is `#ffffff` with a 2 px `#4f46e5`
  outline and `#111111` text, as panel C is; every transform on the object and its parts is `none`,
  and the hidden face is `display: none`.
- Buttons print as 1 px `#111111` outlines with `#111111` text. One page.

**The test-print protocol.** The fold is not trusted, and the scene keeps the note
`The fold is a proposal until it has been test printed.` in the `?nav=1` bar, until a person has done
this and the results are in `gift/gift-h.notes.md`:

1. Three printers at least: a mono laser, a colour office printer, an inkjet. Plain 80 gsm A4.
2. Each printer twice: at actual size, and with "fit to page".
3. On every sheet: all four fold marks are present; nothing is clipped (check the flap lines' outer
   ends, the wordmark on D, the foot of A); the QR measures 30 mm or more across.
4. Fold on the marks. The envelope on A sits within 2 mm of centre; no line crosses a fold.
5. Scan the QR on the folded piece with two phones (one iPhone, one Android) from 25 cm. Both open
   exactly the link.
6. On the mono laser: the seal's outline is clearly visible and the code is easy to read.
7. Time one person who has not seen it before, from the printer's tray to the folded piece: 30
   seconds or less, using the three steps alone.

### 4.12 The `message` scene, and every boundary (finding 10; idea F; W5b)

**The scene.** A stand-in for the text thread on the couple's phone, showing the message from 4.7 and
the preview a messaging app would build for the link. It copies no real app: neutral shapes in lock
colours. The real preview comes from tags on the App's page; they are not built here and the notes
list them as a proposal.

```html
<div class="cp-page g-ink ms-page">
  <div class="su-band is-ink"><p class="lab" data-stand-in>Stand-in · a text message on their phone</p><p class="lab su-host">Preview · the App's to build</p></div>
  <main class="ms" aria-labelledby="head">
    <h1 class="sr" id="head" tabindex="-1" data-head>A text message from Glenmara House</h1>
    <header class="ms-top"><span class="ms-av" aria-hidden="true">G</span><div><p class="p15"><b>Glenmara House</b></p><p class="lab">Text message</p></div></header>
    <p class="lab ms-day">Today 10:42</p>
    <p class="ms-b"><span class="ms-s" data-proposal="message-1">[the sentence]</span> <span class="ms-link">https://app.signalstudio.ie/redeem/VENUE-RCNW6-GFTH8</span></p>
    <a class="ms-pv" href="?scene=redeem" data-go="open-link" aria-label="Open the link. A wedding plan from Glenmara House, app.signalstudio.ie">
      <span class="ms-img" role="img" aria-label="A sealed envelope">[objHTML: size "s", env "sealed", bare, no names]</span>
      <span class="ms-cap"><span class="ms-t" data-proposal="preview-title">A wedding plan from Glenmara House</span><span class="ms-d">app.signalstudio.ie</span></span>
    </a>
  </main>
</div>
```

| Part | Numbers |
|---|---|
| `.su-band.is-ink` | 44 px, `background-color: #1d1d20`, labels `rgba(255, 255, 255, 0.72)`. The right label is hidden under 768, as `.su-host` is today |
| `.ms` | `width: min(390px, 100%); margin: 0 auto`. At 768 and up it sits in a frame: 390 by 720, radius 24, `box-shadow: inset 0 0 0 1px var(--rule2)`, `background-color: #111111`, on a page of `#0f0f10`, 40 px under the band |
| `.ms-top` | 56 px, `padding: 0 16px`, `gap: 12px`; `.ms-av` 32 px, radius 999, `#1d1d20`, 15/20 weight 600 |
| `.ms-day` | centred, `margin: 16px 0 12px` |
| `.ms-b` | `margin: 0 16px; max-width: min(296px, calc(100% - 32px)); padding: 12px 14px; border-radius: 16px 16px 16px 4px; background-color: #1d1d20;` 16/24 `#ffffff`; `.ms-link` underlined 1 px `var(--rule2)`, `overflow-wrap: anywhere` |
| `.ms-pv` | `display: block; margin: 6px 16px 0; width: min(296px, calc(100% - 32px)); border-radius: 16px; overflow: hidden; background-color: #161618; box-shadow: inset 0 0 0 1px var(--rule)`; the file's 2 px focus ring |
| `.ms-img` | 296 by 156 (at 320 wide: 288 by 156), `position: relative; overflow: hidden; background-color: #111111`. The S envelope (216 by 306, flap depth 126) is placed at `left: calc(50% - 108px); top: -48px`, so its seal sits at the exact centre of the image |
| `.ms-cap` | `padding: 10px 14px 12px`; `.ms-t` 15/20 weight 600 `#ffffff`; `.ms-d` 13/18 `var(--fg3)`, each on its own line |

- The preview's image is a blank sealed envelope and its seal: `bare` is the option agreed with W4
  that prints nothing on the flap or the body. **No names, no initials and no code are in the image,
  the title or any attribute.**
- The title names the venue, which depends on the page being allowed to read the venue's name before
  sign-in (P2 in the brief). `?preview=generic` draws the title `A wedding plan for you` for the case
  where it may not. Both carry `data-proposal="preview-title"`.
- The link in the bubble is text. It is not an anchor and its address is in no attribute.
- Pressing the preview opens `redeem` in its first, sealed frame (W2's), with no bespoke transition:
  a phone's own app switch is not ours to draw.
- `?msg=2` and `?msg=3` use the other sentences. The scene has no moment: it opens settled, and
  `replay()` repaints it.
- Title: `A text message · Signal Studio`. It uses W1's `--vh` rule. With the default sentence it
  fits 390 by 844, 390 by 664 and 360 by 640 with nothing below the fold (estimated height 534). With
  `msg=3` it may scroll at the two shorter sizes, and that is allowed.

**Proposed preview tags** (for the App, in the notes only): title `A wedding plan from Glenmara House`
or `A wedding plan for you`; site name `Signal Studio`; one generic image of the sealed envelope on
ink, the same file for every plan; no description that names a person.

**The boundaries (idea F).** The last frame of each surface is the first frame of the next: the same
object, in the same state.

| From | To | What is the same | Owner of the second frame |
|---|---|---|---|
| `mint`, sealed | `handover` | The sealed envelope, whole, its seal on it (4.7) | W5a |
| `handover` | `message` | The sentence and the link, character for character | W5b |
| `message` preview | `redeem`, first frame | A sealed envelope, nothing out of it, the seal on the centre line. The check is that `__gift.scene === "redeem"` and W2's sealed state holds | W2 |
| `email` image, last frame | `redeem`, first frame | The same | W2 |
| printed piece, closed | `redeem`, first frame | The same, in line | W2 |
| `redeem`, started | sign-up still | The square, whole, in the box marked `data-su-seal` | W3 for the motion, W5b for the still |
| sign-up still | `home` | The square travels from its box in one to its place in the other; at no time are two squares painted | W5b |
| `home` | `register`, started | The plan reads as started on the venue's shelf, on its next visit | W5a |

### 4.13 The email, which stays switched off (finding 11; C-13, CR-11, R17, CN-10, R14, MO-12; W5b)

T6 and T7 hold in full. Nothing on the venue's side changes: email is still shown as unavailable.

**The image is the link.** Wrap the image in the same bare link as the button:
`<a href="{LINK}" data-email-image-link style="display:block">` around `[data-email-image]`. Its
accessible name is the image's label. The click handler at 2065 already sends any link in the email
body to `redeem`.

**Drawn for a phone first.** A mail app shows one image scaled to the screen, so the drawing is made
at 600 wide and must hold at 0.65. Everything inside is sized so that nothing falls under 11 px and
the seal is 56 px or more at 390.

| Part | In the 600 px drawing | At 390 |
|---|---|---|
| Cell | 600 by 480, `#111111`. Delete the four `.ring` elements and lines 677 to 681 | 390 by 312 |
| Envelope | `objHTML({ size: "mail", env: "sealed", bare: true })` inside `.obj.is-flat.is-mail`, with no card and no liner. Placed at `left: 36px; top: 24px`; the cell crops its lower part | 343 wide |
| Seal | 88, its centre at (300, 329) | 57.2 |
| Names | 28/36 weight 600 `#111111`, centred, top at 392 | 18.2 px |
| One line | `A private wedding plan from Glenmara House`, 20/30 `#111111`, centred, top at 432 | 13 px |
| Removed from the image | the flap's print, `For`, the wordmark (they are live text in the email) | |
| Flap | one edge line; no shadow strip (W4's flat form draws no bands) | |

The mail size is W4's XL scaled by 1.375 and takes one row in W4's `OBJ` table:
`mail: { ew: 528, eh: 745, fd: 305, sl: 88, slr: 16, sli: 8, sir: 8, er: 2, thr: 55, sm: 19, tip: 18 }`.
It has no card, so it has no `cw`, `ch`, `ci`, `fp` or `li`. The two lines of text are placed by the
cell, over the envelope's body; the envelope component prints nothing.

Alt text: `A sealed envelope for Orla & Conor: a private wedding plan from Glenmara House.`
`fitEmailImage` (1706) uses 480 for the height.

**The beat is this spec's** (PLAN.md section 8, J20). `playEmail` is W5b's, and W3 touches none of it.
It plays once per view, and its last frame equals its first. Every animation has two keyframes and a
ladder duration, so the email needs no name on the list of sampled paths.

| At | What | Duration | Curve |
|---|---|---|---|
| 140 | The seal (`.seal`) lifts: `none` to `translateY(-20px) scale(1.12)` | 220 | ease |
| 580 | It returns: `translateY(-20px) scale(1.12)` to `none`, filled forwards | 220 | ease |
| 700 | The envelope gives: `.o-arr` scale 1 to 0.992 | 80 | travel |
| 780 | The envelope comes back: 0.992 to 1 | 360 | ease |

The beat has ended by 1140, inside the moment's 1400. The baseline's ring (`.ping`) is not animated,
the overshoot in the baseline's return is gone, and the flat form draws no shadow layers, so
`.seal-sh` is not animated. The 20 px is in the 600 px drawing: at 390 the seal's top edge travels
13 px, over the gate's floor of 10 (`email.sealMinTravelPx`, the one key for this figure). It is the
same lift the couple make on the page, so the email promises the page. With reduced motion,
`?frame=first`, images off and text there is no motion, as today.

**The button's focus ring (R14).** `.mailpage { --fg: #111111; }` and `.mailpage.is-dark { --fg: #ffffff; }`.
`.mailpage` reads `--fg` nowhere else, so nothing but the ring changes.

**The body, in this order:** the image; `Orla & Conor,`; the heading `Glenmara House has given you a private wedding plan.`;
the button; `It opens app.signalstudio.ie.`; then the paragraph `A place in Signal Studio to plan your wedding together, from the first list to the last song. Open it whenever you are ready.`;
then the code block, the privacy sentence and the footer, all unchanged. Moving the button above the
paragraph brings its foot within 520 px of the top of the message at 390.

**The button's label is proposed and waits on the founder:** `Open your plan`, in place of
`Start your plan`. The page now has its own "Open it" and its own "Start your plan", so the email
opens and the page starts: one start, not three. The preheader follows: `A private plan for your wedding, from Glenmara House. Open it whenever you are ready.`
The button and the preheader carry `data-proposal="email-open"`. The subject is unchanged, except in the one case below.
`?btn=start` renders the brief's original label, preheader and paragraph for the founder to compare.

**The page's heading against the email (END-05; PLAN.md section 8, J13).** END-05 is W5b's and is met
on the email's side: the email's subject and its heading must each differ from the `h1` of `redeem`,
opened, whichever heading the founder picked at pack 1 item 1.4. The email's heading already differs
from both forms of the page's heading. The subject differs from W2's new heading, so it stays as it
is if that heading stands. If the baseline's heading stands after pack 1 item 1.4, the subject would
be the same sentence, so the subject becomes the proposal `email-subject` (PLAN.md section 8, J34):
`Your wedding plan from Glenmara House`. The element that draws the subject in the study carries
`data-proposal="email-subject"`, `gate/proposals.json` holds an entry of the same id, and it is shown
to the founder with pack 4 item 4.2. END-05 is then met under either heading.

**The plain-text part, fixed** (C-13). The link is the third block, and the first 120 characters hold
neither the link nor the code:

```
Orla & Conor,

Glenmara House has given you a private wedding plan in Signal Studio,
a place to plan your wedding together. Open it whenever you are ready.

Open your plan:
https://app.signalstudio.ie/redeem/VENUE-RCNW6-GFTH8

If the link does not work, make an account at app.signalstudio.ie
and type this code in Settings, under Access code:
VENUE-RCNW6-GFTH8

Glenmara House sees your names, your wedding date and the day you
start, and nothing you plan inside it.

You received this because Glenmara House gave you a plan in
Signal Studio. Questions go to hello@signalstudio.ie.
```

### 4.14 The phone's turn control (C-12)

W5 adds no turn control and changes no string on the couple's page. W1's `.cp-turn` (its 4.4) is the
phone's one turn control, and its words are W4's. Section 7 carries one row that guards it.

### 4.15 Reduced motion, keyboard, screen reader, no names, long names

**Reduced motion** (no `html.anim`): every table above becomes opacity fades of at most 220 through
`fade()`. The handover press: the four groups fade in; the envelope does not move. `register`
arrivals (on `replay()`, 4.10): the words, the row and the changed figures fade in; nothing rolls.
`home` (where its arrival is built, 4.9): the card, the
square, the lines and "Add your partner" fade in together; the square does not travel. The email
plays nothing. The take-back confirmation fades in over 140.

**Keyboard.**

| Page | Tab order | Keys |
|---|---|---|
| Give | names, date, how, button | Enter submits; the stopped press (4.4) moves focus to the date |
| Give, edit | names, date, Save the change, Keep it as it was | Enter saves |
| Mint | Show the link and code, Give another, Change their names or date, Take it back | |
| Handover, sealed | Show the link and code, Change their names or date, Take it back | |
| Handover, shown | Copy a message, Copy link, Copy code, Show to the couple, Print the card, Done, Give another, Change their names or date, Take it back | |
| Confirmation | Keep it, Take it back | Escape is "Keep it"; focus returns to "Take it back" |
| Show view | Close | Escape closes, as today |
| Register | Give a plan | |
| Print | Print, Back to their link and code, The sheet, Folded | |
| Message | the preview | Enter opens the page |
| Sign-up still | none: it is a stand-in | |
| Home | none: it is a stand-in | |

With `?nav=1` the study bar's entries come first on every page, as today.

Every new scene, and every scene W5 rebuilds (`handover`, `print`), has one `main` that holds its one
`h1`. Every move inside the page (the press, Done, a take-back, Change and Save, back from print, the
still to `home`) sets `document.title` to what a direct load of that state would set, and leaves focus
on the heading or a control, never on `body`.

Focus after each move: `Done` and a take-back, `#head` of `register`; the press, Copy a message;
Change, the names field; Save, `#head` of the page returned to; back from print, `#head`.

**The live region** speaks once per act:

| Act | Sentence |
|---|---|
| A duplicate appears | `Clodagh & Marcus already have a plan from you.` |
| The stopped press | `That date can't be read. Fix it, or press again to make their plan without a date.` |
| The give | `Plan made for {names}. {left} plans left this year.` |
| The press | `Their link and code are showing. The time is noted.` |
| Copy a message | `Message copied, with their link.` |
| Done | `You marked {names}'s plan as handed over. It is in your register.` |
| Take it back, asked | `Take back the plan for {names}? Their link and code stop working at once.` |
| Take it back, done | `Taken back. {names}'s link and code no longer work. {left} plans left this year.` |
| Save the change | `Changed to {names}. Their link and code are the same.` |

No live sentence holds the code or the link.

**`?names=0`** applies to couple pages only. `home`: 4.9. `message`: the preview never holds names in
either form, and the bubble always holds them, because the venue typed them and is sending them to the
couple themselves. The print's panels A, B and C carry the names the venue typed; with `?names=0` they
take the card's and the envelope's no-names forms.

**Long names** (4.5's two test labels): the headlines follow 4.5. The message row wraps freely. The
register row keeps its ellipsis. Print panel A wraps before the ampersand; panels B and C follow the
card's own fit rule (`fitObjects`). The confirmation and the register sentences wrap; nothing is cut.

## 5. Build notes for Opus 5.5

Build in five passes, in this order. Passes 1 and 2 are W5a (PLAN.md section 5, step 7) and are run
at `--stage=W5a`. Passes 3 to 5 are W5b (step 15) and are run at `--stage=W5b`, then `--stage=all`.
After each pass run the gate and stop for review. Do not start the next pass on a red gate.

Each step is one reviewable change. The builder commits nothing and pushes nothing; the reviewer
(Fable 5.2) commits the pass as one commit once the gate is green. Red-first proof uses
`--rev=<the commit the pass started from>`. The builder may change `gift/gift-h.html`, W5's own rows
in `gift/gate/` by W0's procedure, the exploration copy named in 4.9, and W5's own section of
`gift/gift-h.notes.md`. It never edits `gift/GIFT-BRIEF.md`, `gift/shoot-gift.mjs`,
`gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`: the reviewer makes those edits
(PLAN.md section 6).

**W5a, pass 1 · numbers, the form, the register, corrections** (4.1 to 4.6, 4.10)

1. Add `CLOCK`, `today()`, `REGISTER`, `S`, `tally()`, `counts()`. Give `seatKinds`, `shelfHTML`,
   `figSwap`, `legendHTML`, `numeralHTML`, `yearHTML`, `shellHTML`, `regHTML` their count arguments,
   in their desk forms and in W1's compact forms. With an empty session every existing state must
   render the same pixels as before this step, except the strings changed in 4.1 and 4.2 and the legend's
   two new entries. Check that
   first, before anything else.
2. Rewrite `parseDay`; add `dupKey`; wire the hint states, `data-kind`, the pause timer, the stopped
   press.
3. Build `.nm-keep`, `.give-head` and `fitHead()` with its three steps (4.5); add `fitHand()`.
4. The `register` scene with its stand-in label, its aliases, and its two arrivals, which play only
   on `replay()` until the founder answers pack 2 item 2.2 (4.10).
5. The `.fix` row in its four places, edit mode, the confirmation, the take-back.

**W5a, pass 2 · handover, the kit, the view turned to the couple** (4.7, 4.8)

6. The sealed envelope on handover in both states; the new kit; the finish row; `playPress` inside
   360. In the same pass, re-point the gate's role `kit-first` to `[data-copy="message"]` (section 7,
   "Retired or superseded").
7. `data-copy="message"`, the three sentences, `?msg=2`, `?msg=3`, `data-proposal` and the three
   entries in `gift/gate/proposals.json`.
8. The show view's changes. Back from print (line 2076).

**W5b, pass 3 · the message, the sign-up still, `home`** (4.9, 4.12)

9. `.seal-solo`. The sign-up still, with the square carrying `data-su-seal` outside every
   `[data-su-in]` group, so that W3's hand-off finds it (4.9). Re-run W3-39.
10. The `home` scene, settled, with no moment. Then the exploration copy `gift/explore/w5-home.html`
    with the arrival, on W3's `sampled("seal-in", …)` (4.9). The gate runs on that copy with
    `--stage=W5b` under `--file` (PLAN.md section 8, J32).
11. The `message` scene and the envelope's `bare` option.

**W5b, pass 4 · the email** (4.13)

12. The image link, the mail-size drawing, the beat of 4.13 in `playEmail`, the order, the
    text, the focus ring, `?btn=start`.

**W5b, pass 5 · the fold and print** (4.11)

13. Fold a sheet of paper by hand first. Write A, B, C, D on a blank A4 in the places the panel map
    gives, each the way up the map says, fold it as the two steps say, and confirm: A is on the front
    and upright; lifting A from its foot shows B above the fold and C below it, both upright; D is on
    the back. If any of that fails, stop and report. Do not adjust the map yourself.
14. Build the sheet in millimetres, the four panels, the fold marks, the on-screen words, the three
    step drawings, the folded view. Delete the crop marks, the sheet note, the sheet foot and the
    length line. Then the print block for a couple's page.

**W5b, the short last pass** (PLAN.md section 5, step 15)

15. Whatever the test prints show. It is briefed after the prints exist, and it changes only the
    sheet and its on-screen page.

**Sketches, where the approach is not obvious**

The numeral, one cell per digit, rolling only what changed:

```js
function numeralHTML(from, to) {
  var a = String(from), b = String(to);
  while (a.length < b.length) a = " " + a;
  while (b.length < a.length) b = " " + b;
  var cells = "";
  for (var i = 0; i < b.length; i++) {
    cells += a[i] === b[i]
      ? '<span class="dg"><span>' + b[i].trim() + "</span></span>"
      : '<span class="dg" data-roll><span class="d-old" data-old>' + a[i].trim() + "</span><span data-new>" + b[i].trim() + "</span></span>";
  }
  return '<p class="numeral"><span aria-hidden="true" style="display:contents">' + cells + '<i class="stop"></i></span><span class="sr">' + to + " plans left</span></p>";
}
```

Keep whatever W1 did to the old digit so that no text sits in the page at an opacity under 0.05 once
the roll has settled.

The press: which case applies (4.7).

```js
var ob = $("#card"), before = ob ? ob.getBoundingClientRect() : null;   // before the paint
paint(handHTML(true)); focusFirstCopy();
var now = $("#card").getBoundingClientRect();
var same = before && ["left", "top", "width", "height"].every(function (k) { return Math.abs(before[k] - now[k]) <= 1; });
// same: the give, 80 then 220.  otherwise: fade the new envelope in over 140.  Never a translate.
```

The square's move in `home`, on W3's helpers (in the exploration copy until the founder answers pack
4 item 4.4). The signature is `sampled(name, el, d, delay, fn, o)` and the name is `seal-in`:

```js
var to = sq.getBoundingClientRect(), dx = from.left - to.left, dy = from.top - to.top;   // from: [data-su-seal] on the still
if (Math.hypot(dx, dy) <= 334) {
  sampled("seal-in", sq, 560, 140, function (tau) { var u = 1 - sm5(tau); return { transform: "translate(" + dx * u + "px, " + dy * u + "px)" }; }, o);   // o: W3's options, as its 4.1 gives them
}
// over 334, or no origin: the short drop of 4.9. The scale lives on the .seal inside, so the two never fight.
```

The date marks, without flicker:

```js
var dateT;
function dateInput() {
  renderHintNeutralOrRead();                 // live: the read day, or "Write it like 10 June 2028."
  clearTimeout(dateT);
  dateT = setTimeout(applyDateMarks, 500);   // past, no year, not read
}
// also call applyDateMarks() on blur and at the top of the submit handler
```

**The traps**

1. **`parseDay` now has four results.** `cardDate()` (1338) and `wed()` (1385) test `p ? … : …`. The
   string `"year"` is truthy. Test for an object. Tell: type `10 June` and press Enter twice; the
   register must say "No wedding date yet", not "undefined".
2. **The past check must use `today()`,** never `new Date()` without arguments. Tell: the gate passes
   on any day it is run.
3. **Half-typed dates.** `10 June 20` reads as 2020. The past mark may only apply after the pause, a
   blur or a submit. Tell: type `10 June 2028` one key at a time at 60 ms a key; the hint never shows
   "That day has passed".
4. **The sealed state holds no code.** Build the shown markup only after the press. Do not render it
   hidden. Tell: in `?scene=handover&press=0`, search the page's text and every attribute for `RCNW6`
   and `GFTH8`.
5. **The message is assembled when it is copied.** Never put it, or the link, in a `data-` attribute,
   an `aria-label`, a `title` or a `value`. The preview's `href` is a study address, not the link.
6. **Nothing after the link.** No full stop, no line break. Tell: the clipboard ends with `GFTH8`.
7. **Every animation goes through `A()`, `fade()` or W3's `sampled()`.** W5's one sampled path is
   `seal-in`, and `sampled()` throws on a name off W3's list. `A()` throws on a duration
   off the ladder, and only animations it returns settle on a press. Do not call `el.animate`
   directly for a moment, and add no CSS transition.
8. **An empty session must look like the baseline.** `?scene=mint` still rolls 57 to 56 and moves the
   ring from 24 to 25. Tell: W0's contact assertions still pass unchanged.
9. **The seal is absolute on a flap.** `sealHTML("w")` dropped into a row lands on the row's corner,
   or outside it. It goes inside `.seal-solo`, or inside `[data-print-seal]` on print panel A (4.11),
   and nowhere else outside an envelope. Do not wrap it in
   an `.obj`: `fitObjects` would scale it and reserve 200 by 284 for it.
10. **`@media print` line 616 forces `transform: none`.** It names wrappers. Keep the panels out of
    that list or B, C and D print the wrong way up. In the folded view the sheet is hidden on screen
    only; a rule that hides it in print prints a blank page. The couple's print block sets
    `transform: none` on the object only under `.cp-page`.
11. **The fold is at the true centre of the paper.** The sheet's box is 296 mm tall to stay on one
    page; panels are placed from the top in millimetres, the second row at 148.5.
12. **The email's link is a block inside a table cell.** No flex, grid or positioning outside the
    image (T7). The body now holds two links with one address; any existing count of one must become
    two with equal `href`.
13. **`SCENES` gates the address.** A scene missing from `SCENES`, `TITLES`, `sceneHTML` or W2's
    couple-scene list falls back to `give` or gets an undefined title, silently.
14. **The address never holds names.** `history.replaceState` writes `?scene=…` and the flags in
    section 6 only. The duplicate state cannot be reached by address for this reason; the gate types.
15. **The resize handler (2098) repaints.** It must repaint the state it is in: sealed or shown,
    confirmation open or not, edit mode with what was typed.
16. **One square at a time.** On the still and on `home` exactly one seal is painted. When the
    arrival in `home` starts, the still is already gone: measure its square, then paint.
17. **The duplicate line uses the register's spelling,** with its accents, not what was typed.
18. **Words.** Never "seat", "valid", "invalid", "sent", "delivered" for a hand-over, or any word T2
    bans, in anything a person can read or hear. "Not delivered" is the one existing label and names
    the plan whose email failed. Class names and `aria-invalid` are fine. Mono labels end with no
    full stop and hold at most seven words between middle dots.
19. **No `position: fixed`, no modal.** The confirmation is in the flow and disables nothing.
20. **After a take-back the next give is plan 24 again.** `no` comes from `tally()`, not from a counter.
21. **The "Started" state has no animation.** Not on load, not on `replay()`. Nothing on a venue page
    changes after it settles.
22. **The press has no travel.** Do not move the envelope between `mint` and `handover`; 360 does not
    allow it.
23. **No new moment plays by itself.** Until the founder says yes, `register` plays its arrival only
    on `replay()`, and `gift/gift-h.html` holds no arrival for `home` at all (4.9, 4.10).

Also in this workstream: list in the pass report the stills, moments, states and sizes the
presentation needs (the aliases of section 6, at the sizes of section 7's frames). Do not edit
`gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`: Fable 5.2
applies the list as W6 after the pass is accepted, as PLAN.md section 13 tables it. Add to W5's own
section of `gift/gift-h.notes.md` the study's one-code limit, the proposals in section 9, the proposed
preview tags, the motion verdicts for the new moments (the press: restrained; `register`: restrained;
`home`: animate; the email: one beat, W5b's), and their reduced forms.

## 6. API

Everything here is additive. Nothing in the baseline's address or script API changes meaning. W2 owns
`window.__gift.open()`, `openState` and `?opened=1`; W3 owns `press()` and `at()` for its moments; W4
owns `sealSeat()`. W5 does not touch them.

**Scenes added** (to `SCENES`, `TITLES`, `NAV`, `sceneHTML`): `register` (W5a), `message` and `home`
(W5b). `message` and `home` join W2's couple-scene list `COUPLE` (no venue shell; PLAN.md section 8,
J31, and `message` has no moment); `register` is a venue page.
`NAV` gains, in journey order: `["register", "Register"]` after `handover`, `["message", "Message"]`
before `email`, `["home", "Inside"]` after `start`.

**Titles** (`TITLES`): `register` is `Your register · Glenmara House`; `give` in edit mode is
`Change their names or date · Glenmara House`; `message` is `A text message · Signal Studio`; `home`
is `Your wedding plan · Signal Studio`. `handover` keeps one title in both of its states.

**Address parameters**

| Parameter | On | Meaning | Part |
|---|---|---|---|
| `gives=1` | `give`, `register` | The sitting already holds one plan (Orla & Conor, handed over). The give form is about plan 25 | a |
| `press=0` | `handover` | The sealed state, before the press | a |
| `edit=1` | `give` | Edit mode for the sitting's current plan | a |
| `confirm=back` | `mint`, `handover` (with or without `press=0`) | The take-back confirmation is open | a |
| `arrive=done`, `arrive=back` | `register` | The state after Done, or after a take-back, settled | a |
| `started=1` | `register` | The next visit, 16 April 2027, with the plan started on 15 April | a |
| `msg=2`, `msg=3` | `handover`, `message` | The second or third proposed sentence | a, b |
| `preview=generic` | `message` | The preview title that does not name the venue | b |
| `view=folded` | `print` | The folded view | b |
| `btn=start` | `email` | The brief's original button label, preheader and paragraph | b |
| `names=0` | `home`, `print` (and `message`, where it changes nothing) | As on the couple's page today | b |

No parameter carries a name, a date or a code. `history.replaceState` writes only the scene and these.

**Aliases for `?state=`** (the builder adds them to `ALIAS` and to the gate's state list, and lists
them in its report; Fable 5.2 adds them to `STILLS` in `gift/shoot-gift.mjs` and to `states` in
`gift/audit-h/elevate.config.json`, as W6):

| State | Resolves to | Part |
|---|---|---|
| `handover-sealed` | `scene=handover&press=0` | a |
| `handover-confirm` | `scene=handover&confirm=back` | a |
| `give-second` | `scene=give&gives=1` | a |
| `give-edit` | `scene=give&edit=1` | a |
| `register` | `scene=register` | a |
| `register-done` | `scene=register&arrive=done` | a |
| `register-back` | `scene=register&arrive=back` | a |
| `register-started` | `scene=register&started=1` | a |
| `message` | `scene=message` | b |
| `message-generic` | `scene=message&preview=generic` | b |
| `home` | `scene=home` | b |
| `home-nonames` | `scene=home&names=0` | b |
| `print-folded` | `scene=print&view=folded` | b |
| `email-start` | `scene=email&btn=start` | b |

**Script**

| Name | Returns or does | Part |
|---|---|---|
| `window.__gift.session()` | A fresh copy: `{ given, waiting, started, left, reg, ring, plans: [{ names, wedding, no, state }] }`. It never holds the code or the link | a |
| `window.__gift.reset()` | Empties the sitting and repaints the current scene | a |
| `window.__gift.readDay(text)` | `parseDay`'s result: `null`, `false`, `"year"` or `{ y, m, d, wd }`. For the gate's date table | a |
| `window.__gift.sameCouple(a, b)` | `dupKey(a) === dupKey(b)`. For the gate's matching table | a |
| `window.__gift.scenes` | Ten after W5a, twelve after W5b | a, b |

`replay()`, `settle()` and `at(ms)` work on the new moments (the press, and the two `register`
arrivals, which play only on `replay()` until the founder answers pack 2 item 2.2) exactly as they
work on the old ones. `replay()` on `register&started=1`, on `message`, on `print` and on `home`
repaints and plays nothing. The `home` arrival exists only in the exploration copy until the founder
answers pack 4 item 4.4 (4.9), and there `replay()` plays it. None of them returns the code.

**Markup hooks**

| Hook | On | Part |
|---|---|---|
| `data-copy="message"` | The new copy button. `link` and `code` are unchanged | a |
| `data-act="done"`, `"change"`, `"take-back"`, `"keep"`, `"take-back-yes"`, `"keep-names"` | The finish row, the `.fix` row, the confirmation, edit mode | a |
| `data-press` | Unchanged in name; on the sealed state's button on `handover` as well as on `mint` | a |
| `data-k` | The four groups that arrive on the press | a |
| `data-confirm` | The confirmation | a |
| `data-kind="unread"`, `"past"` | On `#wedding-echo` (4.4). No year counts as unread. Build state: no gate row passes or fails on it alone | a |
| `data-handed="true"` | On the register row of a plan marked handed over. Build state: no gate row passes or fails on it alone | a |
| `data-stand-in` | The painted stand-in label on `register`, `home` and `message` | a, b |
| `data-proposal` | `message-1`, `message-2`, `message-3` on the sentence in the kit and in the bubble; `email-open` on the email's button and preheader; `preview-title` on `.ms-t`; `email-subject` on the element that draws the email's subject, only if the baseline's heading stood at pack 1 item 1.4 (4.13). Each id has an entry in `gift/gate/proposals.json` | a, b |
| `data-go="open-link"` | The message preview | b |
| `data-su-seal` | The square's box on the sign-up still. W3's name (its 4.8); W5b moves it to its own square, outside every `[data-su-in]` group (4.9) | b |
| `data-hm`, `data-hm-card`, `data-hm-sq`, `data-hm-w`, `data-hm-first` | `home` and its arrival | b |
| `data-panel="A"`, `"B"`, `"C"`, `"D"`; `data-tick`; `data-print-seal` | The four print panels; the four fold marks; the seal's outline on panel A | b |
| `data-email-image-link` | The link around the email's image | b |

**Shared pieces W5 adds to W4's components:** the envelope option `bare` (nothing printed on the flap
or the body), and the flat mail size `.obj.is-mail` with its row in `OBJ` (4.13). W4's spec already
names both as W5's. If W4 has built either under another name, use W4's and say so in the notes.

## 7. Acceptance

Every check here runs in W0's gate (`gift/check-gift.mjs`), with W0's statuses, measuring library,
roles and sizes. W5 does not keep a second catalogue: each row below either **extends** a row W0
already holds, or is **new**, with an id that W0 fixes and the pass brief gives. No builder picks an id. W0
section 7 and 7.1 are the only id table, and the glossary's "new ids" rows point to it (PLAN.md section 8,
J28). The new ids named so far are VEN-22 (W5-17), END-08 (W5-19), END-09 (W5-22) and END-10 (W5-23),
and END-02, END-04 and QR-01 each carry an `a` and a `b` clause by the Part column below (J28). Where a row extends a
W0 row, the W0 id and the value in `gift/gate/limits.json` govern; the row here adds what W5's design
makes checkable. The ids `W5-01` to `W5-38` are working names for this spec only. The **Part** column
is the row's stage in `gate/stages.json`: a is `W5a` and b is `W5b`. A row marked a, b is due at `W5a`
for the scenes W5a builds and at `W5b` for the rest.

"Visible" and "exposed" are W0's words: rendered text, and rendered text plus every attribute. LINK
is `https://app.signalstudio.ie/redeem/VENUE-RCNW6-GFTH8`. Sizes are W0's nine (1440 by 900, 1280 by
800, 1024 by 768, 768 by 1024, 390 by 844, 390 by 664, 360 by 640, 375 by 553, 320 by 640); "desk and
phone" means 1440 by 900 and 390 by 844; "every phone size" means the four phone sizes and 320 by 640.

**Baseline column.** What the row reads at `89742348`: `fail`, `absent` (the thing it measures is not
there yet) or `pass` (a protection that must stay green through the build). A row is done when it is
`pass` at the end of its part, at `--stage=W5a` or `--stage=W5b`.

### Gate wiring

**Roles** (`gift/gate/selectors.json`). W0 already names the first nine; W5 gives them selectors and
adds the rest, by W0's procedure, in the pass that adds the markup. W0 and W3 hold `su-seal`
(`[data-su-seal]`) for the square on the sign-up still, and W5 adds no second role for it.

| Role | Selector | Part |
|---|---|---|
| `fix-names` | `[data-act="change"]` | a |
| `take-back` | `[data-act="take-back"]` | a |
| `done` | `[data-act="done"]` | a |
| `call-line` | `.call` | a |
| `dup-note` | `#names-dup` | a |
| `date-note` | `#wedding-echo` | a |
| `copy-message` | `[data-copy="message"]` (W0's) | a |
| `kit-first` | `[data-copy="message"]` from pass 2; `[data-copy="code"]` until then (W0's role, re-pointed by W5a) | a |
| `print-seal` | `[data-print-seal]` | b |
| `back-to-plan` | `[data-go="handover"]` | a |
| `confirm`, `confirm-keep`, `confirm-yes` | `[data-confirm]`, `[data-act="keep"]`, `[data-act="take-back-yes"]` | a |
| `kit-groups` | `[data-kit] [data-k], .kit-more[data-k], .kit-tail[data-k]` | a |
| `message-text` | `.msg-txt, .ms-s` | a, b |
| `stand-in-label` | `[data-stand-in]` | a, b |
| `show-url` | `.show-url` | a |
| `preview` | `.ms-pv` | b |
| `home-square` | `[data-hm-sq]` | b |
| `panels`, `ticks` | `[data-panel]`, `[data-tick]` | b |
| `email-image-link` | `[data-email-image-link]` | b |

**Proposals** (`gift/gate/proposals.json`). W5 adds one entry for each `data-proposal` id, with status
`proposed`, in the pass that adds the element: `message-1`, `message-2` and `message-3` (W5a);
`email-open` and `preview-title` (W5b), and `email-subject` (W5b) if the baseline's heading stood at pack 1 item 1.4 (4.13; PLAN.md section 8, J34). COPY-10 fails if an element has no entry or an entry has no
element. An approved sentence loses the attribute and moves to `gate/copy-lock.json` in the commit
the reviewer makes for it.

**Preconditions for `absent`.** A W5a row is `absent` until `register` is in `__gift.scenes` (for rows
on that scene), or until `handover&press=0` paints a `[data-press]` (for rows on the sealed state). A
W5b row is `absent` until its scene is in `__gift.scenes`, or its role resolves.

**Asked of W0** (each a change to W0's own files. W0 owns every id, every role and every key name.
The W5 builder changes only W5's own rows, by W0's procedure, and the reviewer makes or accepts the
rest when it commits the pass):

| What | Why |
|---|---|
| The state list gains `register` and its three states, and the fourteen aliases of section 6 | G0-07 fails on any scene the gate does not know |
| END-04 also runs on `register`: one `main`, one `h1`, a painted `stand-in-label`, no code | The scene is a stand-in and must say so |
| END-02, END-04 and QR-01 are each split into an `a` clause (stage `W5a`: END-02.a on Copy a message, END-04.a on `register`, QR-01.a in the show view) and a `b` clause (stage `W5b`: END-02.b on `message`, END-04.b on `home`, QR-01.b on print), by this spec's Part column (PLAN.md section 8, J28) | Each row is used by both parts; unsplit, the W5a half would read "later" at `--stage=W5a` |
| PH-01 drops `home` | PH-01 measures the start button, and `home` has none. W5-21's fold rule replaces it there |
| VEN-12 reads the control through `back-to-plan`, whatever its label | The label is `Back to their link and code` |
| MOT-14 is unchanged. W5a re-points the role `kit-first` to `[data-copy="message"]` in `gate/selectors.json` | A KEEP row is neither reworded nor retired. The first copy control is now Copy a message |
| END-06 names W2 as owner. END-05 stays W5b's and is met on the email's side | The page's headline is W2's. W5b owns the email's side (END-01, END-05; PLAN.md section 8, J13) |
| `words.json` `names` is seeded from the labels in `../fixture.js`, and gains the weekday and month names, full and short, and `A4` | The register, the duplicate line and the date hint paint them |
| `limits.json` gains: `ven.buttonShiftPx: 1`, `ven.doneFoldPx: 16`, `end.homeChordMaxPx: 334`, `print.clearTopSideMm: 8`, `print.clearBottomMm: 14`, `print.clearFoldMm: 8`, `print.qrMinShowDeskPx: 240`. The press uses W0's `budget.pressMaxMs` (360) and no key of W5's. `ven.registerStillMs: 440` is added only on a yes to pack 2 item 2.2, and `end.homeStillMs: 1060` only on a yes to pack 4 item 4.4 | So W5's thresholds live where every other threshold lives. W0 owns the file and each key's name, and W5 owns these values (PLAN.md section 8, J8); if W0 fixes another name for a key, W0's name is used. Nothing of W0's is renamed or removed. Where W0 holds a looser value (`print.clearMm: 5`, 4 px in VEN-14), the tighter one applies from the pass that lands W5's |
| One extra size, 1366 by 768, for W5-05 only | The commonest office laptop; the fit is promised there |

**Retired or superseded, by name.** MOT-14 is a KEEP row and is neither reworded nor retired. It
reads the role `kit-first`, which is `[data-copy="code"]` at W0. In pass 2 W5a re-points `kit-first`
to `[data-copy="message"]` in `gate/selectors.json`, and W5-36 is MOT-14 read through that role. W3
holds no row on a handover turn: its 4.9 leaves `playPress` to W5a (PLAN.md section 8, J10), so
nothing of W3's is retired here. W5-11, W5-13 and W5-15 are W5a's own rows on VEN-14, VEN-08 and
VEN-13; W1 holds no row on the give heading, the register's count or the legend. Nothing else is
retired.

### The rows

| Row | Extends | Finding | Part | Baseline | The check, and its threshold |
|---|---|---|---|---|---|
| W5-01 | END-02.a | 10, decision 8 | a | absent | On `handover`, press `copy-message`. The clipboard equals, exactly, the text of `message-text`, one space, LINK. It has no line break, holds no digit before the link, and ends with `GFTH8`. For the default it equals `Orla & Conor, Glenmara House has given you a wedding plan in Signal Studio, and this link opens it: ` + LINK; with `msg=2` and `msg=3` it equals 4.7's other sentences + ` ` + LINK. `#live` reads `Message copied, with their link.` `message-text` carries `data-proposal` |
| W5-02 | CUST-03 | keep | a | pass | `Copy link` still copies exactly LINK and `Copy code` exactly the code |
| W5-03 | VEN-06 | 22 | a | fail | On `handover`, sealed and shown, at every size: `env-body` and `seal` are painted, the flap is under 1 degree, exactly one seal is painted and it is whole, no `.face-back` is painted, no `[data-turn]` exists. Through the press no animation has a `rotateX` or `rotateY` keyframe, and none translates `object` |
| W5-04 | CUST-01 | custody | a | pass on `give`, `mint`; absent elsewhere | On `give`, `mint`, `handover&press=0`, `handover&press=0&confirm=back` and all four `register` states: neither `RCNW6` nor `GFTH8` occurs in the exposed text. Repeat after a resize from 1440 to 390 and back |
| W5-05 | VEN-05 | 21 | a | absent | Press `done`. The scene is `register`, `#head` reads `Marked as handed over.`, the first row's painted label contains `Marked handed over` (the painted text decides; the row also carries `data-handed="true"`, which is build state and decides nothing), focus is on `#head`, `#live` reads `You marked Orla & Conor's plan as handed over. It is in your register.` In the shown state the bottom edge of `done` is at or above `innerHeight - ven.doneFoldPx` at 1440 by 900, 1280 by 800 and 1366 by 768 |
| W5-06 | VEN-12 | V11 | a | fail | Shown state, `Print the card`, then `back-to-plan`: the code is painted, no `[data-press]` exists, `Shown today at 10:40 by Dara Flynn.` occurs once, and the action log holds one record line, not two |
| W5-07 | VEN-09, QR-01.a | 24 | a | fail | The shown state has one painted `call-line` that contains `app.signalstudio.ie` and no part of the code. In the show view: `show-url` reads `app.signalstudio.ie`; the QR's rendered width is at least `print.qrMinShowDeskPx` at 1440 by 900 and 1280 by 800 and at least `print.qrMinShowPx` at 390 by 844; it decodes to LINK; the text `Turned to` is absent; the whole view is inside the viewport at 1280 by 800 |
| W5-08 | VEN-01 | 17 | a | absent | `fix-names` and `take-back` are buttons, 30 of 30, on `mint`, `handover&press=0` and `handover`. Change: from `mint`, press `fix-names`; the fields hold the plan's values; type `Orla & Connor`, save. The scene is `mint`, the headline, the envelope and the top register row read `Orla & Connor`, `session().left` is unchanged, and no animation is running 240 ms later. Take back: `confirm` contains `57 will be left`, focus is on `confirm-keep`, Escape restores the row with focus on `take-back`. Confirm: the scene is `register`, `#head` reads `Taken back.`, the numeral's hidden text is `57 plans left`, the square at index 23 carries the ring, the top row reads `Taken back`, `session().left === 57`. The next give form reads `This is plan 24 of 80. 56 will be left.` |
| W5-09 | VEN-02 | 18 | a | fail | `sameCouple("Clodagh & Marcus", x)` is true for `clodagh and marcus`, `  Marcus  &  Clodagh `, `CLODAGH & MARCUS.`; `sameCouple("Áine & Stephen", "Aine & Stephen")` is true; `sameCouple("Clodagh & Marcus", "Clodagh")` is false. Typing `clodagh and marcus` on `give` paints `dup-note` with exactly `Clodagh & Marcus already have a plan from you, given 12 April and not started. Making another takes a second square.`; `#names` is described by it and is not `aria-invalid`; the press still makes a plan. Typing `Kate & Daniel` or `Orla & Conor` paints no line |
| W5-10 | VEN-03 | 19 | a | fail | `readDay` returns 10 June 2028 for every example in 4.4's table (17 inputs); `6/10/28` is 6 October 2028; `6/13/28` and `31/6/28` are `false`; `10 June` is `"year"`; the empty string is `null`. Typed `next summer`, after 500 ms: `#wedding` is `aria-invalid="true"`, `date-note` paints the "not read" sentence (the painted text and `aria-invalid` decide; `data-kind="unread"` is also set and decides nothing). First press: still `give`, focus on `#wedding`, `#live` as written. Second press: `mint`, and the register row reads `No wedding date yet`. Typed `10 June 2019`: `date-note` paints `That day has passed` (`data-kind="past"` is also set and decides nothing), the field is not `aria-invalid`, one press makes the plan. Typing `10 June 2028` one key every 60 ms: the note never contains `passed`. COPY-08 holds outside the field |
| W5-11 | VEN-14 | V14 | a | fail | On `give` at desk and phone, for `Orla & Conor`, `Siobhán-Áine & Maximilian` and `Siobhán-Áine Maximilian & Maximilian Siobhán-Áine`: the give button's top is within `ven.buttonShiftPx` of its top with the field empty, and the headline's `scrollHeight` is at most 80. On `handover` at every size the `.nm-keep` unit for `Clodagh & Marcus` is one line |
| W5-12 | VEN-07, VEN-08 | 23 | a | fail | `give&gives=1` reads `This is plan 25 of 80. 55 will be left.` After giving `Siobhán-Áine & Maximilian`: the caption contains `square 25`, the numeral's hidden text is `55 plans left`, `reg-count` reads `26 plans`, the ring is on index 25, `#live` reads `Plan made for Siobhán-Áine & Maximilian. 55 plans left this year.` The first give still reads 24, 56, `25 plans`, ring on index 24. In every state the seats agree with every figure (VEN-08) |
| W5-13 | VEN-08 | V16 | a | fail | On the first and the second give, `reg-count` has a rolling cell whose animation starts within 16 ms of the numeral's |
| W5-14 | VEN-15 | V12 | a | fail | In visible text and `#live`: `history` occurs once on `mint`, once on `handover&press=0`, and not at all on `handover` (shown) and `print`. `Showing them` and `By hand` occur nowhere |
| W5-15 | VEN-13 | V13 | a | fail | On `give`: the kicker's text is exactly `Give a plan`; the legend contains `Next` and `Not delivered`; `ringed square` occurs nowhere in the file's visible text |
| W5-16 | VEN-16 | decision 6 | a | absent | `register&started=1`: 17 seats are in the started state and they are the first 17; the legend reads 17, 7 and 56; `24 of 80 given`; the top row contains `Started` and `15 Apr`; the words column and the register rows match no `\b\d{1,2}:\d{2}\b`; the top bar reads `Friday 16 April 2027`; `document.getAnimations().length === 0` at load, 2000 ms later, and after `replay()` |
| W5-17 | new (VEN-22); END-04.a, on `register` | decision 6 | a | absent | On every venue scene and state, a `MutationObserver` on the body records nothing for 3000 ms after the scene settles. Every `register` state has one painted `stand-in-label`, one `main`, one `h1` |
| W5-18 | END-02.b, END-03, CUST-02 | 10, F | b | absent | `message`: the bubble's text equals W5-01's clipboard string. In the exposed text of `preview`: no `Orla`, `Conor`, `RCNW6` or `GFTH8`. `.ms-link` is a `span` whose only attribute is `class`. The seal's centre is within 1 px of `.ms-img`'s centre on both axes. At 390 by 844, 390 by 664 and 360 by 640 the document does not scroll; at 320 by 640 nothing is clipped. `preview=generic` gives the title `A wedding plan for you`. `message-text` and `.ms-t` carry `data-proposal`; one painted `stand-in-label` |
| W5-19 | new (END-08), journey | F | b | absent | Pressing `preview`, and pressing `email-image-link`: `__gift.scene === "redeem"`, and W2's sealed first frame holds (its own row is re-run: sealed, nothing out of the envelope, the seal's centre within 1 px of the page's centre line) |
| W5-20 | OPEN-05, OBJ-02 | 7, CR-12, decision 2 | b | fail | `start`, settled: exactly one seal is painted, whole, with no `&` anywhere in it; `.su-seal` and `.su-edge` do not exist; `su-seal` is 40 by 40 within 0.5 px, at opacity 1 and scale 1, and lies inside no `[data-su-in]`; the page's visible text holds no name, no venue and no code; no control is painted on the stand-in |
| W5-21 | END-04.b, CUST-01, CUST-05 | 7, B | b | absent | `home`: one `main`, one `h1`, one painted `stand-in-label`; the strings `From Glenmara House`, `Your wedding plan`, `Started today.`, `Wedding day: Saturday 10 June 2028`, `Add your partner` are present; no code, no link, no `18 months`, none of the venue's numbers; exactly one seal is painted, it is `home-square`, and none is on the card (the card's seat, where the card has one, is empty). With `names=0`: no `Orla`, no `Conor`, and `Add your wedding date when you know it.` At every phone size, at `scrollY` 0, the card, `.hm-from` and the `h1` are wholly inside the viewport |
| W5-22 | new (END-09) | 7, B | b | absent | In `gift/gift-h.html`, until the founder answers pack 4 item 4.4: `home` reached from `start`, by address and by `replay()` has no running animation at its first frame or 2000 ms later, and `home-square` is in its place at opacity 1. In the exploration copy (run by W0's command for exploration files, `--stage=W5b` under `--file`, PLAN.md section 8, J32), and in the build after a yes: `replay()` on `home`, sampled every 10 ms at 1440 by 900 and 390 by 664: `home-square`'s first box is within 2 px of `su-seal`'s box on the still; its speed never passes W3's L2 values in `limits.json` (1,200 px/s, and 0.6 of its width in 16.7 ms); the path's animation has the id `path:seal-in`; every animation has finished by 1060 (`end.homeStillMs`, once the key exists); every duration is on the ladder; only opacity and transform are animated. With the still's square moved so the chord is over `end.homeChordMaxPx`, no animation translates the square by more than 24 px |
| W5-23 | new (END-10), journey | B | b | absent | From `redeem` opened, through W3's hand-off to the still (W3-39 holds the hand-off itself), then to `home`, settled in the build, and with the arrival in the exploration copy and in the build after a yes to pack 4 item 4.4, sampled every 10 ms: at no sample are two seals painted at an opacity over 0.05 each, apart from a swap inside one frame; at the settled still exactly one; at settled `home` exactly one |
| W5-24 | VEN-10, PRINT-01 to PRINT-05, QR-01.b, QR-02, QR-03, COPY-04 | 25, R15, decision 5 | b | fail | `print`, under print media at A4: one page (also with `view=folded`); four `panels`, each 105 by 148.5 mm within 0.5 mm; B, C and D have a computed rotation of 180° and A has none; nothing painted lies within `print.clearTopSideMm` of the top or side edges, `print.clearBottomMm` of the bottom edge, or `print.clearFoldMm` of a fold, except exactly four `ticks`; the QR is at least `print.qrMinMm` across and the decoder reads LINK from the rendered page; `print-seal` is painted, square, with no fill; `.crop` does not exist; every text under 17 px is `rgb(17, 17, 17)` at opacity 1; the sheet's text contains none of `18 months`, `cut`, `scissors`, `corner marks`; ink share at most `print.inkMaxShare`. On screen: exactly three steps, with the strings of 4.11 |
| W5-25 | PRINT-06 | R15 | b | fail | `redeem` opened and `flipped` under print media: the page ground is white, every text has a contrast of 4.5 or more against white, one page, no transform on the object |
| W5-26 | EM-01 to EM-05, EM-07 | 11, C-13, CR-11, R17, MO-12 | b | fail | `email`: `email-image` is inside `email-image-link`, whose `href` is LINK. At 390 by 844: the seal's rendered width is 56 px or more; every text in the image has an effective size of 11 px or more; no `.ring` exists in the image; over the beat the seal's top edge rises `email.sealMinTravelPx` (10) or more (13 as built, from 20 px in the 600 px drawing); every animation of the beat has two keyframes and a ladder duration; the first and last frames are pixel-equal; the beat has ended by 1140 and nothing runs after it; the button's bottom is within 520 px of the top of the message. In the plain text the link's line comes before `sees your names`, and its first 120 characters contain neither `http` nor `VENUE-`. T7's structure holds. The venue's side still says email is not switched on |
| W5-27 | EM-06 | R14 | b | fail | The focus ring on `email-button` shows on the light and the dark mail page |
| W5-28 | END-01, END-05 | CN-10, C-10 | b | fail | On `email`, `email-button` reads `Open your plan`, differs from the text of `start` on `redeem`, and carries `data-proposal="email-open"`. With `btn=start` it reads `Start your plan`; END-01 is not run on that comparison state. The email's subject and its heading each differ from the `h1` of `redeem`, opened, without case or the full stop, whichever heading the founder picked at pack 1 item 1.4 (END-05; 4.13). If the baseline's heading stood, the subject reads `Your wedding plan from Glenmara House` and carries `data-proposal="email-subject"` |
| W5-29 | A11Y-10 | C-12 | a, b | pass once W1 lands | The couple's opened page at 390 by 844 has exactly one `button[data-turn]` besides the card; Enter and Space turn the card and `aria-pressed` follows. W5 has added none and removed none |
| W5-30 | COPY-01 to COPY-09 | T2 | a, b | absent for the new scenes; pass elsewhere | Every new scene, state, live sentence and copy payload passes the word scans, with the link left out as W0 does: no banned word, no mark the voice forbids, no sum, only names in `words.json`, every mono label within the mono rule, every sentence in `copy-lock.json` word for word (the two protected kit notes, the still's two sentences, the privacy sentence) |
| W5-31 | CUST-04, G0 rows | privacy | a, b | pass | After a full run through every flow above: `localStorage`, `sessionStorage` and `document.cookie` are empty; at every step `location.search` holds only the scene and section 6's parameters; the console is empty; no request left the file |
| W5-32 | A11Y-01, A11Y-05, HIT-01, HIT-02 | keyboard | a, b | absent | The tab order on `handover` (sealed and shown), on the confirmation, on `give&edit=1` and on `print` equals 4.15's table. Every new control is a stop with a visible ring, 30 of 30 on the hit map, and 44 by 44 or more. Where two `.tl` controls wrap, their hit areas do not overlap. Focus after each move is as 4.15 says and is never `body` |
| W5-33 | W0's lock scans | lock | a, b | pass | The scans for colours, sizes, radii, durations, curves and banned CSS pass over the whole file. W5 has added no CSS `transition` and no animation of a property other than opacity and transform |
| W5-34 | RM-01 | reduced motion | a, b | absent | With reduced motion, through the press, the two `register` arrivals (on `replay()`) and the `home` arrival (in the exploration copy until it is in the build): every animation changes opacity only and lasts 220 or less. The email runs none |
| W5-35 | KEEP-01, KEEP-06, KEEP-07 | contact, no waiting | a | pass | The contact beat's five begin times stay inside KEEP-01's window (`contact.windowMs` 400, `contact.leadMs` 40) on the first give and on the second. W5 changes no mint time; the phone's contact time is W3's. `press` and `give-another` are 30 of 30 from the first frame of `mint`; every control of every W5a scene is enabled in its first frame |
| W5-36 | MOT-14 (unchanged; read through the role `kit-first`) | keep 7 | a | pass at the baseline, on Copy code | Press `press` with real input and read at once: `kit-first`, which is `copy-message` from pass 2, is 30 of 30 and holds focus in the same frame |
| W5-37 | A11Y-09, W1's reflow row | R13 | a, b | fail on `handover` | At 320 by 640 on `handover` (sealed and shown), `register` (four states), `message` and `home`: `scrollWidth` is 320, no text or control is clipped, and all 80 squares are inside the width where the scene draws them |
| W5-38 | MOT-16 (the press line); new for the rest | 22, decision 3 | a | absent | After the press, from `mint` and from `handover&press=0`: every animation has finished by `budget.pressMaxMs` (360; 340 as built); the envelope's scale never goes under 0.985; from `mint` no animation carries a translate on the envelope. Until the founder answers pack 2 item 2.2: after `Done` and after a take-back no animation is running, at the first frame or 2000 ms later; on `replay()` with `arrive=done` and with `arrive=back` every animation has finished by 440. After a yes: after `Done` and after a take-back every animation has finished by `ven.registerStillMs`, as a new line of MOT-16 |

**Frames the reviewer reads by eye.** The gate cannot judge these. The reviewer reads each one after
every pass that touches it, at 1440 by 900 and 390 by 844 unless a size is given.

1. `handover`, sealed and shown, and the press from `mint` and from the sealed state at 0, 80, 160 and
   340 ms: the envelope reads as one object that was never opened, and the kit reads as the venue's
   tools, not as the card.
2. `handover`, shown, at 1366 by 768: nothing feels crammed above `Done`; the two corrections read as
   belonging to the plan, under the envelope.
3. `give` with the duplicate line, with each date state, with the longest names, and in edit mode.
4. The confirmation on `mint` and on `handover`: plainly a question, not an alarm.
5. `register` in its four states, and its two arrivals, played by `replay()`, at 0, 140 and
   440 ms: plainly a stand-in, and plainly the venue's own.
6. `message` at 390 by 664 and at 1440, with each of the three sentences: a text thread, and no real
   app's look.
7. The sign-up still and `home`, settled; and, in the exploration copy until the arrival is in the
   build, the `home` arrival at 0, 140, 420, 700, 780 and 1060 ms at 1440 by 900 and
   390 by 664: the square is the one from the envelope, there is never a second one, and its landing
   has the weight of the press that sealed it.
8. `print`: the sheet, the folded view, and the PDF at 100 per cent; a couple's page as a PDF. Then
   the paper itself, once the test prints exist.
9. `email` at 390 across the beat of 4.13 (every 100 ms), and with images off.

## 8. Must not regress

The review's must-not-lose list, where W5 works near it. Each has a check; row numbers are section 7's.

| Protected | What W5 does near it | How it is kept |
|---|---|---|
| The contact beat on `mint` | Feeds it session numbers; the register head's figure follows the session | No change to `playMint`'s times or keyframes. W5-35, on the first and the second give |
| Nothing makes the venue wait | Adds a duplicate line, date marks, a confirmation, a finish | Every control is enabled from the first frame of every venue scene. The duplicate line never blocks. The one stop is the first press on a date that cannot be read, and a second press goes through. The press is still inside 360 and Copy has focus at once. No spinner, no disabled state, no timer before a control works. W5-35, W5-36, W5-38 |
| Plain, honest words | Rewrites strings around them | These stay character for character: `The link is theirs to open. Opened here, it would start the plan on your own account.`; `Email isn't switched on for Glenmara House, so this plan goes by link and code.`; the show view's headline and warm sentence; the sign-up still's two sentences; the privacy sentence on the couple's page and in the email. W5-30 |
| "Show to the couple" | Changes its top bar, the QR's size, one sentence | The sealed envelope, the names, the headline, `?show=1`, the modal's contract, Escape and the return of focus are untouched. The view still holds nothing about any other couple. W5-07 |
| Code custody | Adds a sealed state, a message, a preview, an image link | W5-04, W5-18. The code and link exist in the page only after the press on the venue's side. The message is assembled at the moment of copying. The amendments to T4 in section 10 are the only new places a link may be |
| Ladder discipline, opacity and transform only | Adds three moments (the press rebuilt; `register`, on `replay()` only until pack 2 item 2.2 is answered; `home`, in the exploration copy only until pack 4 item 4.4 is answered) | Every one goes through `A()`, `fade()` or W3's `sampled("seal-in", …)`. No transition is added. W5-33 |
| The brief's time budgets | Rebuilds the press | The press is still by 340, inside the brief's 360 (`budget.pressMaxMs`). No row of the brief's table changes, and no new moment plays by itself until the founder says yes to its row (4.9, 4.10). W5-22, W5-38 |
| Zero remote requests | Adds scenes and drawings | Everything is inline: no image file, no font, no preview fetch. W5-31 |
| The turn's keyboard and screen-reader contract | Nothing | W5 adds no turn control and edits none. W5-29 |
| Print on one A4, with a true QR | Rebuilds the sheet | One page, one side. The same encoder, the same link, 34.9 mm across. W5-24 |
| The card's front, as drawn | Places it flat on print panel B and on `home` | Drawn by `frontHTML` (or W4's successor) with no change of W5's. W5 never edits the card |
| The seal, whole, with no glyph | Stands it alone on the still and on `home`; outlines it on paper | Always `sealHTML("w")` inside `.seal-solo`, or W4's outline form (`is-line`) on panel A. W5 never restyles it. W5-20, W5-21, W5-23 |
| The liner | Nothing | W5's flat envelopes (`bare`, the mail size, print panel A) draw no liner and do not alter the one on the couple's page |
| The privacy line of T5 | Adds `register` and its "Started" state | The venue sees names it typed, the plan's state and the day. Never a time of day for a start, never anything from inside the plan, never a live change. W5-16, W5-17 |
| The existing audit states | Adds session state under them | With an empty session every baseline state paints as it did, apart from the strings 4.1 and 4.2 change. The boot table of 4.1 keeps `mint`, `handover` and `print` reachable by address |

## 9. Founder checkpoints and delegated decisions

### Founder checkpoints

Nothing below is assumed. Each is built so that the founder can see it, carries `data-proposal` or a
line in the `?nav=1` bar, and stays flagged in the notes until answered. They ride in the plan's packs
2, 3 and 4 (PLAN.md section 11), each time with rendered pages, and the item numbers below are the
plan's. The two new moments are built more narrowly until the founder says yes: the `register`
arrival plays only on `replay()`, and the `home` arrival exists only in the exploration copy (4.9,
4.10).

**Pack 2, after step 7 (W5a's two passes)**

| # | What the founder decides | What is put in front of them | If the answer is no |
|---|---|---|---|
| 2.1 | **The register stand-in.** The study needs somewhere for `Done` and a take-back to land, and somewhere to show "Started" on the next visit. `register` is a labelled stand-in built from this file's own parts, with one `Give a plan` control. It is not a design for the console's Home | `?scene=register` in its four states, desk and phone | `Done` and a take-back return to `give` with the same headline and live sentence, the "Started" state moves to a state of `give`, and the scene is removed |
| 2.2 | **One new row in the brief's time table**: the `register` arrivals, still by 440. It is under 1400 and on the ladder; no existing row changes. The second new row, the `home` arrival, still by 1060, is asked in pack 4 (item 4.4), when `home` exists | The arrival for `arrive=done` and for `arrive=back`, played by `replay()`, and as frames. Until answered, `Done` and a take-back paint the scene settled | The scene stays settled after `Done` and a take-back, and the arrival is removed |
| 2.3 | **Three things the real console would need built**, each a proposal with server work behind it: changing names or date after a give; a "marked handed over" flag on a plan; the check for a couple who already have a plan | The study's flows, and P7 to P9 in section 10 | The flows stay in the study as proposals, marked so in the notes |
| 2.4 | **The disabled email choice** (V15). The review suggests hiding it until email is on; the brief's P6 shows it disabled. Not built; the form's "How it reaches them" is unchanged | One line in the notes with both options | Nothing changes |

The message's sentence is on the handover kit, so it is visible in pack 2. It is read there and decided
in pack 4 (item 4.1).

**Pack 3, item 3.6 (the cover's pack, after step 8 and answered before step 14)**

| # | What the founder decides | What is put in front of them |
|---|---|---|
| 3.6 | **Whose square fills.** T10 orders the shelf by state, so when Orla & Conor start, the seventeenth square fills, not "their" square 24. Built: T10 as written. The alternative, squares that keep their place so the couple's own square fills, is closer to idea B but changes T10 and the console's locked shelf. It belongs with the cover because the cover's pick decides how much the couple's page says about "their square" | `?scene=register&started=1`, with one paragraph on the alternative |

**Pack 4, after step 15 (W5b's passes)**

| # | What the founder decides | What is put in front of them |
|---|---|---|
| 4.1 | **The message's sentence** (decision 8). Approve candidate 1, 2 or 3, or give other words. Candidate 3 also approves a description of the product | `?scene=handover` and `?scene=message`, each with `msg=2` and `msg=3`, at 390 and 1440. Until approved, the bar says the sentence is a proposal |
| 4.2 | **The email button's label**, `Open your plan` in place of the brief's `Start your plan`, with its preheader. The email is off, so nothing ships either way. If the baseline's heading stood at pack 1 item 1.4, also the email's subject, the proposal `email-subject`: `Your wedding plan from Glenmara House` (4.13; PLAN.md section 8, J34) | `?scene=email`, built as proposed, beside `?scene=email&btn=start`, the brief's form one parameter away (J34), at 390 |
| 4.3 | **The link preview** is the App's to build: tags on the page the link opens, a title that names the venue before sign-in (P2), one generic image. Proposed, not built | `?scene=message`, drawn as proposed, and `&preview=generic`, the generic form one parameter away (J34), and the proposed tags in the notes |
| 4.4 | **What is inside the plan on arrival.** `home` is a stand-in. That the card is kept inside the plan, and that it carries their names and date (P3), are proposals. The App's real first screen is not designed here. With it, **the second new row in the brief's time table**: the `home` arrival, still by 1060, yes or no | `?scene=home` and `&names=0`, settled, and the arrival from the still, played in the exploration copy. On a no to the row, `home` stays settled and nothing is added to the build |
| 4.5, the prints | **The test prints and the hand check.** A person prints and folds real paper on three printers (4.11's protocol), and pastes the copied message into two messaging apps on real phones to confirm it arrives as one line with a working link and nothing after it. An agent cannot do either. The fold is a proposal until the results are in the notes | The PDF, the protocol, and a results table to fill in |
| 4.5, the seal | **The seal on paper.** Idea D asks for the seal across the closing edge. No office printer prints to the edge, so the seal is an outline at the drawn flap's tip and the whole panel lifts as the flap | The folded view and the paper, with the test prints |

### Delegated decisions

Recorded as delegated decisions under the approved delegation, not as founder picks. The numbers D1
to D19 are this spec's own. They are not the founder's decisions that PLAN.md calls FD0 to FD8 (J35), which
this spec writes as "decision 3", "decision 6" and so on.

| # | Decision | Why |
|---|---|---|
| D1 | On `handover` the envelope stays sealed and the link and code appear beside it | Finding 22: a sealed thing cannot give up its card on the venue's desk and still be sealed for the couple |
| D2 | The press keeps the brief's 360: the envelope gives in place, or fades in when the page changed, and never travels | Decision 3. A travel of the envelope's own length needs 900 under W3's limits |
| D3 | After the press, focus goes to Copy a message, the first copy control | The message is what a coordinator sends most; Copy code and Copy link are one Tab away |
| D4 | The message is one sentence ending in a colon, one space, the link, and nothing after it | Messaging apps fold trailing punctuation and line breaks into addresses or drop the preview |
| D5 | Duplicate matching folds case, spacing, "&" and "and", order, punctuation and accents; a plan taken back never matches; the line never blocks | A front desk types fast; a second plan for the same couple is sometimes right |
| D6 | A date that cannot be read stops the first press once, and the second press makes the plan without it | Losing a typed date silently is finding 19; blocking the desk would break "nothing makes the venue wait" |
| D7 | Numeric dates are day first, always; a two-digit year is 20yy; a date with no year asks for the year | Ireland's order, and the gate's own rule; weddings are in this century; guessing a year is worse than asking |
| D8 | The fold is hinged at the top, with the panel map of 4.11 | The paper then opens the way the flap opens on screen, and the opened column matches the opened envelope |
| D9 | The email's image holds the envelope's top, the seal, the names and one line, and nothing else | Everything else is live text beside it; at 0.65 only this much stays legible |
| D10 | The study shows one invented code for every plan in a sitting | Inventing more codes adds nothing a reviewer can judge; the limit is in the notes |
| D11 | The register's second label says where the hand-over stands, in place of "By hand"; a fixture row says only the day it was given | Every plan goes by hand today, so the label said nothing; the fixture holds no hand-over mark to claim |
| D12 | Taking a plan back is quiet: a fade, a roll, no square in flight | A correction should not perform |
| D13 | The two corrections sit under the envelope, with the plan they act on | They belong to the object, and the words column keeps its fit at 1366 by 768 |
| D14 | The finish is labelled `Done`, with one sentence saying what it marks and that nothing goes to the couple | V4: the venue needs to know the press is safe |
| D15 | The shelf keeps T10's ordering in the "Started" state | T10 is a locked rule; pack 3 item 3.6 puts the alternative to the founder |
| D16 | In the view turned to the couple, the stage direction leaves, the address arrives and the QR grows | Finding 24; the couple read that screen, not the venue |
| D17 | On `home` the card's seat is empty and the square stands beside the venue's name | One square all the way: two on one page would read as two things |
| D18 | The "Started" state has no animation | Decision 6: the venue never watches a plan start |
| D19 | V15 is carried as a proposal and not built | It reverses a proposal in the brief (P6); the founder's to settle |

## 10. Brief amendments this spec needs

Each is a change to `gift/GIFT-BRIEF.md`. Authority: the founder's instruction of 3 December 2026 to
go with the review's recommendations on everything, and the eight decisions of that day. None changes
a ladder, a curve, a colour, a size or an existing time budget. No builder edits `gift/GIFT-BRIEF.md`:
Fable 5.2 alone writes these, and PLAN.md section 9 holds the merged list. **Trigger** says when the
brief's text is changed. "Step 3" means the plan's one brief commit (PLAN.md section 5, step 3), by
Fable 5.2, with no further question. "After pack 2" or "After pack 4" means one commit by Fable 5.2
after the pack that answers the item named, and until then the brief is left as it is and the built
thing stays flagged as a proposal. **Part** names the part of W5 that builds what the row describes;
it carries no edit to the brief.

| Brief | Says today | Should say | From | Trigger | Part |
|---|---|---|---|---|---|
| Section 6, opening | `Exactly these nine.` | Adds `message` (a text thread on the couple's phone) and `home` (a stand-in for the first screen inside their plan), with a must-show list for each from 4.9 and 4.12. `home` opens settled. The count in the sentence follows what has been added | Findings 7, 10; idea B; decision 8 | Step 3 | W5b |
| Section 6, opening | The same | Adds `register`, a stand-in for the venue's register at rest, with a must-show list from 4.10 | Finding 21; decision 6 | After pack 2 (item 2.1) | W5a |
| Section 6, `mint`; section 8 | The register line `… · By hand · Not started · Today` | `… · Not started · Not handed over yet`, and the vocabulary of 4.1 | Finding 21, V4 | Step 3 | W5a |
| Section 6, `handover`, "Shows" | The moment after the press | Adds the sealed state before the press (`press=0`) as a must-show still. The envelope stays sealed in both | Finding 22 | Step 3 | W5a |
| Section 6, `handover`, "Must show" | Link with Copy link; code with Copy code; Show to the couple; Print the card | Adds: `Copy a message`; a line to read out on a call; `Done` and `Give another`; `Change their names or date` and `Take it back` while the plan is not started | Findings 10, 17, 21, 24 | Step 3 | W5a |
| Section 6, `handover`, Copy | `The clipboard holds exactly the link … or exactly the code.` | Adds: or exactly the message, which is one sentence, one space, and the link | Decision 8 | Step 3 | W5a |
| Section 6, `handover`, Copy | No sentence | The approved sentence, word for word | Decision 8 | After pack 4 (item 4.1) | W5b |
| Section 6, `print`, "Print rules" | `the card at A6 with crop marks, or a fold`; `at least 5 mm clear of every edge` | A fold only, with fold marks and no crop marks. No ink within 8 mm of the top and sides, 14 mm of the bottom, or 8 mm of a fold. Text under 17 px is solid ink. The paper carries no length line | Finding 25; idea D; R15; decision 5 | Step 3 | W5b |
| Section 6, `email` | The image is not a link | The image is also a link with the same `href` as the button | Finding 11 | Step 3 | W5b |
| Section 6, `email`, the button | `One button, "Start your plan"` | `Open your plan`, with its preheader | Finding 11; CN-10 | After pack 4 (item 4.2) | W5b |
| Section 6, `start` | The object on the sign-up stand-in | The square alone, whole, with no ampersand and no names | Finding 7; CR-12; decision 2 | Step 3 | W5b |
| T4, first rule | The link appears as text only in `handover`, `print`, `email`, `redeem`, `flipped` | Adds `message`, in the bubble only, because it is the couple's own link on the couple's own phone. Never in the preview | Finding 10 | Step 3 | W5b |
| T4, second rule | No attribute holds the link `except the href of the email's button and its text link` | Adds: and the `href` of the link around the email's image | Finding 11 | Step 3 | W5b |
| T5 | What a venue sees | Adds, as a test: a "Started" line shows a day and never a time, and no venue page changes while it is open | Decision 6 | Step 3 | W5a |
| T10, the counts | Before and after `mint` only | Adds the second give (25 given, 9 waiting, 55 left, ring on 26), a take-back (the square returns and carries the ring) and the "Started" state (17, 7, 56) | Findings 17, 23; decision 6 | Step 3 | W5a |
| Section 8, the clock | `Wednesday 14 April 2027, 10:40` | Adds: the message arrives at 10:42; the couple start on Thursday 15 April 2027; the venue's next visit is Friday 16 April 2027 at 09:15. The register's rows come from the fixture, without addresses or codes | Decision 6; finding 18 | Step 3 | W5a |
| Section 9, the table, `handover` | `The link and code land after the press · 360 · Copy is live at once` | No change. The row is kept as written and the press is built inside it | Decision 3 | None | none |
| Section 9, the table | No row for the `register` arrivals | Adds: `register` arrivals, still by 440 | Finding 21 | After pack 2 (item 2.2), on a yes | W5a |
| Section 9, the table | No row for the `home` arrival | Adds: `home` arrival, still by 1060 | Finding 7 | After pack 4 (item 4.4), on a yes | W5b |
| Section 12, `state` | `the same nine, plus …` | Adds the aliases of section 6 | This spec | Step 3 | both |
| Section 5, proposals | P1 to P6 | Adds P7 (changing names or date after a give), P8 (a "marked handed over" flag), P9 (the check for a couple who already have a plan), each recorded as a proposal | Findings 17, 18, 21 | Step 3 | W5a |
| Section 5, proposals | The same | Adds P10 (the link preview's tags) and P11 (the card kept inside the plan), each recorded as a proposal | Findings 7, 10 | Step 3 | W5b |

## 11. Dependencies, order and size

**Order.** The order is PLAN.md section 5, and it wins over anything a spec says. W5a's passes 1 and
2 are step 7, after W1 (step 4), W3 pass 0 (step 5) and W2's three explorations (step 6), and they are
followed by pack 2. They land before W4 pass 0 (step 9), W2's build on the baseline (step 10) and
W3's passes A, B and repair (step 11), so W3 never polishes a card turn on `handover` that W5 would
delete. W5b's passes 3, 4 and 5 are step 15, after W4 pass 2 (step 14), followed by one short pass
for what the test prints show, then pack 4. One writer at a time. W5a moves forward because it needs
only the gate and the phone's layout and holds no choice of the object's.

**What W5 needs from the others**

| From | Needed | Used in | Part |
|---|---|---|---|
| W0 | The gate with section 7's wiring: the clipboard log; typing with real key timing; millimetres under print media; a page count for the PDF; the QR decoder on the rendered page; the exposed-text scan; a `MutationObserver` helper; the changes listed under "Asked of W0" | Section 7 | a, b |
| W1 | `.made-more` on the phone's `mint`; `.year.is-compact` usable with no envelope beside it; `--vh`; the reflow rule at 320; `.cp-turn` as the phone's one turn control. W1 builds no part of V13, V14 or V16 | 4.6, 4.9, 4.10, 4.12, 4.14 | a, b |
| W1 | The in-flow `.su` of its 4.6, with `.su-in` as the page's `main`, for the sign-up still W5b rebuilds | 4.9 | b |
| W1 | One `main` landmark on the print sheet and on the email, which W5b's rebuilt sheet and email keep | 4.11, 4.13 | b |
| W2 | `__gift.open()`, `openState` and `?opened=1` as shipped; a sealed first frame on `redeem` as a row W5 can re-run (W5-19); `message` and `home` accepted into its couple-scene list `COUPLE` (PLAN.md section 8, J31); its interruption rule for `home`'s arrival; ownership of END-06 (END-05 is W5b's and is met on the email's side) | 4.9, 4.12, 4.13 | b |
| W3 | `sampled(name, el, d, delay, fn, o)` with `seal-in` on its closed list, `sm5`, `TRAVEL_AT`; the limits of its 4.1 in `limits.json`; the hand-off landing its seal on `[data-su-seal]` on the still of 4.9 (W3-39). W5 makes no change to `playMint`; the phone's contact time is W3's. The email's beat is not W3's | 4.7, 4.9 | a, b |
| W4 | `sealHTML("w")` usable inside any parent that sets the four seal variables; `objHTML` with `sealKept`, `bare` and the `mail` size; the flat fills; the outline form `.seal.is-line`; the shadow layers `.seal-sh.is-rest` and `.seal-sh.is-up`; every ampersand already gone from every seal (W4 pass 0); the single-name form of the card | 4.9, 4.11, 4.12, 4.13 | b |

W5 assumes no design pick. Where the founder's opening pick or the rebuilt cover changes a shape, W5b
takes the shape from W2 or W4 as built and changes none of its own numbers except those that name the
object's size. If the founder declines the seat at pack 1 item 1.2, 4.9 says what `home` draws.

**Asked of the other specs, so the borders agree**

| Of | The change | Why |
|---|---|---|
| W3 | Its 4.9 reads: "The handover press is W5a's and keeps the brief's 360. W3 leaves `playPress` as W5a built it; `press()` calls it." The turn, the caption swap and its row on them are dropped. Show to the couple stays W3's | The press no longer turns anything |
| W0 | The list under "Asked of W0" in section 7 | The gate must know the new scenes, roles and limits |

**Order inside W5:** the five passes of section 5. Pass 1 is the base for pass 2. Passes 3, 4 and 5
do not depend on each other; pass 5 depends only on W4's seal, flat fills and front.

**Size.** The largest of the workstreams by surface. W5a: about 500 to 600 lines added or changed in
`gift/gift-h.html` (the session, the form, one scene, the rebuilt handover), two build passes, each
with its own review. W5b: about 450 to 550 lines (two scenes, the still, the email, the rebuilt
sheet), three build passes, each with its own review, and one short last pass for what the test
prints show (plan step 15). Plus the gate's rows in both parts, and the list of stills and states each
pass report hands to W6.
