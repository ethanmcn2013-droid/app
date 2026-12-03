# Gift hybrid · round two · the technical plan for Opus 5.5

Status: plan only. Nothing here is built until the founder says go.
Build under plan: `gift/gift-h.html` at baseline `89742348`, branch `design/venue-console-gift`.
Written by Fable 5.2 on 3 December 2026 from the round one review (`gift/review-r1/REVIEW.md`).
Builder: Opus 5.5. Orchestrator and reviewer: Fable 5.2. Picks and locks: the founder.

> **Paused 3 December 2026, to resume.** Sections 1 to 6, 10 to 15 and the appendices are written.
> Sections 7, 8 and 9 are not: they come from an audit of the joins between the six specs, which was
> still running when work stopped. If `plan-r2/joins-audit.json` exists it holds the auditors that
> finished; otherwise rerun the audit (four readers: names and the gate, the seal and the object, time
> and the brief, order and ownership). Then write 7 to 9, patch any spec that still disagrees, build the
> page with `node gift/plan-r2/build-plan-page.mjs <gift folder> <out.html>`, and report the plan.
> Known joins still to settle: the seal shadow class names (`.is-up` or `.is-lift`), W3 leaving
> `playPress` to W5a, the email seal travel (W5b's 20 px), W4 keeping the card at 1.41, and the merged
> assertion ids. Nothing is built; `gift-h.html` is untouched at `89742348`.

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
| D0 | The hybrid is the baseline. It stays front end only, in its own artifact, until it is entirely complete (quotes 17, 18) | All |
| D1 | The couple open the envelope themselves; it does not play by itself as the main form (quote 19) | W2 |
| D2 | The seal lifts off whole and is never torn. Its shape, size and place stay. It is the venue's square. The ampersand stays on the card (quote 20) | W2, W4 |
| D3 | No change to time budgets or to the ladders. Venue moments stay inside 1400; the couple's opening is counted from their press (quote 20) | W3, all |
| D4 | No venue-written line on the card this round | W4 |
| D5 | The length line stays once on the couple's page. No cost sentence is shown and no length line goes on paper until the founder rules or approves wording | W1, W4, W5 |
| D6 | The venue sees "Started" with the day, on its next visit, never live | W5 |
| D7 | A page that knows a plan is gone before sign-in is a server matter and is not built in the gift | W1 |
| D8 | The message to paste is built with a proposed sentence that the founder must approve | W5 |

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
| 5 | W3 pass 0 | Shared motion helpers and `gate/limits.json` rewritten to L1 to L6. Nothing visible changes | 4 | |
| 6 | W2 X1 to X3 | The three openings, in `gift/explore/open-a.html`, `open-b.html`, `open-c.html`, with a compare page | 5 | **Pack 1** and the hand check on two real phones |
| 7 | W5a passes 1, 2 | The venue's flow: counts, duplicate and date reading, corrections, sealed handover, "Started" on the next visit | 4 | **Pack 2** |
| 8 | W4 pass X | The cover, in `gift/explore/w4-cover.html` | 4 | **Pack 3** |
| 9 | W4 pass 0 | The seal and seat contract on the baseline, in the form pack 1 chose | Pack 1 | |
| 10 | W2 B1, B2 | The picked opening on the baseline; the legacy auto-play path retired | 9 | |
| 11 | W3 passes A, B, repair | The mint, the turn, the hand-off sheet, the limits met everywhere | 10 | |
| 12 | **Panel one** | Six blind seats on the real file, each finding met by a refuter; confirmed findings fixed or routed | 11 | |
| 13 | W4 pass 1 | One envelope construction, the light, a card flat at rest, growth under text spacing | 12 | |
| 14 | W4 pass 2 | The cover as picked, its words as approved | 13, pack 3 | |
| 15 | W5b passes 3, 4, 5 | The message scene, the first screen inside the plan, the email, the print | 14 | **Pack 4** and the test prints |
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

About 22 build passes. Each is one Opus 5.5 agent, then a review. It is several sittings
of work, not one run. It can be stopped cleanly after any accepted step, because every
accepted step is a commit that passes the gate.

## 6. The contract for every Opus pass

These hold for every pass. The pass brief (appendix A) repeats them.

**Scope**

- Build only the steps the brief names, from the named sections of one spec. Do not fix
  something outside them, however obvious; report it.
- Touch only the files the brief lists. For a baseline pass that is `gift/gift-h.html` and
  the gate's files for that pass's own rows. For an exploration pass it is the exploration
  file only.
- The plan wins over the spec, and section 7's names win over any name in a spec. If the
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

To come: written from the join audit.

## 8. Rulings on the joins between specs

To come: written from the join audit.

## 9. Brief amendments, merged

To come: written from the join audit.

## 10. How each pass is reviewed

Fable 5.2 reviews every pass before it is committed. The review is the same each time.

1. **Read the diff.** Every changed line, against the spec's design and build notes. Any
   file outside the brief's list is a rejection on its own.
2. **Run the gate on the result.** `node gift/check-gift.mjs --stage=<this stage>` must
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
| 1.1 | Versions A, B and C of the opening, on a phone and at a desk, at real speed | Which one | Steps 9 and 10 wait |
| 1.2 | The seal resting whole on the card's front in a blind square at seal size, beside a smaller square and no seat at all | Whether the seal rests on the card, and in which form | The recommended form is drawn in the explorations |
| 1.3 | The seal's plain pressed face at three times size, with no mark on it | Nothing, unless the founder wants a mark, which would be a new decision (the ampersand is ruled out by D2) | Plain |
| 1.4 | The heading in two forms: the baseline's words, and "From Glenmara House" over "Orla & Conor, this plan is yours." | Which | The baseline's words stay |
| 1.5 | The envelope opening by itself after four seconds without a touch, and never | Yes or no | Built as yes, as the accepted recommendation |
| 1.6 | Only if B is picked: a short vibration at the moment it opens | Yes or no | Off |

### Pack 2 · the venue's side (after step 7)

| | The founder sees | The founder decides | Until then |
|---|---|---|---|
| 2.1 | A labelled stand-in for the venue's register with one "Give a plan" control | Keep or remove. It is not a design for the console's Home | Built; removed on a no |
| 2.2 | Two proposed rows in the time table: the register's arrival (still by 440) and the first screen inside the plan (still by 1060) | Yes or no to each. D3 says no budget changes without the founder | Both open settled, with no moment |
| 2.3 | Three things the real console would need built: changing names or a date after a give, a "marked handed over" flag, a check for a couple who already have a plan | Whether each is wanted; each has server work behind it | Shown in the gift as proposals only |
| 2.4 | The disabled email choice on the give form | Hide it, or keep it disabled as the brief has it | Kept as the brief has it |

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
| 3.3 | The other new words: the spare-key note, the hint, the title with names off, the sentences read out after a turn | Approve or reword | Marked as proposals |
| 3.4 | The field of pressed squares, said plainly: fifteen whole squares show, the same for everyone, standing for nothing | That this reading of T2 and T9 is acceptable | Step 14 waits |
| 3.5 | The venue's greeting in Geist in place of mono capitals | Yes or no. It changes one line on a face the founder asked to keep | Unchanged |
| 3.6 | Whose square fills when a couple start: the next square in the venue's year as T10 has it, or the couple's own square | Which. The second changes T10 and the console's locked shelf | Built to T10 as written |
| 3.7 | To read, not to pick: two candidate cost sentences, in the exploration file only | Nothing now. D5 stands unless the founder changes it, and showing one needs an amendment to T2 | None shown anywhere else |

### Pack 4 · the ends of the journey (after step 15)

| | The founder sees | The founder decides | Until then |
|---|---|---|---|
| 4.1 | The message as it lands in a phone's thread, with three one-sentence candidates | The sentence (D8) | Candidate 1, marked as a proposal |
| 4.2 | The email's button as "Open your plan" beside the brief's "Start your plan" | Which | The brief's |
| 4.3 | The link preview, which is the App's to build: proposed tags, and whether the title may name the venue before sign-in | Whether it may | The generic form |
| 4.4 | The first screen inside the plan as a stand-in, with the kept card carrying their names and date | Whether the kept card is wanted; it is a proposal with App work behind it | Stand-in only |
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
`gift/hybrid.html`, `gift/shots/`.

The founder sees the work through one private artifact, at the same address every time.
It is rebuilt from the real file after every accepted step that changes something visible,
and it never shows a state the gate has not passed.

What changes in the two scripts, and when:

| After | `shoot-gift.mjs` | `build-hybrid.mjs` |
|---|---|---|
| Step 4 (W1) | Add the gated phone sizes 390 by 664, 360 by 640 and 375 by 553 to the stills; keep 390 by 844 as the tall case | The phone frame is 390 by 664; a size switch offers the short phones |
| Step 6 (explorations) | A `--file` option so the same script shoots `gift/explore/*.html` | Pack 1 is its own page built from the three exploration files, not a tab of the review page |
| Step 7 (W5a) | Stills for the sealed handover, the duplicate and date readings, the second give, the register and "Started" | The venue's group gains those entries; the handover's caption no longer says the card turns |
| Step 10 (W2) | `redeem` is shot sealed, then opened by a real press on the seal, then settled; the moment's strip starts at the press, not at load. `?opened=1` is used only for stills of the opened state | "Open it" reads "Sealed. Press the seal to open it"; the live frame is not auto-played |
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
| R4 | The phone. Emulation equals the window, so the visible-screen fix is proved only arithmetically | The hand check on two real phones before pack 1, repeated after step 10 |
| R5 | The opening feels slower or fussier than the one the founder liked | Three versions at real speed in the founder's hand before any lands. The auto-open after four seconds is kept as the recommended default. The current opening stays viewable in the "before" page |
| R6 | The cover is a redesign of a face the founder liked | It is built in its own file, shown beside the current cover, and does not land without the founder's pick. The front the founder asked to keep changes by one blind square, also the founder's to refuse |
| R7 | Motion limits make moments feel slow | The limits bound speed and step, not duration. No budget grows (D3). Where a limit and a budget cannot both hold, the pass stops and reports |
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
