# Gift hybrid · round two · the technical plan for Opus 5.5

Status: plan only. Nothing here is built until the founder says go.
Build under plan: `gift/gift-h.html` at baseline `89742348`, branch `design/venue-console-gift`.
Written by Fable 5.2 between 3 and 7 December 2026 from the round one review (`gift/review-r1/REVIEW.md`).
Builder: Opus 5.5. Orchestrator and reviewer: Fable 5.2. Picks and locks: the founder.

> The plan is complete. The specs were audited at their joins and patched to agree with
> section 8 before this was reported. The glossary is `gift/plan-r2/GLOSSARY.md` and the audit
> record is `gift/plan-r2/joins-audit.json`.

> **Superseded in part, 7 December 2026.** The founder cut round two to desktop only, with no explorations and no packs.
> `LEAN.md` replaces sections 5, 10, 11 and 12 and wins wherever it differs from this page. The specs stay as the design source.

## Contents

1. The short version
2. Where it stands and what round two is for
3. Decisions in force and what is still the founder's
4. The workstreams
5. The order of passes
6. The contract for every Opus pass
7. Shared names (the glossary every spec obeys)
8. Rulings on the joins between specs
9. Brief amendments, merged
10. How each pass is reviewed
11. What the founder is shown, and when
12. The two blind panels
13. The presentation page and the artifact (W6)
14. Risks and guards
15. Definition of done
- Appendix A: the pass brief Opus is given
- Appendix B: what a pass returns
- Appendix C: how the passes are run

The six workstream specs are in `gift/plan-r2/specs/`. They are long because they are meant
to be built to the letter. This file is the authority over them: where a spec and this plan
disagree, this plan wins, and where two specs disagree, section 8 says which is right.

## 1. The short version

Round one scored the hybrid at 6.5 on its lowest seat (the couple's experience) against a
gate of a unanimous 9.5. The idea held; the distance is in six places, and each is one
workstream here.

| | Workstream | What changes for a person | Seats it moves most |
|---|---|---|---|
| W0 | The gate | Nothing visible. One script that fails on every finding of the review, proved red on the baseline before anything is fixed | All (it stops regressions) |
| W1 | Phone truth and the sweep | The couple's page fits a real phone's visible screen; the dead end reads words first; the venue's shelf and the flight work at every size; all 40 minors get an owner | Couple, rules, venue |
| W2 | The couple's opening | The envelope waits sealed. The couple open it themselves. The seal lifts off whole and comes to rest on their card | Couple, concept, motion |
| W3 | Motion | Nothing teleports or blurs past: one set of speed limits, a mint you can follow, a turn that reverses cleanly, a hand-off with no blank frame | Motion, couple |
| W4 | The object | The cover becomes the cover of their plan; one envelope construction; a card that is sharp at rest and grows with its text | Craft, concept |
| W5 | The venue's flow and the journey's ends | Mistakes are caught before a plan is given; the handover stays sealed; the message to paste, the first screen inside the plan, the email and the print are designed, not implied | Venue, concept, rules |
| W6 | The presentation | The private artifact shows every new scene from the real file after each verified step | (how the founder sees it) |

Opus 5.5 builds one pass at a time on one file. Fable 5.2 briefs each pass, reruns the gate
at the exact result, reads the frames by eye, and accepts or returns it. Nothing joins the
baseline unreviewed. The founder is shown four rendered packs, in order, and nothing that
is the founder's to pick is built into the baseline before the founder picks it. Two blind panels score the
work, one in the middle and one at the end. The plan ends in one of two ways: the gate is
met, or the remaining distance is itemised. There is no third ending.

## 2. Where it stands and what round two is for

| Seat | Round one, after verification |
|---|---|
| The couple's experience | 6.5 |
| Motion and choreography | 6.8 |
| Concept, emotion and brand | 7.0 |
| The venue coordinator | 7.0 |
| Visual craft | 7.0 |
| Rules and accessibility | 7.5 |

The review left 32 distinct findings (numbered 1 to 32 in `REVIEW.md` section 4), 40
minors, seven ideas (A to G) and eight decisions. Every one has exactly one owner in this
plan (section 4 and the ownership table in section 8). The review's "must not lose" list
(`REVIEW.md` section 3) is carried into every spec's section 8 and into the gate as rows
that must stay green.

What the founder liked is real and is protected: the review found the idea and the desk
moment strong. The low score came from testing harder than before (a real phone's visible
area, taps during playback, the second give of the day, typed mistakes, the whole journey
from a texted link). Round two is aimed at exactly those places.

No score is promised. Panels score blind and scores may fall.

## 3. Decisions in force and what is still the founder's

The record is `lock.md` on `design/venue-console-directions` (quotes 17 to 20) and
`REVIEW.md` section 9. In short:

| | Decided | Held by |
|---|---|---|
| FD0 | The hybrid is the baseline. It stays front end only, in its own artifact, until it is entirely complete (quotes 17, 18) | All |
| FD1 | The couple open the envelope themselves; it does not play by itself as the main form (quote 19) | W2 |
| FD2 | The seal lifts off whole and is never torn. Its shape, size and place stay. It is the venue's square. The ampersand stays on the card (quote 20) | W2, W4 |
| FD3 | No change to time budgets or to the ladders. Venue moments stay inside 1400; the couple's opening is counted from their press (quote 20) | W3, all |
| FD4 | No venue-written line on the card this round | W4 |
| FD5 | The length line stays once on the couple's page. No cost sentence is shown and no length line goes on paper until the founder rules or approves wording | W1, W4, W5 |
| FD6 | The venue sees "Started" with the day, on its next visit, never live | W5 |
| FD7 | A page that knows a plan is gone before sign-in is a server matter and is not built in the gift | W1 |
| FD8 | The message to paste is built with a proposed sentence that the founder must approve | W5 |

Still the founder's, shown rendered before anything locks:

- the pick between versions of the couple's opening;
- the rebuilt cover, before it joins the baseline;
- any sentence about cost, any length line on paper, the message's sentence;
- any new row in the time table (two are proposed, section 11);
- anything that changes what a venue can see, or that the real console would need built.

Standing rules that do not move: ADR-009 section 5 is not approved, so a plan's length is
548 days from its start and is never described as "three months after the day". The App
repository is public: invented venues and couples only, no real codes, no prices, no claims
of legal compliance. Copy is plain, sentence case, says "plan", and never uses the words
banned in `GIFT-BRIEF.md` T2.

## 4. The workstreams

Each spec has the same eleven sections: outcome, findings owned, source map, design, build
notes for Opus 5.5, API, acceptance, must not regress, founder checkpoints and delegated
decisions, brief amendments, dependencies.

### W0 · the gate (`specs/W0-gate.md`)

One script, `gift/check-gift.mjs`, with its data in `gift/gate/`. It drives the real file
at nine sizes and holds 158 assertions, each with one owner. A row reads pass, fail,
absent, error, not-run or later; a row may only move toward pass (the ratchet). Its first
duty is to be red: run against `89742348` it must reproduce seven of the review's measured
numbers and fail on the findings, as recorded in `gate/expect-baseline.json`. A gate that
is green on the baseline is a broken gate. It reads the build only through the roles in
`gate/selectors.json`, so later workstreams can rename classes without touching
assertions. Wording that waits on the founder is marked `data-proposal` in the build and
listed in every report. No new dependency is added; the one check that needs an
independent QR reader reads "not run" until one is present, never "pass".

### W1 · phone truth and the sweep (`specs/W1-phone-truth-and-sweep.md`)

The couple's page is laid out against the phone's visible screen (the small-viewport unit
with a fallback), as three blocks (words, object, actions), with a fit that steps the
card between its native sizes and never scales it. The dead end is rebuilt words first.
The dead tap zone around the card goes. The venue's shelf gets a compact form and the
square's flight runs at every size. A sweep table gives each of the 40 minors one owner
and one check. W1 owns `__gift.fit()`.

### W2 · the couple's opening (`specs/W2-the-opening.md`)

The envelope arrives sealed and waits. The seal is a real button. Three versions of the
opening (A, B, C) are built from one engine in separate exploration files for the
founder's pick; only the picked one lands. One timeline of 2400 from the press. The seal
lifts whole and comes to rest in the place W4 defines. "Start your plan" is live from the
first frame. Reduced motion is three stills. The code is not in the document until the
card is out and settled. W2 owns `__gift.open()`, `__gift.openState` and `?opened=1`.

### W3 · motion (`specs/W3-motion.md`)

One set of limits, L1 to L6, for how fast and how far anything may move between frames,
written once into `gate/limits.json` and obeyed by every other spec. The mint is retimed
inside its 1400 so the eye can follow the square. The turn becomes one sampled path that
reverses from where it is. The hand-off at Start becomes a sheet with no blank frame.
Its small first pass ("pass 0": shared helpers and the limits file, nothing visible)
lands before W2 so W2 builds to the limits.

### W4 · the object (`specs/W4-the-object.md`)

The card's back becomes the cover of their plan: their names as its title, a blind field
of pressed squares, one white square that is theirs, and the code set small as a spare
key. The envelope is drawn as one construction. The seal has one contract (its markup,
its shadow states, the blind seat on the card's front where it rests after opening). The
card sits flat on whole pixels at rest and grows on its proportion when text is spaced
out. Its small first pass ("pass 0": the seal and seat contract) lands before W2. The
cover is explored in its own file and shown to the founder before it lands.

### W5 · the venue's flow and the journey's ends (`specs/W5-journey-ends-and-venue-flow.md`)

In two parts. W5a, the venue's flow, needs only W0 and W1: counts for the second give of
a session, a typed duplicate and a misread date are caught, corrections are possible while
a plan is not started, the handover keeps the envelope sealed and offers a message to
copy, and the venue's next visit shows "Started" with the day. W5b, the ends, comes after
W4: the message as it arrives on a phone, the first screen inside the plan, the email,
and a print that folds on a real office printer.

### W6 · the presentation (section 13 of this plan)

The presentation page and the private artifact are rebuilt from the real file after each
accepted step. Fable 5.2 does this itself.

## 5. The order of passes

One writer at a time on `gift/gift-h.html`. Explorations live in their own files and never
touch the baseline. The order below satisfies every dependency the specs state; where a
spec's own section 11 gives a different order, this table wins.

| Step | Pass | What lands | Needs | Stops for |
|---|---|---|---|---|
| 1 | W0 pass 1 | The gate's runner, catalogue and data; the red-first proof on `89742348` | Nothing | Reviewer confirms the seven reproduced numbers |
| 2 | W0 pass 2 | Whatever the proof run shows did not reproduce, answered row by row | 1 | |
| 3 | Amendments | One commit to `GIFT-BRIEF.md` with every unconditional amendment (section 9). Written by Fable 5.2 | 2 | |
| 4 | W1 | Phone layout and fit, dead end, shelf and flight at every size, the sweep | 3 | |
| 5 | W3 pass 0 | Shared motion helpers; the values in `gate/limits.json` confirmed against L1 to L6 and nine keys added (J8). Nothing visible changes | 4 | |
| 6 | W2 X1 to X3 | The three openings, in `gift/explore/open-a.html`, `open-b.html`, `open-c.html`, with the compare page `open-compare.html`. Each draws W4's seal and seat contract, and the no-seat form under `?seat=0` | 5 | **Pack 1** and the hand check on two real phones |
| 7 | W5a passes 1, 2 | The venue's flow: counts, duplicate and date reading, corrections, sealed handover, "Started" on the next visit | 4 | **Pack 2** |
| 8 | W4 pass X | The cover, in `gift/explore/w4-cover.html` | 4 | **Pack 3** |
| 9 | W4 pass 0 | The seal and seat contract on the baseline, in the form pack 1 chose | Pack 1 | |
| 10 | W2 B1, B2 | The picked opening on the baseline. Then a short W0 pass retires the legacy auto-play path from everyday runs | 9 | |
| 11 | W3 passes A, B, repair | The mint, the turn, the hand-off sheet, the limits met everywhere. The hand check is repeated on the built opening (J27) | 10 | |
| 12 | **Panel one** | Six blind seats on the real file, each finding met by a refuter; confirmed findings fixed or routed | 11 | |
| 13 | W4 pass 1 | One envelope construction, the light, a card flat at rest, growth under text spacing | 12 | |
| 14 | W4 pass 2 | The cover as picked, its words as approved, then its fix pass | 13, pack 3 | |
| 15 | W5b passes 3, 4, 5 | The message scene, the first screen inside the plan (its arrival only in `gift/explore/w5-home.html`), the email, the print, then one short pass for what the test prints show | 14 | **Pack 4** and the test prints |
| 16 | W6 | The presentation page and artifact, complete | Each accepted step | |
| 17 | **Panel two** | Six blind seats and refuters on the finished journey; fix; then the honest ending | 15, 16 | The founder's lock |

Steps 7 and 8 are placed where they are so that the build keeps moving while the founder
looks at pack 1. They do not depend on the founder's answer. If the founder answers quickly they still land
before step 9. Packs 2 and 3 can be read in one sitting.

Three stops need a person rather than a decision: the ten-minute hand check on one iPhone
and one Android phone, served on the local network only, before pack 1; the copied
message pasted on two real phones; and test prints on real office printers before the
fold is called proven. The gate cannot see a real phone's bars, a real screen reader, a
real printer or a real mail client, and its report says so.

A yes to a new arrival (pack 2 item 2.2, pack 4 item 4.4) adds one short pass each, to make
that arrival play in the build.

About 24 build passes. Each is one Opus 5.5 agent, then a review. It is several sittings
of work, not one run. It can be stopped cleanly after any accepted step, because every
accepted step is a commit that passes the gate.

## 6. The contract for every Opus pass

These hold for every pass. The pass brief (appendix A) repeats them.

**Scope**

- Build only the steps the brief names, from the named sections of one spec. Do not fix
  something outside them, however obvious; report it.
- Touch only the files the brief lists. For a baseline pass that is `gift/gift-h.html`,
  the gate's files for that pass's own rows, and the pass's own section of
  `gift/gift-h.notes.md`. For an exploration pass it is the exploration file only. W0 pass 1
  may also edit the lab's `.gitignore`.
- Never edit `GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or
  `gift/audit-h/elevate.config.json`. List in the report the stills, moments, states and
  sizes the presentation needs; the reviewer applies them (section 13).
- New gate row ids, roles and limit keys are fixed in the brief. Do not pick a next free
  id, rename a key in `gate/limits.json`, or add a name to the sampled list.
- The plan wins over the spec, and the names of section 7 and the glossary win over any
  name in a spec. If the
  spec cannot be built as written, stop and report what was found. Never weaken an
  assertion to make it pass, and never edit `gate/expect-baseline.json` to hide a red row.
- Do not commit, push, publish or open a pull request. Leave the work in the working tree.
  The reviewer commits an accepted pass.

**The locked system** (`GIFT-BRIEF.md` T1, unchanged this round)

- The 18 colours, Geist and Geist Mono at 400 and 600, the size steps, the radii.
- Durations 0, 80, 140, 220, 360, 400, 500, 560, 900; 1200 and 1400 only as a moment's
  total; staggers 16, 40, 80; two curves, `--ease` and `--travel`. A sampled path is
  allowed only for the names in the build's `SAMPLED` list (section 9, amendment on two
  curves).
- Opacity and transform only, in scripted motion, transitions, hover and focus alike. No
  filter, blend, colour mixing, fixed positioning or moving sheen.
- Reduced motion is opacity of at most 220 and nothing else.
- No new dependency, no network request, one self-contained file.

**Words**

- Plain, sentence case, no exclamation marks, no em dashes. Say "plan".
- None of the words banned in T2. No price, no cost sentence, no length line on paper.
- Any sentence the founder has not seen is marked `data-proposal` and listed in the pass
  report. A sentence in `gate/copy-lock.json` does not change without the founder.
- Invented venues and couples only. No real names, places, codes or addresses.

**Privacy and custody**

- The code never appears in a log, a URL, an attribute or the document before the moment
  the spec says it may. The link appears only where T4 allows.
- A venue's view shows only what it entered, the plan's state and a day. Never a time of
  starting, never anything from inside a plan.

**The machine**

- One browser at a time. Take the lab's lock (`gift/.shoot.lock`, stale after six minutes)
  before any browser run and release it after. Check free memory first; this machine has
  16 GB shared with other work.
- Run scripts from the lab folder. Write run evidence outside the repository unless the
  brief names a path inside it.
- No machine paths, real people's names or prices in any file bound for the repository.

**Honesty**

- Report only what was observed on the final state of the files. A number that was
  computed and not measured is labelled computed.
- If a check could not run, say "not run" and why.

## 7. Shared names (the glossary every spec obeys)

The full glossary is `gift/plan-r2/GLOSSARY.md`: every `__gift` member, URL parameter,
scene, hook and gate role; the seal traced through every state of the journey; every
moment with its total and its owner; and the limits. It was drawn from the six specs by
the join audit and corrected by section 8. A pass brief names the rows its pass creates
or uses, and a name that is not in the glossary is not added without the reviewer.

The names most likely to be got wrong, because an earlier draft of some spec used another:

| Thing | The one name | Not |
|---|---|---|
| The opening's state | `data-cp-open` on `.cp-page`: `sealed`, `pressing`, `opening`, `out`, `settled` | `data-open` as a state |
| The open control | `button#open-seal[data-open]`, caption `[data-open-cap]` | |
| The opening's API | `__gift.open(by)`, `__gift.openState` (`sealed`, `opening`, `open`), `__gift.idleOpenMs`, `?opened=1` | |
| The seal's layer on the envelope | `.o-sealb` | `.o-seal` |
| The seal | `.seal > .seal-sh.is-rest + .seal-sh.is-up + .seal-face`, from `sealHTML(kind)` with kind `"w"`, `"k"` or `"f"` | `.is-lift`, `.sh-air`, `.sh-rest`, half seals |
| Where the seal rests | `[data-seal-seat]` on the card's front; the kept seal is `.seal.is-k`; `__gift.sealSeat()` | `.f-sq`, `[data-sq]`, `--sq` |
| The square on the sign-up still | `[data-su-seal]` | `data-su-sq` |
| A sampled path | `sampled(name, el, d, delay, fn, o)` with one of seven names (J2) | a call without a name |
| The card while turning | `.obj.is-turning`, set by every caller that rotates it | |
| The page's fit | `__gift.fit()` is W1's; the object's is `__gift.objFit()` | two `fit()` |
| A proposal | `data-proposal="<id>"` with the same id in `gate/proposals.json` | `data-g` |
| Gate row ids | `MOT-nn`, `OPEN-nn`, `OBJ-nn`, `PH-nn`, `VEN-nn`, `END-nn`, `COPY-nn` as W0 numbers them | `MO-nn`, "the next free id" |
| Gate stages | `W0, W1, W3-0, W2-X, W5a, W4-0, W2, W3, W4-1, W4-2, W5b` | `W0` to `W5` |
| Packs | Pack 1, 2, 3, 4 as section 11 numbers them | "pack A", "pack B", "pack C" |

## 8. Rulings on the joins between specs

The six specs were written and revised in parallel, so they were audited at their joins by
four readers (names and the gate; the seal and the object; time and the brief; order and
ownership). The audit found 86 places where two specs disagreed, many of them the same
disagreement seen from two sides. The full record, with the exact replacement text for
each, is `gift/plan-r2/joins-audit.json`. Every replacement in it is applied to the specs,
except where a ruling below says otherwise. The rulings below are the orchestrator's and
win over the audit, the specs and each other in the order written.

| | Join | Ruling |
|---|---|---|
| J1 | Start pressed while the opening is under way | One design. The opening is W2's, so W2's tail ends it: every part the opening was moving finishes its own move at normal rate inside `opening.tailMaxMs` (360, J23), the card on the named path `card-home`. The seal is not the tail's: W3's hand-off reads the painted seal's box at the press and carries it. The hand-off's 900 runs from the press and the address is set at the press. No playback rate changes, there is no `hurry()`, no ghost and no `freeze()` for this case. One assertion holds it (W3-38, cited by OPEN-07): no rate change logged, every animation created by the press ended within 360, exactly one seal painted in every sample, everything ended within 900. This replaces the audit's `time-3` and its 220 cross-fade |
| J2 | The closed list of sampled paths | Seven names, owned by W3: `turn`, `turn-back`, `flight`, `seal-home`, `seal-start`, `seal-in`, `card-home`. One signature for every caller: `sampled(name, el, d, delay, fn, o)`. It throws on a name off the list. `limits.paths.allowed` holds the same seven. Version B's flap and dip (`hold-flap`, `hold-dip`) exist only in `gift/explore/open-b.html`, are stated in pack 1 as B's cost, and join the list only if B is picked |
| J3 | The seal's layer and its shadow | The whole seal lives in `.o-sealb` (W2's layer, the baseline's name). There is no `.o-seal`. The raised shadow is `.seal-sh.is-up`, the resting one `.seal-sh.is-rest` (W4's names). The opening's state is `data-cp-open` on `.cp-page`; `[data-open]` is the button and nothing else |
| J4 | Who removes the ampersand from every seal | W4 pass 0, which lands directly before W2's baseline build. W2 deletes none. W2's exploration files copy W4's seal and seat contract verbatim, so they never show it either. W5b later removes the old stand-in element itself |
| J5 | The square's hook on the sign-up still | `data-su-seal`, W3's name, because W3 lands first. W5b draws its square with that hook, outside every `[data-su-in]` group. One gate role |
| J6 | If the founder declines the seat on the card's front | One fallback: the seal presses back onto the pocket and leaves with the envelope; no kept seal; `sealSeat()` returns null; the hand-off starts from `[data-own-square]`. W4's small marker form is withdrawn, and no spec draws "a smaller square". Pack 1 shows the seat beside this one alternative, both drawn in W2's exploration files (`?seat=0`) |
| J7 | The gate's stages | `gate/stages.json` order is `W0, W1, W3-0, W2-X, W5a, W4-0, W2, W3, W4-1, W4-2, W5b`, with each row's owner split to match. `W2-X` holds no baseline rows |
| J8 | `gate/limits.json` | W0 owns the file and every key name; the workstream that owns a number owns its value. Nothing is renamed or removed. W3 pass 0 confirms values and adds only: `flight.minVisibleMs` 400, `flight.minVisibleMsBelow768` 300, `flight.maxHoldMs` 140, `turn.minDegAt17` 1, `turn.clearPx` 4, `turn.reverseMaxCarryDeg` 8, `story.strikeMaxMs` 80, `story.strikeNearShare` 0.1, `paths.allowed`. One key per number: the opening's keys keep W0's names with W2's values |
| J9 | The ladder row (MOT-15) | A duration is held to the ladder. A delay is a start time and is not. 1200 and 1400 appear only as a duration that spans a whole moment. On the baseline, more than two keyframes only on a role in `limits.sampled`; on the build from W3 pass 0, more than three only on an animation whose id is `path:<name>` with the name on the list of J2 |
| J10 | The handover press | W5a's, inside the brief's 360, under the one key `budget.pressMaxMs`. `ven.pressStillMs` is dropped. W3 builds none of it and its own figures for the press are deleted |
| J11 | New moments before the founder answers | No new moment plays by itself until the founder says yes (FD3). The register opens settled; its 440 arrival is built and plays only on `__gift.replay()`, so pack 2 can show it. `home` opens settled; its 1060 arrival is asked in pack 4, when `home` exists, and is built only in the pack's exploration copy until then |
| J12 | Gate row ids | W0 owns every id and an id is never reused. W2's new rows are OPEN-17 to OPEN-28 as the audit maps them; W1 cites MOT ids, never "MO"; W4's OBJ-17 to OBJ-39 are reserved as numbered and W1-X01 is OBJ-40, owner W4; PH-06 keeps its meaning and W1's size floor is its clause `PH-06.fit`. No builder picks "the next free id": new ids are fixed in the pass brief |
| J13 | END-05 and END-06 | END-06 (how often the venue is named on the couple's first screen) is W2's and is met whichever heading stands. END-05 (the page's heading against the email's subject and heading) is W5b's and is met on the email's side. If the founder declines the new heading at pack 1.4, the page half of minor C-10 is recorded as not built, with the founder's reason |
| J14 | Proposals | Every sentence that waits on the founder carries `data-proposal="<id>"` in the build and has an entry of the same id in `gate/proposals.json`. COPY-10 fails if either is missing its pair. An approved sentence loses the attribute and moves to `gate/copy-lock.json` in the same commit. There is no `data-g` anywhere; roles in `gate/selectors.json` are the only link between the gate and the build |
| J15 | Who touches which file | Builders commit nothing and never edit `GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`. A builder lists in its report the stills, moments, states and sizes the presentation needs; Fable 5.2 applies them as W6. A builder may edit its own section of `gift/gift-h.notes.md`, and W0 pass 1 may edit the lab's `.gitignore` |
| J16 | V13, V14 and V16 (the legend, the give captions, the register's head count) | W5a builds all of them. W1 builds none |
| J17 | Brief rows that hold a number the founder has not seen | The sealed arrival of 560, the idle open after 4000 and the reduced-motion opening's 1560 are built in the explorations and written into the brief only after pack 1. The step 3 commit carries no row that states an answer the founder has not given |
| J18 | The show view's rise | Built on `--travel`, as the brief says. It is not a story move, so limit L6 does not apply to it. No amendment |
| J19 | The card's proportion under spaced text | 1.41 within 0.02 at every size, as W4 holds it. The looser allowance below 768 is removed from the gate |
| J20 | The email's lift | W5b's, stated in full in W5: the seal lifts 20 px in the mail-size drawing, every animation has two keyframes and a ladder duration, the whole beat ends by 1140 inside the 1400. One figure, one key |

The specs were then patched and checked against these rulings. That check closed 82 of the
86 and raised the smaller joins below, which are ruled the same way.

| | Join | Ruling |
|---|---|---|
| J21 | The ladder row while old and new motion coexist | MOT-15 has two clauses. `.kf` allows the baseline's form (no `path:` id, on a role in `limits.sampled`). `.legacy` forbids it and is due at stage W3, and at W5b for the email's two animations. So the row is not red between W3 pass 0 and the passes that route each animation through `sampled()`. `linear` is allowed between samples on a `path:<name>` animation. Exactly three keyframes are allowed only where the first and last are equal; that binds every workstream |
| J22 | The `turn-reverse` entry in `limits.rate` | It stays in the file, because the baseline proof still reverses and nothing is removed (J8). From W3 pass B the build logs no rate change at all, held by MOT-09 |
| J23 | J1's "ended within 360" | Means every animation the tail creates. The hand-off's own sheet and seal run their 900 from the same press |
| J24 | Start pressed during the reduced-motion stills | W2's rule: the leaving copy is painted settled, no tail runs, and the hand-off's reduced form takes over. W3's reduced table says the same |
| J25 | The throat while the envelope leaves | W4's mechanism, added beside W2's timeline with no row or time of W2's changed: `.o-liner` held at 1 for 900 from `LEAVE`, `.ol-hinge` held at 1 for 560 from `LAYBACK`, and `.env-out .ol-hinge { opacity: 0; }`. Both holds are created in the press call. OBJ-38 is the test |
| J26 | The declined-seat form, everywhere | If the founder declines the seat (pack 1.2): no seat element, no kept seal, `sealSeat()` returns null. W4 4.3 carries that form of the contract and pass 0 builds whichever form was chosen. OPEN-13, W2-08, OBJ-37, W3-39 and END-07 each carry a declined form (after the opening settles, no seal is painted). Rows with nothing left to measure are retired by the reviewer through W0's procedure. At Start from the opened front there is then no seal to carry: the still's square fades in over 140 from 760, so it has landed by 900. The flight from `[data-own-square]` applies only from the back, once W4 pass 2 has landed it |
| J27 | The seal between steps 10 and 11 | Accepted and recorded: after W2 lands and before W3's hand-off does, Start pressed before the seal has landed shows the seal reach its seat in one frame. Nothing is added to hide it. The artifact is not republished for the couple's Start until step 11, and the repeat of the hand check moves to after step 11 |
| J28 | Row ids, one table | W0 section 7 and 7.1 are the only id table. The glossary's "new ids" rows point to it. W3-13, W3-16 and W3-35 fold into MOT-20, MOT-19 and MOT-11; W3-10, W3-22 and W3-51 to W3-53 take the ids W0 7.1 gives them; W3-60 does not exist. W4's OBJ-17 to OBJ-40 carry the stages W4 7.1 assigns (W4-0: OBJ-31; W4-1: OBJ-25, 26, 28, 29, 30, 32, 33, 37, 38, 39; W4-2: OBJ-17 to 24, 27, 34, 35, 36, 40), with OPEN-05 for a started dead end and VEN-04 at W4-1. END-02, END-04 and QR-01 are split into `a` and `b` clauses by W5's Part column. The MOT-14 role is `kit-first` |
| J29 | New limit blocks | W0 names two blocks as the owning specs wrote them: `shelf` (`tile`, `centresMax`, `centresMin`, from W1 7.1) and `object` (`growMax`, `fieldWhole`, `fieldForbidden`, `fieldContrast`, `textBackdropLumMax`, `seatClearPx`, `roomBesideMax`, from W4 7.1). The opening's reduced total has one key, W0's; W2 adds only `linerHoldMs` and `linerHoldMsHeld` |
| J30 | `data-cap` | Stays the baseline's hook on the mint's caption, which W3 animates. The fit's cap on `[data-cp-stage]` is `data-fit-cap` (W1, W2, the glossary) |
| J31 | The couple's scenes | `COUPLE` is `redeem`, `flipped`, `start`, `gone`, `home` and `message`, so both new scenes are drawn without the venue's shell. `message` has no moment |
| J32 | The gate on exploration files | An exploration file is run with `--stage=W2` (or its owner's stage) under `--file`; `W2-X` is the baseline's stage after an exploration pass. `gift/explore/w5-home.html` is added as W5b's exploration copy (J11). On `gift/explore/open-b.html` MOT-15 reports `hold-flap` and `hold-dip` as off the list; the reviewer accepts exactly that red and it is shown in pack 1 as B's cost |
| J33 | Spoken sentences | A sentence that is only spoken (a live region or a label) cannot carry `data-proposal`. It has an entry in `gate/proposals.json` marked `spoken`, and is listed in the pass report |
| J34 | Pack 4's two proposals in new surfaces | The email's button label and the link preview are drawn as proposed, marked as proposals, with the brief's form one parameter away (`?btn=start`, `?preview=generic`). Pack 4 shows both. If the baseline heading stands after pack 1.4, the email's subject is the proposal `email-subject` ("Your wedding plan from Glenmara House"), shown with item 4.2, so END-05 can be met |
| J35 | Whose D numbers | In this plan the founder's decisions are FD0 to FD8. A spec's own D numbers are its delegated decisions |
| J36 | The mint's contact shadow | W3's mint table is the authority for the seal's shadow at contact; W4's contract sets no fill mode on it. If the seal's two shadow layers are missing when W3 builds, W3 stops and reports |
| J37 | The seal's halves | The half seals and the break (`.brk`, `BRK`, `.seal.is-t`, `.seal.is-b`) are removed by W2 in B1, with the auto-play path that used them. W4 removes the ampersand only (J4) |
| J38 | Retiring a row | Only the reviewer retires a row, through the `retired` field of W0 4.11 with a reason. There is no `gate/retired.json`. If the small cover's note cannot fit, the builder stops and reports, and the small cover without the line goes to the founder in pack 3 |
| J39 | Reviewing a pass | A pass is reviewed in the working tree on top of the last accepted commit; the gate's report carries `dirty: true`, and the red-first proof uses `--rev=<the commit the pass started from>` |
| J40 | The small cover's note | "A spare key, for Settings." as the proposal `w4-note-s`, measured in W4 pass X and put to the founder in pack 3 item 3.3 |


Ownership, so nothing falls between two specs:

| Findings | Owner |
|---|---|
| 1, 5, 14, 26 | W1 |
| 2, 3, 4, 8 (behaviour), 12 (the arrival) | W2 |
| 15, 16, 28, 7 (the motion from the card to Start), 12 (other moments) | W3 |
| 6, 8 (craft), 9, 13 (the slot only), 20, 27, 29, 30, 31, 32 | W4 |
| 7 (what Start lands on), 10, 11, 17, 18, 19, 21, 22, 23, 24, 25 | W5 |

Finding 13's sentences are not built until the founder rules (FD5). Of the 40 minors, W1's
sweep table names the owner of each, with these corrections: V11 to V14 and V16 are
W5a's; C-10 is W2's on the page and W5b's in the email; C-12 and R11 are W1's structure
with W4's words; V15 (hiding the email choice) is the only one not built, because it
changes brief C6, and it is put to the founder in pack 2. Ideas: A is W2; B is W2, W4, W3
and W5b in that order along the journey; C's first half is W4 and its second half is not
built (FD4); D is W5b; E is W3; F is W2 and W5; G is W0.

## 9. Brief amendments, merged

`GIFT-BRIEF.md` is edited only by Fable 5.2. The rows marked "step 3" go in as one commit
before W1 starts. An amendment states the requirement; the gate's row for it is red until
the pass that owns it lands, which is the point of proving the gate red first. A row that
states an answer the founder has not given waits for that answer. The numbers are the
audit's, so each row can be traced in `joins-audit.json`. No row changes a ladder step, a
curve or an existing budget.

**The opening (owner W2)**

| # | Where | Change | Authority | When |
|---|---|---|---|---|
| 1a | Section 6 redeem, C10, the arrival row of section 9 | The envelope arrives sealed and waits. The couple open it. The 2400 runs from their press | FD1, FD3 | Step 3 |
| 1b | The same rows | The sealed arrival takes at most 560; the envelope opens by itself after 4000 without a touch; on a phone the heading is readable by 2400 from the press | New numbers, shown in pack 1 (J17) | After pack 1 |
| 2 | Section 9, "any press settles everything" | True on the venue's side. On the couple's side no input lands a moment; a press on a control does that control's job; Start pressed during the opening is J1 | Review section 5 item 2 | Step 3 |
| 3 | Section 10, redeem under reduced motion | Three stills (sealed, opened, the card), each exchange a fade of at most 220. Its total of 1560 is recorded after pack 1 | Finding 12 | Step 3; the total after pack 1 |
| 4, 18 | Section 6 redeem | The way to turn the card is shown once the card is out and is live at 2400. Start is live from the first frame throughout | FD1 | Step 3 |
| 5 | T8 | Opening is a real button named by its caption, with Enter and Space, a 44 px target, a visible focus ring and a polite sentence at its start and end | FD1 | Step 3 |
| 17 | The line on what plays on load | Mint plays on load. Redeem plays its sealed arrival on load and the opening only on the couple's press or after the idle time. Every other scene opens settled | FD1 | Step 3; the words "or after the idle time" after pack 1 (item 1.5) |
| | Heading on the couple's page | Not quoted in the brief, so its answer at pack 1.4 changes no row | | |

**Motion rules (owner W3)**

| # | Where | Change | Authority | When |
|---|---|---|---|---|
| 6 | Section 9, two curves | A path sampled into keyframes is allowed for the seven names of J2 and nothing else. It reports `--travel` and a ladder duration. Recorded as a delegated reading of the rule, shown as work after step 11; if the founder objects, the list is cut to `turn` and `turn-back` in one repair pass | Finding 28 (the turn), findings 3, 15, 16 (the square) | Step 3 |
| 7 | Section 9 | The speed and smoothness limits L1 to L6 are added. They bound speed and step, never duration | Findings 15, 16, 28 | Step 3 |
| 8 | T10, "nothing else moves" | Read as nothing else changes place or state; three neighbouring squares may give by 2 px and return within 220 | Idea E | Step 3 |
| 9 | Section 10, mint under reduced motion | Each fade at most 220, in the order of the wave, the last starting at 120 | Finding 12 | Step 3 |
| 10 | Section 9, the turn row | No rule change. Recorded: a reversal is a new path of 360, 560 or 900 from the angle and speed at the press. Shown as work after step 11 | Finding 28 | Step 3 |
| 11 | Section 9, the gift row | No rule change. Recorded: on a phone the contact is at 500 inside the same 900; the 1400 form is used from 768 wide. Shown as work after step 11 | Minor R04 | Step 3 |
| 19 | The show view's rise | No amendment: built on `--travel` as the brief says (J18) | | |

**Budget table, rules and the gate (owners as named)**

| # | Where | Change | Authority | When |
|---|---|---|---|---|
| 12 | Section 9, the handover row | No change. 360, with Copy live at once (J10) | FD3 | |
| 13a | Section 9 table | Adds the register's arrival, still by 440 | Finding 21 | After pack 2, on a yes |
| 13b | Section 9 table | Adds the arrival inside the plan (`home`), still by 1060 | Finding 7 | After pack 4, on a yes |
| 14 | Section 9, "any press settles the moment" | A resize is not an input: it settles nothing and repaints only when the width class changes (W1) | Section 9 itself | Step 3 |
| 15 | Section 9, opacity and transform only | Covers CSS transitions, hover and focus states as well as scripted motion, with no exceptions (W0, W1) | The lock; minors R07, MO-14 | Step 3 |
| 16 | Section 13 and the audit sizes | `gift/check-gift.mjs` is a check and its report is part of every pass. Gated phone sizes 390 by 664, 360 by 640 and 375 by 553 are added, and 320 by 640 for reflow (W0, W1) | Idea G, finding 1 | Step 3 |
| 24 | The 18 colours | System colour keywords are allowed inside the forced-colours block only (W1) | Minor R12 | Step 3 |

**Layout and the object (owners W1 and W4)**

| # | Where | Change | Authority | When |
|---|---|---|---|---|
| 20 | Section 6 redeem | On a phone where the M card would not otherwise fit, the heading steps from 28/36 to 20/30, and the sub line and privacy line may sit below the first screen. The length line stays on the page once | Finding 1, FD5 | Step 3 |
| 21 | Section 6 redeem and flipped | On a phone, one compact labelled turn control under the card; the coarse-pointer hint string is retired | Minors C-12, R11 | Step 3 |
| 22, 33 | Section 6 gone | Words first at every width; S under 768; for a started plan, an opened lined envelope with the seal's bed and no seal | Finding 5, minor CR-13, FD2 | Step 3 |
| 23 | Section 6 mint below 1200 | The phone order, compact tiles of 12, 9 and 7 px, and the flight always runs. T10's 80 squares are unchanged | Finding 26 | Step 3 |
| 25, 31 | The size table in the notes | The S envelope is 216 by 306; the envelope's radius is 2 on all four corners; the new object tokens | Findings 29, 31 | Step 3 |
| 26 | T4 | On the couple's page the code enters the document at the first turn to the back, not from load | Minor R16 | Step 3 |
| 29 | T8 | The card is under a 3D transform only while a turn runs or is held; at rest both faces are flat and on whole pixels | Finding 31 | Step 3 |
| 34 | C2 | One light from the top left; a still floor and contact shadow are part of the object; no highlight moves with the turn | Minor CR-08 | Step 3 |
| 32 | The notes and the description of the card's front | There is one seal. It lives on the envelope until the couple open it, then rests in the blind seat on the card's front. It is never broken. If the seat is declined: then it leaves with the envelope (J6) | FD2 | After pack 1 (item 1.2) |
| 27, 28, 30 | Section 6 flipped; T2 and T9; the hint | The cover's must-show list is reworded; a decorative field of squares is allowed on the cover; the hint names what is on the back without naming the code | The cover pick | After pack 3 |
| | C4 and T2 on length and cost | No change. No cost sentence, and no length line on paper, until the founder rules (FD5) | | |

**The venue's flow and the journey's ends (owner W5)**

| # | Where | Change | Authority | When |
|---|---|---|---|---|
| 35 | Section 6, "exactly these nine" | Adds the scenes `message` and `home`, each with a must-show list. `home` opens settled (J11) | Findings 7, 10, idea B, FD8 | Step 3 |
| 36 | Section 6 | Adds `register`, a labelled stand-in for the venue's register at rest | Finding 21, FD6 | After pack 2 (item 2.1) |
| 37 | Section 6 mint and section 8 | The register line's vocabulary: "Not handed over yet", "Shown today, 10:40", "Marked handed over · Today" | Finding 21 | Step 3 |
| 38, 39 | Section 6 handover | Shows the sealed state before the press; the envelope stays sealed in both states. Must show Copy a message, a line to read out, Done, Give another, and, while the plan is not started, Change their names or date and Take it back | Findings 10, 17, 21, 22, 24 | Step 3 |
| 40 | Section 6 handover, Copy | The clipboard may also hold exactly the message: one sentence, one space and the link | FD8 | Step 3 |
| 41 | The same | The approved sentence, word for word | FD8 | After pack 4 (item 4.1) |
| 42 | Section 6, print | Clear margins; text under 17 px is solid ink; no length line on paper. A fold only, with fold marks and no crop marks, is written in once the test prints confirm it | Finding 25, idea D, FD5 | Step 3; the fold after pack 4 (item 4.5) |
| 43, 47 | Section 6 email; T4 | The image is also a link with the same address as the button, and T4 allows that address there | Finding 11 | Step 3 |
| 44 | Section 6, the email's button | "Open your plan" in place of "Start your plan" | Finding 11 | After pack 4 (item 4.2) |
| 45 | Section 6 start | The stand-in's object is the square alone, whole, with no ampersand and no names | Finding 7, FD2 | Step 3 |
| 46 | T4 | The link may appear as text in `message`, in the bubble only, never in the preview | Finding 10 | Step 3 |
| 48 | T5 | A "Started" line shows a day and never a time, and no venue page changes while it is open | FD6 | Step 3 |
| 49, 50 | T10 counts; the clock of section 8 | The second give, a take-back and the Started state; the message at 10:42, the start on Thursday 15 April 2027 and the venue's next visit on Friday 16 April 2027 at 09:15 | Findings 17, 18, 23, FD6 | Step 3 |
| 51 | Section 12 | The new state aliases | | Step 3 |
| 52, 53 | Section 5, proposals | P7 to P9 (changing names or a date after a give, the handed-over flag, the duplicate check) and P10, P11 (the link preview's tags, the card kept inside the plan), each a proposal for the App with work behind it | Findings 7, 10, 17, 18, 21 | Step 3, as proposals |

Not a brief rule: the build's header comment and `gift/gift-h.notes.md` change "broken by
the couple" to "lifted off whole by the couple" in the pass that lands the opening (FD2).

## 10. How each pass is reviewed

Fable 5.2 reviews every pass before it is committed. The review is the same each time.

1. **Read the diff.** Every changed line, against the spec's design and build notes. Any
   file outside the brief's list is a rejection on its own.
2. **Run the gate on the result.** The pass is reviewed in the working tree, on top of the
   last accepted commit (J39). `node gift/check-gift.mjs --stage=<this stage>` must
   exit 0. `--stage=all` must show only rows owned by later stages as red, and no row that
   was green before may be anything else now (the ratchet).
3. **Rerun the proof.** `--rev=89742348 --expect=gate/expect-baseline.json` must still
   exit 0, so the gate itself has not been bent.
4. **Look.** The gate's frames for the pass, and fresh frames of the states the pass
   touched at 1440, 1024, 768, 390 by 664 and 360 by 640, read by eye against the spec and
   against the previous accepted frames. Motion is read as sampled frame strips and at
   real speed in the browser, with reduced motion on and off. A passing gate with a
   picture that looks wrong is a rejection.
5. **Check the words.** Every visible string against the copy rules and the lock; every
   new sentence marked as a proposal.
6. **Check what must not regress.** The spec's section 8 list, and `REVIEW.md` section 3.
7. **Decide.** Accept and commit with the gate's report; or return it with findings that
   each name the place, what was seen, and what would make it right.

A returned pass gets at most two fix passes from Opus 5.5. If the third result still
fails, Fable 5.2 stops, writes down what is wrong with the spec or the approach, and
either repairs the spec and reissues the pass or makes the fix itself. A spec that turns
out to be wrong is corrected in `gift/plan-r2/specs/` in the same commit as the fix, so
the plan never disagrees with the build.

After a pass is accepted: commit, push, update the run desk, and where the pass changed
something the founder can see, rebuild the presentation (section 13).

For the three largest passes (W2 B1, W3 pass B, W4 pass 1) a second reader is added: a
fresh Fable 5.2 agent given the diff and the spec, not the first reviewer's notes, and
asked what is wrong with it.

## 11. What the founder is shown, and when

Four packs. Each is one rendered page from the real files, with the question beside the
thing it is about. Nothing in a pack is on the baseline until it is answered, unless it is
marked "shown as work", which means it is a delegated decision the founder can overturn.

### Pack 1 · the opening (after step 6)

| | The founder sees | The founder decides | Until then |
|---|---|---|---|
| 1.1 | Versions A, B and C of the opening, on a phone and at a desk, at real speed. Each is shown with its time line, because three numbers are new: the sealed arrival (560), opening by itself (after 4000) and the reduced-motion form (1560 in all). B also costs a hold inside the 2400 and two more sampled paths | Which one | Steps 9 and 10 wait |
| 1.2 | The seal resting whole on the card's front in a blind square at seal size, beside the one alternative: no seat, where the seal presses back onto the pocket and leaves with the envelope | Whether the seal rests on the card | The recommended form is drawn in the explorations |
| 1.3 | The seal's plain pressed face at three times size, with no mark on it | Nothing, unless the founder wants a mark, which would be a new decision (the ampersand is ruled out by FD2) | Plain |
| 1.4 | The heading in two forms: the baseline's words, and "From Glenmara House" over "Orla & Conor, this plan is yours." | Which | The baseline's words stay |
| 1.5 | The envelope opening by itself after four seconds without a touch, and never | Yes or no | Built as yes, as the accepted recommendation |
| 1.6 | Only if B is picked: a short vibration at the moment it opens | Yes or no | Off |

Shown as work at the top of pack 1, not asked: the phone's first screens, the compact turn
control, the phone mint's new order and compact shelf, and the dead end with words first.
One gap is said plainly there: until W4 lands, the small cover on short phones has no line
on what the code is for.

### Pack 2 · the venue's side (after step 7)

| | The founder sees | The founder decides | Until then |
|---|---|---|---|
| 2.1 | A labelled stand-in for the venue's register with one "Give a plan" control, showing "Started" and the day on the next visit (FD6) | Keep or remove. It is not a design for the console's Home | Built; removed on a no |
| 2.2 | One proposed row in the time table: the register's arrival, still by 440 | Yes or no. FD3 says no budget changes without the founder | The register opens settled; the arrival plays only when replayed in the pack |
| 2.3 | Three things the real console would need built: changing names or a date after a give, a "marked handed over" flag, a check for a couple who already have a plan | Whether each is wanted; each has server work behind it | Shown in the gift as proposals only |
| 2.4 | The disabled email choice on the give form | Hide it, or keep it disabled as the brief has it | Kept as the brief has it |

The message's sentence is on the handover kit and so is visible in pack 2. It is read there
and decided in pack 4, after the founder has pasted it into a real thread.

Shown as work with the artifact after step 11, not a pack: the motion paths (the turn, a
second press, the square's flight) at real speed beside the same moves on the plain curve,
and how the cover leaves the screen at Start. The turn's path rests on an accepted
finding. Sampled paths for the square's journeys are the founder's to refuse; the cost of a refusal
is stated beside them.

### Pack 3 · the cover (after step 8, answered before step 14)

| | The founder sees | The founder decides | Until then |
|---|---|---|---|
| 3.1 | The cover in two versions: names at 38 with a three-row bookplate (recommended), or names at 64 with the note moved | Which | Step 14 waits |
| 3.2 | The sentence that tells the couple the plan is one of the venue's own, with two alternates | The words | Marked as a proposal |
| 3.3 | The other new words: the spare-key note and its short form on the small cover, the hint, the title with names off, the sentences read out after a turn | Approve or reword | Marked as proposals |
| 3.4 | The field of pressed squares, said plainly: fifteen whole squares show, the same for everyone, standing for nothing | That this reading of T2 and T9 is acceptable | Step 14 waits |
| 3.5 | The venue's greeting in Geist in place of mono capitals | Yes or no. It changes one line on a face the founder asked to keep | Unchanged |
| 3.6 | Whose square fills when a couple start: the next square in the venue's year as T10 has it, or the couple's own square | Which. The second changes T10 and the console's locked shelf | Built to T10 as written |
| 3.7 | To read, not to pick: two candidate cost sentences, in the exploration file only, and beside them the open question of what a couple is told when the plan's time ends | Nothing now. FD5 stands unless the founder changes it, and showing one needs an amendment to T2 | None shown anywhere else |

### Pack 4 · the ends of the journey (after step 15)

| | The founder sees | The founder decides | Until then |
|---|---|---|---|
| 4.1 | The message as it lands in a phone's thread, with three one-sentence candidates | The sentence (FD8) | Candidate 1, marked as a proposal |
| 4.2 | The email's button as "Open your plan" beside the brief's "Start your plan". If the baseline heading stood at 1.4, also a proposed subject line for the email | Which | The proposal, marked as one, with the brief's form one parameter away (J34) |
| 4.3 | The link preview, which is the App's to build: proposed tags, and whether the title may name the venue before sign-in | Whether it may | The proposal, marked as one, with the generic form one parameter away (J34) |
| 4.4 | The first screen inside the plan as a stand-in, with the kept card carrying their names and date, and its arrival (still by 1060) as a proposed row in the time table | Whether the kept card is wanted (a proposal with App work behind it), and yes or no to the row | Stand-in only; it opens settled |
| 4.5 | The print's fold and the seal on paper as an outline, with the test prints | Approve after the prints | Marked as a proposal |

The founder's own acts, about ten minutes each: the hand check on two phones before pack 1, and
pasting the message and making the test prints with pack 4.

If an answer is slow, the build does not guess. It carries on with the steps that do not
depend on it, and the column "Until then" is what the baseline holds.

## 12. The two blind panels

Run as the `elevate` method runs a round, on the real file, never on frames alone.

- **Seats:** the six of round one (the couple's experience, the venue coordinator, visual
  craft, motion and choreography, rules and accessibility, concept, emotion and brand),
  each a fresh Fable 5.2 agent with no shared context and no knowledge of earlier scores,
  this plan or the other seats.
- **What each is given:** the real file and how to drive it, the brief, the same seat
  brief as round one with the opening now started by a press, and the harder tests that
  round one added (a real phone's visible area, taps during playback, the second give,
  typed mistakes, the whole journey from a texted link).
- **Refuters:** every blocker and major meets a fresh agent whose default is "refuted"
  unless it reproduces the finding on the rendered build.
- **Then:** every confirmed finding is fixed and verified rendered before anything is
  scored again, and each fixed class of defect gains a row in the gate.
- **The score** is the lowest seat. It may fall.

Panel one (step 12) comes when the two lowest seats' work is in. Its findings on work that
has landed are fixed before step 13. Its findings on parts not yet rebuilt (the cover, the
ends) are written into W4's and W5's specs as additions, not fixed twice.

Panel two (step 17) is the closing round on the finished journey. If the gate is not met,
the remaining distance is itemised per seat and the decision to run further rounds goes
back to the founder.

Each panel is about twelve to twenty agents on one browser at a time. It is the most
expensive single step in the plan and is run only at these two points.

## 13. The presentation page and the artifact (W6)

Owner: Fable 5.2. No Opus pass. Files: `gift/build-hybrid.mjs`, `gift/shoot-gift.mjs`,
`gift/audit-h/elevate.config.json`, `gift/hybrid.html`, `gift/shots/` and the pack pages.

The founder sees the work through one private artifact, at the same address every time.
It is rebuilt from the real file after every accepted step that changes something visible,
and it never shows a state the gate has not passed.

What changes in the two scripts, and when:

| After | `shoot-gift.mjs` | `build-hybrid.mjs` |
|---|---|---|
| Step 4 (W1) | Add the gated phone sizes 390 by 664, 360 by 640 and 375 by 553 to the stills; keep 390 by 844 as the tall case | The phone frame is 390 by 664; a size switch offers the short phones |
| Step 6 (explorations) | A `--file` option so the same script shoots `gift/explore/*.html` | Pack 1 is its own page, built around W2's `gift/explore/open-compare.html`, not a tab of the review page |
| Step 7 (W5a) | Stills for the sealed handover, the duplicate and date readings, the second give, the register and "Started" | The venue's group gains those entries; the handover's caption no longer says the card turns |
| Step 10 (W2) | `redeem` is shot sealed, then opened by a real press on the seal, then settled; the moment's strip starts at the press, not at load. `?opened=1` is used only for stills of the opened state | "Open it" reads "Sealed. Press the seal to open it"; the live frame is not auto-played. The couple's Start is not republished until step 11 (J27) |
| Step 11 (W3) | Strips for the mint, the turn, a reversed turn and the hand-off, sampled every 10 ms where speed is the point | Strips show the measured peak speed beside each moment |
| Step 14 (W4) | Stills of the cover at 2x and 3x and under spaced text | The cover's group; before and after of the envelope |
| Step 15 (W5b) | `message`, `home`, the email in its mail sizes, the print as a PDF page image | The couple's group gains "The message" first and "Inside the plan" last, so the page reads as the whole journey in order |

Rules for the page: it is built only by the script from the real file; it carries the
gate's summary (rows green, rows red and their owners) and the date of the last accepted
step; every proposal awaiting the founder is listed with its question; scores shown are
only those a panel gave. The round one review page stays as it is, as the "before".

## 14. Risks and guards

| | Risk | Guard |
|---|---|---|
| R1 | The gate is bent to pass. A builder under pressure edits an expectation or a limit | Proof mode reruns on the baseline at every review. Expectation and limit files change only by the named procedure, in a commit of their own, with a reason |
| R2 | The specs were written from the code and the review's evidence, without a browser. Many figures are predictions | Each spec marks them. The first run of each pass measures them, and the pass report lists predicted against measured. A wrong prediction is a stop and report, never a quiet retune beyond the two tuning points each spec names |
| R3 | The joins. Six specs meet at the seal, the names, the limits and the order | Sections 7 and 8 of this plan. The glossary wins over any spec. Each pass brief names the glossary rows it touches |
| R4 | The phone. Emulation equals the window, so the visible-screen fix is proved only arithmetically | The hand check on two real phones before pack 1, repeated after step 11 on the built opening (J27) |
| R5 | The opening feels slower or fussier than the one the founder liked | Three versions at real speed in the founder's hand before any lands. The auto-open after four seconds is kept as the recommended default. The current opening stays viewable in the "before" page |
| R6 | The cover is a redesign of a face the founder liked | It is built in its own file, shown beside the current cover, and does not land without the founder's pick. The front the founder asked to keep changes by one blind square, also the founder's to refuse |
| R7 | Motion limits make moments feel slow | The limits bound speed and step, not duration. No budget grows (FD3). Where a limit and a budget cannot both hold, the pass stops and reports |
| R8 | One large file, many passes: a later pass undoes an earlier one | One writer. The ratchet. Each spec's "must not regress" list. Small passes |
| R9 | The plan grows. Panel one finds more | New findings are fixed or routed to an existing workstream; a new workstream needs the founder's word |
| R10 | Wording drifts into what is the founder's: cost, length, what a venue sees | `data-proposal`, the copy lock, the banned-word scan, and a row that fails on any digit beside a currency or a length on paper |
| R11 | A public repository | Fixture-only names, a scan for real names, paths and prices in every commit, and no evidence image that shows anything but the fixtures |
| R12 | The machine runs out of memory mid-run | One browser, the lock, a free-memory check, passes that can be resumed from the working tree |

## 15. Definition of done

Round two is done when all of these are true, each observed on the final commit:

- every one of the 32 findings, 40 minors and seven ideas is closed by a green row or a
  recorded eye check, or is recorded as not built with the founder's reason;
- `--stage=all` exits 0, and proof mode still exits 0 on `89742348`;
- every founder item in section 11 is answered and recorded in the founder's words, and nothing
  marked `data-proposal` remains in the baseline;
- the hand check, the paste check and the test prints have been done by a person and
  their results are in the notes;
- panel two has run, its confirmed findings are fixed and verified rendered;
- the presentation artifact shows the final state, and the branch is pushed.

Then one of two endings is written, and only one: **gate met** (every seat at 9.5), or
**distance itemised** (each seat's score and exactly what stands between it and 9.5),
with the decision to continue handed back to the founder. The lock of the gift, and its
move from this artifact into the console, are the founder's.

## Appendix A · the pass brief Opus is given

Every pass is started with this brief, filled in. It is short on purpose: the design is in
the spec, and the brief's job is to bound the pass.

```text
You are building one pass of the gift hybrid, round two. You are the only writer.

Pass:        <id, for example "W1" or "W2 B1">
Worktree:    the checkout of branch design/venue-console-gift
Starts from: commit <sha>, which passes the gate at stage <previous stage>
Lab folder:  docs/design/labs/venue-console-2026-12/

Read, in this order, before changing anything:
  1. gift/plan-r2/PLAN.md sections 3, 6, 7 and 8 (decisions, the contract, the names,
     the rulings). They win over everything else.
  2. gift/plan-r2/specs/<spec>.md sections <list>. Build steps <list> of its section 5.
  3. gift/GIFT-BRIEF.md as amended, for the locked system and the scene rules.
  4. The parts of gift/gift-h.html the spec's source map names.

You may change: <files>
You may not change: anything else. Not the brief, not the plan, not another spec's rows
in gift/gate/, not gate/expect-baseline.json, not the presentation scripts.

Glossary rows this pass creates or uses: <list from PLAN.md section 7>
Founder items in this pass: <list, each built as "Until then" says in section 11>

Done means:
  - node gift/check-gift.mjs --stage=<stage> exits 0;
  - no row that was green at the starting commit is anything else;
  - the spec's acceptance rows for these steps read as its section 7 says;
  - the frames named in the spec's eye-check list exist and you have looked at them.

Do not commit, push or publish. Stop and report instead of guessing if the spec cannot be
built as written, if a predicted figure is wrong by more than the spec's tuning allows,
or if a rule in PLAN.md section 6 would have to bend.

Return the report in appendix B and nothing else.
```

## Appendix B · what a pass returns

A structured report, so a review never depends on prose:

| Field | Content |
|---|---|
| `pass` | The pass id and the starting commit |
| `filesChanged` | Each path with lines added and removed |
| `stepsDone` | The spec's step numbers, each done, partly done or not done, with a reason |
| `gate` | The exact command run, its exit code, and the counts of pass, fail, absent, error, not-run and later, with the id of every row that changed status |
| `measured` | Every figure the spec predicted, beside what was measured, with the size and state it was measured at |
| `deviations` | Anything built differently from the spec, with the reason. Empty is the expected answer |
| `proposals` | Every new or changed visible sentence, with where it shows, marked as seen by the founder or not |
| `names` | Every class, attribute, parameter or `__gift` member added, renamed or removed |
| `frames` | Paths of the frames written, and one sentence each on what was seen in them |
| `notRun` | Every check that could not run, and why |
| `outside` | Problems noticed outside the pass's scope, not fixed |
| `stopped` | If the pass stopped early: where, what was found, and what is needed to go on |

A report that claims a check passed without the command and its exit code is treated as
not run.

## Appendix C · how the passes are run

- Each build pass is one agent on Opus 5.5 with the brief of appendix A. Passes on the
  baseline run strictly one after another. The three opening explorations are separate
  files, but they are still built one after another, because they share one engine and
  one browser.
- Each review is Fable 5.2 in the orchestrating session, with the diff, the gate and the
  browser. The second reader on the three largest passes is a fresh Fable 5.2 agent.
- A fix pass goes back to an Opus 5.5 agent with the reviewer's findings and the same
  brief. Two at most (section 10).
- The panels are run as one workflow each: six seats in parallel on reading and one at a
  time on the browser, then the refuters.
- State between sittings lives in the repository and on the run desk, never only in a
  conversation: the last accepted commit, the gate's report at that commit, the open
  founder items, and the next pass's brief.
- Nothing in this plan publishes, deploys, sends or touches a server. It is one file in a
  design lab, shown in a private artifact.
