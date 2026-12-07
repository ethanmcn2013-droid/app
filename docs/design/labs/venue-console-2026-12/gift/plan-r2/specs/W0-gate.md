# W0 · The gate

Baseline: `gift/gift-h.html` at `89742348`. All paths are relative to the lab folder
`docs/design/labs/venue-console-2026-12/` unless they start with `gift/`.
This workstream writes `gift/check-gift.mjs` and the folder `gift/gate/`. It does not edit `gift/gift-h.html`.
Its first pass may also edit the lab's `.gitignore`.

Two words are used throughout. **The builder** is whoever is building a pass (in this round, Opus 5.5). **The
reviewer** is whoever reviews it (in this round, Fable 5.2). Every file this workstream writes says "the builder"
and "the reviewer", never a model's name: work belongs to a task.

The pass contract (PLAN.md section 6) holds over every line below. A builder commits nothing and pushes nothing:
it leaves its work in the working tree, and the reviewer commits each accepted pass as one commit. A builder never
edits `GIFT-BRIEF.md`, `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`; the
reviewer makes those edits. A builder may change `gift/gift-h.html`, its own rows in the gate by the procedure of
4.11, its own exploration files, and its own section of `gift/gift-h.notes.md`. Wherever this spec says "in the
same commit" it means in the same pass, which the reviewer then commits as one commit. The order of passes is
PLAN.md section 5, and the rulings on the joins between specs are PLAN.md section 8 (J1 to J40); both win over
this spec.

Gate ids and review ids are different things. `MOT-nn` is a gate assertion about motion. `MO-nn` is always a
finding of the motion reviewer. An earlier draft of this spec called the gate's motion rows `MO-nn`; any spec that
cites `MO-01` to `MO-15` as a gate assertion means `MOT-01` to `MOT-15`.

Decisions are numbered two ways too (PLAN.md section 8, J35). "Decision 1" to "decision 8" in this spec are the
founder's decisions of 3 December 2026, which PLAN.md numbers FD1 to FD8. "Delegated decision N" is this spec's
own, in section 9.

## 1. Outcome

One script, `gift/check-gift.mjs`, measures the gift in a single short browser pass and fails on every defect the
round one review measured, on every class of minor it listed, and on any loss of the eleven things the review said
must be kept. It is red first: run against `89742348` it fails exactly the assertions listed in
`gift/gate/expect-baseline.json`, with the review's own numbers, and passes every protective one. From then on no
workstream is finished until its own assertions are green, nothing that was green has gone red, and the baseline
proof still reproduces. It holds one set of thresholds for all six workstreams, in one data file, so no two specs
can be built to different numbers for the same measurement. The gate is how the reviewer checks the builder's work
without taking its word.

## 2. Findings owned

W0 fixes nothing in the build. It owns the instrument, and it covers every finding with an assertion or says why
it cannot.

Owned outright:
- Idea G (REVIEW.md section 6), "a gate that sees what people touch".
- REVIEW.md section 2, Rules and accessibility, item 4: "the gate itself".
- REVIEW.md section 4, the minors: "each class gets an assertion in the gate".
- REVIEW.md section 3: the eleven things that must not be lost, as protective assertions (`KEEP-*`).

Coverage of the 32 findings (the fix belongs to the owner named in section 7; the assertion belongs to W0):

| # | Source ids | Assertions |
|---|---|---|
| 1 | C-01, R03 | PH-01, PH-02, PH-05, PH-06 |
| 2 | C-04, CN-01, MO-07 | OPEN-01, OPEN-02, OPEN-03, OPEN-07, OPEN-14, OPEN-16 |
| 3 | MO-01 | OPEN-05, OPEN-06, OPEN-12 |
| 4 | C-03, MO-06, CR-05, CN-08 | OPEN-04, OPEN-08, OPEN-09, OPEN-14, OPEN-15, PH-04 |
| 5 | C-02 | PH-03 |
| 6 | C-05, CN-04 | OBJ-15, OBJ-01; the rest by eye |
| 7 | C-07, MO-08, CN-07 | END-01, END-04, END-07, MOT-10, MOT-11, MOT-12 |
| 8 | CN-02, CR-01 | OPEN-05, OPEN-13, OBJ-02, OBJ-03 |
| 9 | CN-03 | OBJ-16, CUST-05 |
| 10 | V6, CN-06 | END-02, END-03 |
| 11 | C-06 | EM-01 to EM-04 |
| 12 | MO-09 | RM-02 |
| 13 | C-09 | COPY-04, COPY-05, S-06 (they hold decision 5; they do not add the sentence) |
| 14 | R01 | HIT-01 |
| 15 | MO-02 | MOT-01, MOT-19, OPEN-12 |
| 16 | MO-03 | MOT-02 |
| 17 | V1 | VEN-01 |
| 18 | V3 | VEN-02 |
| 19 | V2 | VEN-03 |
| 20 | V10 | VEN-04 |
| 21 | V4 | VEN-05 |
| 22 | CN-05 | VEN-06 |
| 23 | V5 | VEN-07, VEN-08 |
| 24 | V7 | VEN-09 |
| 25 | V8, CN-09 | VEN-10, PRINT-01, PRINT-03 |
| 26 | V9, MO-05 | VEN-11, MOT-03 |
| 27 | CR-02 | OBJ-01 |
| 28 | MO-04 | MOT-07, MOT-08 |
| 29 | CR-04 | OBJ-06; throat and edge by eye |
| 30 | CR-06 | OBJ-02, OBJ-07; the material by eye |
| 31 | CR-03 | OBJ-04 |
| 32 | R02 | OBJ-05 |

Coverage of the 40 minors (left column: the review's ids; right column: the gate's ids):

| Review ids | Gate assertions |
|---|---|
| C-10 | END-05, END-06 |
| C-11 | RM-02 |
| C-12 | PH-04, A11Y-07; how the one control looks is by eye |
| C-13 | EM-05 |
| V11 | VEN-12 |
| V12 | VEN-15 |
| V13 | VEN-13 |
| V14 | VEN-14 |
| V15 | none: it is not built. It changes brief C6, so it is put to the founder in pack 2 (item 2.4). Reported, not asserted |
| V16 | VEN-08 |
| CR-07 | OBJ-08 |
| CR-08 | by eye; KEEP-05 guards the colour story |
| CR-09 | OBJ-10 |
| CR-10 | OBJ-11 |
| CR-11 | EM-02; the flat flap's edge and the rings by eye |
| CR-12 | by eye, in the END-04 frame |
| CR-13 | OPEN-05 (it runs in `gone` too) |
| CR-14 | by eye |
| CR-15 | VEN-04 |
| MO-10 | MOT-09 |
| MO-11, CN-11 | OPEN-08 |
| MO-12 | EM-04 |
| MO-13 | MOT-13 |
| MO-14, R07 | MOT-06, MOT-17, MOT-18 |
| R04 | MOT-05 |
| R05 | OBJ-09 |
| R06 | HIT-02 |
| R08 | A11Y-06, G0-10 |
| R09 | MOT-11 |
| R10 | A11Y-03, A11Y-04, A11Y-05 |
| R11 | A11Y-07 |
| R12 | A11Y-08 |
| R13 | A11Y-09 |
| R14 | EM-06 |
| R15 | PRINT-03, PRINT-04, PRINT-06 |
| R16 | OBJ-12 |
| R17 | EM-02 |
| CN-10 | END-01, END-05 |

Ideas carried: A (OPEN-01, OPEN-02, OPEN-16), B (OPEN-13, END-04, END-07, VEN-16), E (MOT-04), F (END-03, END-07),
G (all of it).

Decisions carried: 1 (OPEN-01 to OPEN-03, OPEN-16), 2 (OPEN-05, OPEN-13, OBJ-02), 3 (MOT-05, MOT-15, MOT-16,
OPEN-10), 5 (COPY-04, COPY-05, S-06), 6 (VEN-16), 8 (END-02, and `gate/proposals.json`). Decisions 4 and 7 build
nothing, so nothing is asserted.

## 3. Source map

W0 changes no line of `gift/gift-h.html`. This is what the gate reads at `89742348`, and what exists beside it.
Line numbers are the baseline's, each checked against the file.

**What the gate drives**
- `window.__gift` (2105 to 2112): `scenes`, `scene`, `replay()` (2014), `settle()` (is `settleAll`, 915), `at(ms)`
  (2110: sets `O.at` and calls `pauseAt`, 920), `turn()`.
- The address (845 to 861): `?scene=`, the `?state=` aliases in `ALIAS` (847) that the elevate audit uses,
  `?names=0`, `?motion=off`, `?show=1`, `?why=started`, `?mode=dark`, `?frame=first`, `?images=off`, `?text=1`,
  `?at=`, `?nav=1`.
- Boot (2115 to 2126): `mint` and `redeem` play on load. On `mint` with motion on, `#app` is hidden until the fonts
  are in (2122, 2123).

**What the gate must know about the motion engine**
- `LADDER` (865) is `[0, 80, 140, 220, 360, 400, 500, 560, 900, 1200, 1400]`. `A()` (881) throws on any other
  duration. `A()` and `fade()` (891) make every moment animation.
- Several animations do not go through `A()` or `fade()`, or are `free`, and so are not in the build's moment list
  (`MOMENT`): `doCopy` (1247; direct `.animate` at 1258, 1260, 1265, 1266), `openShow` (1606; direct at 1617),
  `closeShow` (1621; direct at 1625), `reducedTurn` (1845; direct at 1848), `setHint` (1863; direct at 1871,
  1872), `playStart` (1907; direct at 1915), the turn (`turnAnim`, 1832, `free` with `fill: "none"`), the press
  answer (2084 to 2095). The gate therefore logs every `Element.prototype.animate` call itself.
- One animation starts from a timer: `doCopy` reverts at 1400 with two 140 fades (1263 to 1267). Two more timers
  exist only inside `replay()`: `handover` clicks the press after 400 ms (2028) and `flipped` turns on the next
  frame (2029). Nothing else in the file starts an animation from a timer, a frame callback or a `finished`
  promise.
- `settleAll()` (915) and `pauseAt()` (920) both walk `document.getAnimations()`. An animation with
  `fill: "none"` that has been paused at or past its end is no longer current or in effect, drops out of
  `document.getAnimations()`, and stays paused: neither `at()` nor `settle()` can reach it again.
- A second press on a running turn calls `reverse()` on its animations (1881), so their playback rate becomes -1.
  No other playback rate is set anywhere at the baseline.
- `still()` (925), bound in capture to `keydown`, `pointerdown` and `wheel` on the document (933), settles the
  current moment on any input. A Playwright click or key press is input.
- `at(ms)` leaves `O.at` set for the life of the page: `still()` returns early (927) and `landWhenDone()` stops
  settling (903). A page that has been stepped is frozen.
- `resize` repaints only when the size bucket changes (2096 to 2102).
- CSS transitions exist at three lines only: 124 (`transform`, `background-color`, `box-shadow`), 125
  (`text-decoration-color`), 141 (`box-shadow` on `.field`). Every `opacity` written in the style block is 0 or 1.

**Selectors the baseline assertions stand on** (the role map in 4.6 names them)

| What | Function and line | Selector |
|---|---|---|
| The object | `objHTML` 1200 | `#card` (`.obj`, `data-face`) |
| Card, faces, turning element, resting edge | `cardHTML` 1172; CSS 169 to 196 | `.o-card`, `.face-front`, `.face-back`, `.turn`, `.lift`, `.rest-edge` |
| Monogram | `gramHTML` 1132 | `.gram`, `.gram .ini`, `.gram .amp` |
| Cover | `backHTML` 1151; CSS 253 to 313 | `.cover`, `.cv-wm`, `[data-b="names"]`, `.b-k`, `.b-code`, `.cv-imp` (its glyph is `::after`, 261) |
| Envelope | `envHTML` 1182; CSS 316 to 390 | `.o-body`, `.o-flap` (fixed box), `.of-hinge` (the part that rotates), `.o-liner` (fixed box), `.ol-hinge`, `.ol-shape`, `.ob-seams`, the print on it: `.ob-for`, `.ob-names`, `.ob-from`, `.ob-what`, `.of-print` |
| Seal | `sealHTML` 1181; CSS 361 to 376 | `.seal.is-w` whole, `.seal.is-t` and `.seal.is-b` halves (clip paths at 372, 373), `.su-seal` on the stand-in (560) |
| Light | CSS 161, 162 | `.obj-light`, `.obj-glow` |
| The flight | `flight` 1503 (guard at 1506) | `[data-fly]` (does not move), `.fly-x` (the path), `.fly-s` (the size) |
| The year | `shelfHTML` 1301, `seatKinds` 1291, `numeralHTML` 1319, `figSwap` 1309, `legendHTML` 1313 | `.shelf .seat` (80), `[data-new-seat]`, `[data-next-seat]`, `.numeral`, `[data-roll]`, `[data-old]`, `.d-old`, `.lgd` |
| Give form | `giveFormHTML` 1342, `dateEcho` 1332, `parseDay` 956, `liveCard` 1363, submit 2047 | `#names`, `#wedding`, `#wedding-echo`, `#names-error`, `.btn-give` |
| Mint | `mintHTML` 1407, `mintWords` 1397, `regHTML` 1390, `playMint` 1437 | `[data-press]`, `[data-go="give-another"]`, `[data-new-row]`, `.reg-h`, `[data-cap]` |
| Handover | `handHTML` 1542, `playPress` 1588, `showHTML` 1565, `openShow` 1606 | `[data-k]` (four), `[data-copy="code"]`, `[data-copy="link"]`, `[data-act="show"]`, `[data-go="print"]`, `[data-show]`, `[data-show-in]`, `#show-h`, `svg.qr` |
| Print | `printHTML` 1653, `sheetHTML` 1640, `printCardHTML` 1630, `playPrint` 1669; CSS 611 to 619 | `[data-print-sheet]`, `[data-sheet-box]`, `.crop`, `.fold`, `[data-act="print"]`, `[data-go="handover"]` |
| Email | `emailHTML` 1687, `emailText` 1680, `playEmail` 1717 | `[data-email-body]`, `[data-email-image]`, `[data-email-button]`, `[data-email-text]`, `#mail-env`, `.ib-sub`, `.ib-pre` |
| Couple pages | `coupleHTML` 1736, `privHTML` 1729, `hintText` 1733, `playRedeem` 1781, `arrivalCam` 1776 | `.cp-page`, `.cp-hero`, `[data-w]`, `[data-start]`, `[data-turn]`, `[data-hint]`, `.cp-priv` |
| The turn | `turnAnim` 1832, `turn` 1874, `setFace` 1850, press 2084 | `.turn`, `.lift`, `#card .arrive` |
| Start | `startHTML` 1898, `playStart` 1907 | `[data-leave]`, `[data-paper]`, `[data-su]`, `[data-su-msg]` |
| Gone | `goneHTML` 1940, `playGone` 1952 | `.gone-hero`, `.gone-obj`, `[data-ghost]`, `.gone-words`, `#gone-env`, `.cp-help a` |
| Live region, titles | 827, `say` 940, `TITLES` 1961 | `#live` |

Where a selector in this table and the build disagree at `89742348`, the build wins and `selectors.json` is
corrected in the same commit. G0-07 fails on a role that resolves to nothing, so a wrong entry cannot hide.

**Scripts beside the build**
- `gift/shoot-gift.mjs`: stills, twelve-still sequences and videos; takes `gift/.shoot.lock`; waits while free
  memory is under 600 MB; fails on a console error, a page error, a failed or remote request, or sideways scroll.
  It keeps running, unchanged by W0.
- `gift/audit-h/elevate.config.json` with the elevate skill's `scripts/audit.mjs`: palette, weights, families,
  contrast on flat backdrops, drawn target boxes, radii, CSS durations and curves, type ramp and leading, per
  state, one size per run, at 1440x900, 1280x800, 768x1024 and 390x844. It keeps running, unchanged by W0. It
  cannot see hit-testing, a real viewport, text spacing, gradients under text, WAAPI timelines, anything over
  time, or any size under 390x844, which is where every round one finding sat.
- `interaction-check.mjs` in the lab root gates `master.html`, the console, not the gift. It is the pattern for
  `ok()`, sections and exit codes, nothing more.

## 4. Design

### 4.1 What is built

| File | What it is | Who may change it after W0 |
|---|---|---|
| `gift/check-gift.mjs` | The one script: runner, in-page library, every assertion | Any workstream, to add assertions (4.11) |
| `gift/gate/expect-baseline.json` | What each assertion must do on `89742348`, with numbers | The builder adds entries for new ids. An existing entry changes only on the reviewer's written ruling, recorded in the entry's `ruling` field |
| `gift/gate/limits.json` | Every threshold as a number, and three named lists (`sampled`, `lateStarts`, `rate`) | W0 owns the file and every key name; the workstream that owns a number owns its value (4.8). Nothing is renamed or removed. The owning workstream may tighten. Loosening, or adding to a list, needs a `why` and an `authority` beside the value, and the reviewer's read. A new key is added only under a name fixed in this spec, in PLAN.md section 8 (J8) or in the pass brief |
| `gift/gate/selectors.json` | The role map (4.6): the one glossary of hooks | Any workstream, to add or re-point roles |
| `gift/gate/stages.json` | The order the builds land in (PLAN.md section 8, J7): `{ "order": ["W0", "W1", "W3-0", "W2-X", "W5a", "W4-0", "W2", "W3", "W4-1", "W4-2", "W5b"] }`. `W3-0` and `W2-X` own no rows | Changed only when the plan's order changes |
| `gift/gate/words.json` | Banned words, money words, the allowed proper nouns | Reviewed like a loosened limit |
| `gift/gate/copy-lock.json` | Sentences that must stay word for word (KEEP-08) | Changing one is a visible diff for the founder |
| `gift/gate/proposals.json` | Wording that is shown in the build and still waits on the founder. Each entry pairs by id with an element that carries `data-proposal="<id>"` (COPY-10), except an entry marked `spoken`, for a sentence that is only spoken (J33; 4.11 step 6) | The workstream that adds the wording adds the entry and the attribute together. Never holds a cost or length candidate (COPY-05) |
| `gift/gate/indigo.json` | Which classes may paint indigo (KEEP-05) | Additions are reviewed |
| `gift/gate/allow.json` | Named exceptions to a rule, each with rule, reason and authority. Starts empty, `[]`, and is expected to stay empty | Reviewed like a loosened limit |
| `gift/gate/baseline-rects.json` | Boxes of named roles on `89742348` at the four desk sizes (4.7, M17) | Written once, by the first proof run. Never rewritten |
| `gift/gate/baseline-copy.json` | Every visible sentence on `89742348`, by state | Written once, by the first proof run |
| `gift/gate/qr-golden.json` | The QR's module rows for the link, and what verified them | Written by the gate only when QR-02 passes |
| `gift/gate/report.json` | The last full run on the baseline file | Written by the gate |
| `gift/gate/README.md` | Twenty lines: the commands in 4.13, in the words "the builder" and "the reviewer" | W0 |

No dependency is added to `package.json`. The script imports `@playwright/test` bare and is run from the lab
folder, as `gift/shoot-gift.mjs` is. Node built-ins only otherwise.

### 4.2 Command line

```
node gift/check-gift.mjs [--file=<path under gift/>] [--rev=<commit>] [--stage=<a name in stages.json>|all]
                         [--expect=<path under gift/>] [--only=<ids or sections>] [--frames] [--label=<name>]
                         [--list] [--json]
```

- `--file=` runs another file, for example `--file=explore/open-a.html`. Default `gift-h.html`.
- `--rev=` runs the file as it was at a commit: the script writes `git show <rev>:<repo path of the file>` to
  `gift/.gate-rev-<rev>.html`, beside the original so `../fonts/` still resolves, runs, and deletes it in `finally`.
- `--stage=` says which assertions are due (4.4). Default `all`.
- `--expect=` switches to proof mode: the run passes only if every assertion does what the file says (4.4).
- `--only=` takes ids (`PH-01`), id prefixes (`PH`, `OPEN`, `MOT`) or a mix, comma separated. `MO` is refused with
  exit 2 and the words "did you mean MOT". A subset run never writes `gate/report.json`.
- `--frames` writes the evidence frames (4.10) to the runs folder. Failing assertions always write theirs.
- `--label=` names the folder under the runs folder. Default: the stage and the short commit.
- `--list` prints the catalogue (id, owner, sizes, scenes, limit, closes, from, retired) and exits without a browser.
- `--json` prints the report to standard output in place of the table.
- Environment: `GIFT_RUNS` (the runs folder, as `shoot-gift.mjs` uses; default the system temp folder plus
  `gift-runs`) and `GIFT_QR_MODULE` (4.7, M16).

Exit codes: 0 pass; 1 a due assertion failed, regressed, errored, or an expectation was not met; 2 usage; 3 the lock
could not be taken in ten minutes; 4 free memory stayed under the floor for two minutes, nothing was launched.

### 4.3 The run

1. Parse arguments. `--list` ends here.
2. Static section `S-*` on the file's text. No browser.
3. Take the lock: `mkdirSync("gift/.shoot.lock")`. If it exists and its `mtime` is older than six minutes, remove
   it and retry; otherwise wait 1.5 s and retry, for ten minutes at most. Touch it once a minute while running, so
   a slow run is never taken for a dead one. Remove it in `finally`, and on `SIGINT`.
4. Memory: wait while `os.freemem()` is under 600 MB, 3 s at a time, two minutes at most, then exit 4. Unlike
   `shoot-gift.mjs`, the gate does not launch regardless.
5. Launch one Chromium. Six contexts, one page each, opened one after another and closed before the next, all at
   device scale 1 unless said:

| Context | Options | Sizes it is resized through |
|---|---|---|
| desk | none | D1 1440x900, D2 1280x800, T1 1024x768, T2 768x1024 (and 1280x720 for OPEN-09 only, 600x1100 for the email) |
| phone | `isMobile: true, hasTouch: true` | P1 390x844, P2 390x664, P3 360x640, P4 375x553, R 320x640; logged only: 393x660, 375x629, 430x740 |
| reduced | `reducedMotion: "reduce"` | P1, D1 |
| forced | `forcedColors: "active"` | P1, D1 |
| print | none; `emulateMedia({ media: "print" })` for DOM reads, `page.pdf` for the count | 794x1123 |
| close | `deviceScaleFactor: 3` | D1; two clips only |

   Every context gets the init script of 4.7 (the library and the logs). Always `page.goto` after
   `setViewportSize`: the page does not repaint inside a bucket.
6. Sections run in this order, each timed: `G0` and the floor sweep (every state at all nine sizes: G0, HIT-01,
   HIT-02, CUST, COPY, PH), `VEN` flows, `OPEN`, `MOT`, `OBJ`, `END` and `EM`, `A11Y`, `RM`, forced colours,
   `PRINT` and `QR`, `KEEP`.
7. Write the report, print the table, release the lock, exit.

Time budget, measured and printed per section. Over 180 s in total prints a warning and does not fail.

| Section | Target |
|---|---|
| Floor sweep, about 210 loads | 75 s |
| Venue flows | 15 s |
| Stepped timelines (one `evaluate` each) | 6 s |
| Real-time samples, witnesses and interruption tests | 28 s |
| Pixel work, about 30 clips at D1 and P1 only | 8 s |
| Keyboard walks and focus clips at D1 and P1 only | 12 s |
| Reduced, forced, print, QR | 12 s |
| Total | under 160 s |

### 4.4 Result model

Each assertion yields one result per scene and size it runs at:

| Status | Meaning | Counts against the exit code |
|---|---|---|
| `pass` | Measured, inside the threshold | no |
| `fail` | Measured, outside the threshold. Carries the value and the limit | yes, when due |
| `absent` | Its subject does not exist (a scene, a control, a role, an API name). A kind of fail | yes, when due |
| `error` | The probe threw, found nothing to measure, was handed a duration that is not a finite number, or returned the same value at every sample of something that should move | always |
| `not-run` | A stated outside condition was missing: no independent QR encoder, or the machine too busy for a real-time witness | no, but printed in the summary, and never shown as a pass |
| `later` | A fail or absent whose owner comes after `--stage` | no |

Rules:
- A missing element is `absent`, never `pass`. A probe that reads all zeros is `error`, never `fail` or `pass`.
- **Owners and stages.** Every assertion has one `owner`: a name in `stages.json`, or `KEEP`. A result may name
  another owner through the assertion's `ownerFor` list (`{ "match": { "scene": "flipped", "role": "copy-code" },
  "owner": "W4-2" }`), for the few assertions whose baseline failures belong to different workstreams. With
  `--stage=W2`, results owned by a name at or before W2 in `stages.json` are due and the rest are `later`.
  `KEEP` is always due. `--stage=all` makes everything due. `--stage=W0` makes only `KEEP` results due, and on
  `89742348` it must exit 0. The plan splits W3, W4 and W5 into the parts that land at different steps, so the
  stage names are the eleven of `stages.json` (4.1), and every owner in section 7 is one of them: a W5 row is
  `W5a` (the venue's flow, plan step 7) or `W5b` (the ends, the email and the print, plan step 15); a W4 row is
  `W4-0` (the seal and seat contract, step 9), `W4-1` (step 13) or `W4-2` (the cover, step 14). `W3-0` (W3's
  pass 0, step 5) and `W2-X` (W2's explorations, step 6) own no rows: a run at either makes due exactly what
  `W1` makes due. W3's passes A, B and repair are the stage `W3`. If the plan's order changes again, the change
  is one edit of `stages.json` and of the `owner` fields; no assertion changes.
- **A row that passes on the baseline is protected whoever owns it.** The first committed report holds its pass,
  and the ratchet does the rest. Ownership only decides when a row that is red on the baseline becomes due. Where
  an earlier workstream builds a fix its spec also carries, the row simply turns green early and is held from then.
- **Ratchet.** Before writing, the gate reads the committed `gate/report.json`. Any result that was `pass` there
  and is not `pass` now is a regression and fails the run at every stage, unless the assertion is retired in this
  pass and its named successor passes (4.11).
- **A red ratchet, what the builder does.** If the pass's spec names the assertion as one to be retired, the
  builder retires nothing: it lands the successor, stops and reports, and the reviewer retires the row through the
  `retired` field of 4.11 (PLAN.md section 8, J38). If the spec does not name it, the build is wrong: fix the
  build. If the builder believes the assertion itself is wrong, it stops and reports the value and the probe; the
  reviewer rules.
- **Proof mode** (`--expect=gate/expect-baseline.json`). For each entry: `pass` must pass; `fail` must fail with its
  value inside `reproduce`; `absent` must be absent. An assertion with no entry, or an entry with no assertion, fails
  the run. Exit 0 means the gate sees the baseline exactly as the review did.
- **Tolerances**, used by `reproduce` and nowhere else: geometry 1 px; stepped time one step; real time 34 ms;
  speed 5 per cent stepped; contrast 0.05.
- **No tuning.** If a number does not reproduce, the builder stops, reports the measured value and the probe, and
  the reviewer rules. The builder never edits `expect`, `value` or `reproduce`, and never changes a threshold to
  turn a result.
- **An always-due row that is red on the baseline is a finding, not a bug to tune away.** Several `KEEP` rows are
  marked (d) in section 7: derived from the source, not yet measured. If the first run shows one red, the builder
  reports it; the reviewer either corrects the probe or gives the row an owner and a `fail` entry.

`expect-baseline.json` is an array, one entry per assertion, scene and size:

```json
{ "id": "PH-01", "scene": "redeem", "size": "390x664", "expect": "fail",
  "value": { "top": 642, "bottom": 690, "innerHeight": 664 },
  "reproduce": { "bottom": [689, 691] }, "source": "critic", "evidence": "evidence/01-phone-fold-390x664.png" }
```

`source` is `critic` (in `review-r1/evidence/measures.json`; must reproduce), `reviewer` (in `review-r1/reviewers/`,
read but not verified by the critic; must fail, and a value outside `reproduce` is reported to the reviewer as a
question about the finding, not hidden), or `derived` (worked out from the source or the curve; the first run
records the real value and the reviewer confirms it by frame). Section 7's last column is the content of this
file. A plain `pass` may be written as one entry with `"size": "*"`.

The seven numbers the proof must reproduce before anything else is believed:

| Assertion | Review's number | `reproduce` |
|---|---|---|
| PH-01 `redeem` 390x664 | button bottom 690 in 664 | 689 to 691 |
| HIT-01 `mint` 390x844, "Give another" | 6 of 10 middle-row points blocked | exactly 6 |
| OPEN-06, value `flap5to96Ms` | flap past upright in 84 ms | 60 to 110 real time; 60 to 100 stepped |
| MOT-01 `mint` 1440x900, value `peak20` | rise 4,595 px/s | 4,365 to 4,825 |
| MOT-02 `mint` 1440x900 | flight 2,767 px/s | 2,630 to 2,940 |
| OBJ-05 `flipped` 390x844 | cover content 459 in 418 | 458 to 460 in 418 |
| OBJ-03 `flipped` | emblem 1.01:1 | under 1.3 |

`peak20` and `flap5to96Ms` exist only to reproduce the critic's own way of measuring. The judged values are taken
at the one sampling step of 4.8.

### 4.5 Scenes, states and sizes

States the floor sweep loads, by `?scene=` and options: `give`, `mint`, `handover`, `handover` with `show=1`,
`print`, `email`, `email` dark, first frame, images off and text, `redeem`, `redeem` with `names=0`, `flipped`,
`flipped` with `names=0`, `start`, `gone`, `gone` with `why=started`. Added when their owners land them:
`redeem` with `opened=1` (and with `names=0`), `register`, `message`, `home`, and any other scene or state a
workstream adds through 4.11 step 5. A state in `__gift.scenes` that the gate does not know is a failure of G0-07,
so a new scene cannot arrive unmeasured. `register` and `home` open settled: no new moment plays by itself until
the founder says yes (PLAN.md section 8, J11). The register's arrival is built and plays only on
`__gift.replay()`; `home`'s arrival exists only in pack 4's exploration copy until the founder answers.

Every load of `redeem` carries `&idle=off`. The baseline ignores it. Once W2 lands it switches off the idle
timer, so no sealed-state measurement can be overtaken by an opening it did not start. OPEN-16 is the one
assertion that loads `redeem` with the timer on.

States reached only by a flow, never by an address: handover before the press (`mint`, then nothing, or
`print` then "Back to the plan"), the give error, the second give, typed names and dates.

Sizes: D1 1440x900, D2 1280x800, T1 1024x768, T2 768x1024, P1 390x844, P2 390x664, P3 360x640, P4 375x553,
R 320x640. "Phones" is P1 to P4. "All" is all nine. P2 stands for a phone browser's visible area with its bars
showing; it is the size that found the blocker. The three logged sizes run the PH rows only; their results carry
`"logged": true`, are printed, and never count, except for PH-01 and PH-06.fit from W1's pass on: W1 owns the
fit, and from its pass these three sizes are judged for those two results and for nothing else.

Reduced motion runs twice: by the context option, and by `?motion=off` in the desk context. Keyboard walks, the
screen-reader surface (4.7, M12), `?names=0` and long names are sections of the catalogue: A11Y-01, A11Y-06,
KEEP-02 and OBJ-13. Long names on the venue side are typed into `#names`. On the couple's side there is no way to
set names without putting them in an address, which the custody rule forbids, so the gate asks for
`__gift.names(label)` (section 6).

What the gate cannot see, and says so in its README: a real phone's own bars and their movement, a touch callout,
a long press as a hand makes it, a real screen reader, a real printer, a real mail client. Those belong to the
plan's hand check on two real phones before pack 1, its test prints before pack 4, and its two panels (4.13). A
green gate is not a claim about them.

### 4.6 The role map

The gate never hard-codes a selector in an assertion. `gate/selectors.json` maps a role to a selector list, tried
in order; the first that resolves wins. This file is the only map: the build carries no attribute that exists for
the gate alone. A workstream that renames or rebuilds a part re-points the role in the same commit, putting its own
hook first and leaving the baseline selector behind it so `--rev=89742348` still resolves. A role that resolves to
nothing where it is declared fails G0-07.

Because every workstream writes its hooks here, `selectors.json` is also the shared glossary. Two workstreams may
not give one role two primary selectors: the second writer finds the role already there and uses that hook.

A selector may end in `::before` or `::after`. For such a role "painted" is read from
`getComputedStyle(host, pseudo)`: `content` is not `none`, `display` is not `none`, width and height are over 0,
and it draws something (M3), with the host itself painted. Its rect is worked out from the host's rect and the
pseudo's computed `left`, `top`, `right`, `bottom`, `width` and `height`.

Roles and their baseline selectors:

| Role | Baseline selector | Note |
|---|---|---|
| `object` | `#card` | |
| `card` | `#card .o-card` | |
| `front`, `back` | `#card .face-front`, `#card .face-back` | |
| `turner`, `lift` | `#card .turn`, `#card .lift` | `turner` carries `rotateY` |
| `edge` | `#card .rest-edge` | |
| `gram` | `#card .gram` | |
| `env-body` | `#card .o-body` | |
| `env-any`, `flap-any`, `front-any` | `.o-body`, `.of-hinge`, `.o-card .face-front` | every one in the document, clones included; filtered by painted (RM-02) |
| `flap` | `#card .of-hinge` | the rotating element, not `.o-flap` |
| `liner` | `#card .ol-shape` | the painted shape, not `.o-liner` |
| `seal` | `#card .seal.is-w` | the whole seal on the envelope |
| `seal-layer` | `#card .o-sealb` | the layer the whole seal lives in, on the baseline and after W2. There is no `.o-seal` (PLAN.md section 8, J3) |
| `seal-any` | `.seal, .su-seal` | every seal-shaped element in any scene. The hook `[data-su-seal]` is not added to this list: the square W5b draws under it holds a `.seal`, which this role already counts once |
| `env-seams` | `#card .ob-seams` | may be re-pointed to pseudo-elements |
| `light` | `.obj-light, .obj-glow` | excluded from collision and fit |
| `fly`, `fly-path` | `[data-fly] .fly-s`, `[data-fly] .fly-x` | the moving boxes, not `[data-fly]` |
| `seat-new`, `seat-next`, `seats` | `[data-new-seat]`, `[data-next-seat]`, `.shelf .seat` | never `[data-seat]` alone: it matches all 80 |
| `ring` | `[data-next-seat]::after` | |
| `numeral`, `roll`, `row-new`, `reg-count` | `.numeral`, `[data-roll]`, `[data-new-row]`, `.reg-h .lab:last-child` | |
| `start`, `turn-btn` | `[data-start]`, `[data-turn]` | |
| `press`, `give-another`, `show`, `close`, `print-btn` | `[data-press]`, `[data-go="give-another"]`, `[data-act="show"]`, `[data-act="close"]`, `[data-act="print"]` | |
| `kit` | `[data-k]` | the four groups that land on the press |
| `copy-code`, `copy-link` | `[data-copy="code"]`, `[data-copy="link"]` | |
| `kit-first` | `[data-copy="code"]` | the kit's first copy control, read by MOT-14. W5a re-points it to `[data-copy="message"]`, first in the list, with the baseline selector left behind it |
| `words`, `hint`, `head`, `priv` | `[data-w]`, `[data-hint]`, `#head`, `.cp-priv` | |
| `cover-names`, `cover-wm`, `cover-code`, `mark` | `#card [data-b="names"]`, `#card .cv-wm`, `#card .b-code`, `#card .cv-imp` | `mark` is the cover's centrepiece. W4 re-points it to `#card [data-own-square], #card .cv-imp`: the cover's white square |
| `leaving`, `paper`, `signup` | `[data-leave]`, `[data-paper]`, `[data-su]` | |
| `sheet`, `sheet-box`, `qr` | `[data-print-sheet]`, `[data-sheet-box]`, `svg.qr` | |
| `email-body`, `email-image`, `email-button`, `email-text`, `email-seal`, `email-env` | as named in `emailHTML`; `#mail-env .seal.is-w`, `#mail-env .o-arr` | |
| `show-view`, `show-in`, `live` | `[data-show]`, `[data-show-in]`, `#live` | |
| `year`, `reg`, `gone-env` | `.year`, `.reg`, `#gone-env` | for `baseline-rects.json` |

Roles that do not exist at the baseline. Each arrives with the workstream named, which writes the row; until then
the assertions that use it read `absent`. A role is written once, by the workstream that lands it first; a later
workstream reads the role as written and adds no second role for the same thing.

| Role | Arrives with | Selector |
|---|---|---|
| `cp-first`, `cp-words`, `cp-stage`, `cp-acts`, `cp-after` | W1 | `[data-cp-first]`, `[data-cp-words]`, `[data-cp-stage]`, `[data-cp-acts]`, `[data-cp-after]`. These are the couple page's block names for every later workstream |
| `open-btn`, `open-cap` | W2 | `#open-seal` (the button, which carries `[data-open]`), `[data-open-cap]` |
| `seal` (re-pointed if needed) | W2 | W2's seal must still resolve as `seal`: either it keeps `.seal.is-w` (it is emitted through `sealHTML("w")`) or W2 puts its own selector first |
| `seal-seat`, `seal-kept` | W4-0 | `[data-seal-seat]`, `.seal.is-k`. One owner for the square the seal rests in: W4, which writes both roles in its pass 0. W2 lands the seal on the seat and reads these two roles as written; there is no `seal-place` role |
| `seal-bed`, `throat` | W4-1 | `#card .seal-bed`, `#card .ol-back` |
| `their-square` | W4, in the pass that first draws it | `#card [data-own-square]` |
| `one-of-yours`, `bookplate`, `cost-slot` | W4-2 | `[data-told]`, `[data-key]`, `[data-cost]` |
| `light` (extended) | W4-1 | W4 adds its floor, contact and room selectors to the role, by class |
| `env-seams` (re-pointed) | W4-1 | `#card .ob-paper::before, #card .ob-paper::after` if W4 draws the seams as pseudo-elements |
| `su-seal` | W3 | `[data-su-seal]`: the square on the sign-up still that the hand-off lands on. W3 lands first, so the name is W3's. W5b draws its square with the same hook, outside every `[data-su-in]` group. One role; there is no `still-square` role and no `[data-su-sq]` (PLAN.md section 8, J5) |
| `copy-message`, `fix-names`, `take-back`, `done`, `call-line`, `dup-note`, `date-note` | W5a | `[data-copy="message"]`, `[data-act="change"]`, `[data-act="take-back"]`, `[data-act="done"]`, `.call`, `#names-dup`, `#wedding-echo` |
| `print-seal` | W5b | W5's own hook for the printed seal |

No workstream puts a `data-g` attribute on anything; every role above selects by a class or by a hook the build
needs for its own work (`data-own-square`, `data-seal-seat`, `data-su-seal`).

The gate reads the seal only through `seal`, `seal-layer`, `seal-any`, `seal-kept` and `su-seal`, and reads what
is animated from the log (M8). It asserts nothing about the seal's shadow layers; their names are W4's
(`.seal-sh.is-up` raised, `.seal-sh.is-rest` resting).

### 4.7 The measuring library

Injected by `context.addInitScript` as `window.__gate`. It is never part of the build file. Each method is defined
once here and named in section 7.

**M1 `settled`.** `page.goto(url)`; await `document.fonts.ready`; require `document.fonts.check('600 17px Geist')`
and `document.fonts.check('400 13px "Geist Mono"')`; await `__gift.ready` if the build has one;
`__gift.settle()`; two animation frames; `scrollTo(0, 0)`.

**M2 `painted(el)`.** Whether an element is on screen, and where. Rects alone lie in this file four ways, and the
critic's first pass was caught by three of them. An element counts as painted only if all hold:
effective opacity (the product of computed `opacity` from it up to `#app`) is over 0.05; no ancestor has
`visibility: hidden`; it is not back-facing where `backface-visibility` is `hidden` (code below); its box is not
empty. Its painted rect is its `getBoundingClientRect()` intersected with every ancestor that clips: `overflow`
`hidden` or `clip` (the ancestor's rect), and `clip-path: inset(a b c d)` (the ancestor's rect grown by the negative
insets times its own scale, `rect.width / offsetWidth`; `.obj.is-clip .o-cam` at line 166 clips the stage's foot
this way).

```js
facing(el) { let m = new DOMMatrix(getComputedStyle(el).transform), p = el.parentElement;
  while (p && getComputedStyle(p).transformStyle === "preserve-3d") {
    m = new DOMMatrix(getComputedStyle(p).transform).multiply(m); p = p.parentElement; }
  return m.m33 >= 0; }
```

**M3 `parts(root)`.** Every descendant of `root` that is painted (M2) and draws something: a text node of its own,
a background colour with alpha over 0, a background image, a box shadow, or an SVG shape. Elements with the `light`
role are left out. Returns painted rects with the role or first class of each.

**M4 `hit(el)`.** The hit-map. Scroll the control into view (`block: "center"`), then probe a grid of 10 columns by
3 rows: x at `left + (i + 0.5) * width / 10`; y at `top + 4`, the middle, and `bottom - 4`. A point is `ok` when
`document.elementFromPoint` returns the control, a descendant, or a `label` that contains it or names it with
`for`. Otherwise record the blocker's role or first class. The middle row on its own is the critic's ten points.

**M5 `target(el)`.** The effective touch size. From the control's centre walk up, down, left and right one pixel
at a time, to 40 px beyond its box, while `elementFromPoint` still returns it or a descendant. Report width and
height. This sees an `::after` expander and anything laid over it.

**M6 `steps(probe, from, to, step)`.** The deterministic sampler. One synchronous loop inside one `evaluate`:
`for (t = from; t <= to; t += step) { __gift.at(t); rows.push([t, probe()]); }`. Reading a rect or a computed
style flushes the animations at their new time, so no frame has to pass. Every geometric assertion over time uses
this. Three rules:
- It steps forward only, never back.
- `to` is clamped to one step before the moment's end, where the end is the largest `delay + d` in the moment's
  log (M8). An animation with `fill: "none"` or `"backwards"` that is paused at its end drops out of
  `document.getAnimations()` and can never be settled or stepped again; the turn is one. The end state is always
  read after `__gift.settle()`, or from a fresh load.
- After it the page is frozen (section 3): load again before anything else.

**M7 `live(probe, ms)`.** The real-time sampler, used only where time itself is measured (interruption, waiting,
first frame) and once per large move as a witness that M6 tells the truth. It refuses a duration that is not a
finite number over 0: the result is `error`, never a one-frame sample.

```js
live(probe, ms) { if (!(Number.isFinite(ms) && ms > 0)) throw new Error("live: bad duration " + ms);
  return new Promise((done) => { const rows = [], t0 = performance.now(); let last = t0, late = 0;
  const tick = (now) => { if (now - last > 34) late++; last = now; rows.push([Math.round(now - t0), probe()]);
    now - t0 < ms ? requestAnimationFrame(tick) : done({ rows, late }); };
  requestAnimationFrame(tick); }); }
```

If `late / rows.length` is over 0.2 the machine was busy: the result is `not-run`, and the stepped figure stands.

**M8 the logs.** The init script wraps `Element.prototype.animate` and pushes one record per call to
`__gate.anims`: `{ t: performance.now(), el, role, pseudo, d, delay, easing, fill, iterations, props, kf, offsets,
kfEasings, anim }`. `props` is every keyframe key except `offset`, `easing` and `composite`. `kf`, `offsets` and
`kfEasings` are read from `anim.effect.getKeyframes()` straight after the call: the keyframe count, each computed
offset, and the set of per-keyframe easings. `anim` is the Animation itself, kept so its `playbackRate` and
`playState` can be read later. It also:
- wraps `Animation.prototype.updatePlaybackRate`, `Animation.prototype.reverse` and the `playbackRate` setter
  (redefined from `Object.getOwnPropertyDescriptor(Animation.prototype, "playbackRate")`) and pushes
  `{ t, how, value, role }` to `__gate.rates`;
- listens for `transitionrun` on the document and logs `propertyName` and the computed duration;
- wraps `DataTransfer.prototype.setData` and `navigator.clipboard.writeText` to log what a copy writes (no
  clipboard permission is needed);
- replaces `window.print` with a counter;
- wraps `history.replaceState` and `pushState` to log every address.

Node side, the page listeners of `shoot-gift.mjs` are kept: console errors, page errors, failed requests, and any
request that is not `file:`.

A moment's clock is this log: its start `t0` is the first `animate` call after the gate's trigger, its total is
the largest `delay + d`, and its effective total is that figure divided by the playback rate where a rate was set.

**M9 angles and scale.** From the computed `transform`, as a `DOMMatrix` `m`: a flap's `rotateX` is
`atan2(m.m23, m.m22)` in degrees (this holds with `perspective()` in the same list, as `.of-hinge` has); the
card's `rotateY` is `atan2(m.m31, m.m33)`, sign dropped; uniform scale is `hypot(m.a, m.b)`. `none` is zero and one.
An element's rendered text size is its computed `font-size` times the product of the uniform scales of it and its
ancestors.

**M10 pixels.** Node cannot read a PNG without a dependency, so a spare blank page in the same context holds a
canvas. `page.screenshot({ clip })` returns a buffer; pass it as base64 to the spare page, draw it, and read
`getImageData`. `contrast(a, b)` is the WCAG ratio. `pair(clip, css)` takes the clip twice, once as it is and
once with `css` injected, and returns both: with the text made transparent it gives the backdrop under each
glyph; with the object hidden it shows whether the object painted there. Geometry is never read from pixels at
scale 1 where a rect will do.

**M11 text spacing.** `page.addStyleTag` with exactly this, the string that gave the critic 459 in 418:

```css
* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }
```

**M12 text surfaces.** `visible(root)`: `innerText`. `exposed(root)`: the text an assistive reader gets: every
text node not under `aria-hidden="true"`, `inert`, `display: none` or `visibility: hidden`, plus `aria-label`,
`alt` and `title`, plus the text of any element named by `aria-describedby` or `aria-labelledby`.
`leaves(root)`: each element with a text node of its own, with its rect, computed font family, size, weight,
colour, rendered size (M9) and effective opacity.

**M13 surface scan.** Everything a string could leak through: `document.title`; `location.href`; every address
logged by M8; every attribute of every element; the text of every node under `body` except `script` and `style`,
hidden and inert ones included; `::before` and `::after` `content`; console output; `localStorage`,
`sessionStorage` and `document.cookie`; every request URL; every copy payload.

**M14 `tabWalk`.** From a fresh load press Tab until focus returns to the start or 60 presses. Record for each
stop: role, accessible name, painted (M2), rect, and whether a ring shows (a clip with and without focus differs
on at least `1.5 * perimeter` pixels, whose median contrast with the unfocused pixel is 3 or more; clips at D1 and
P1 only).

**M15 `pdfPages`.** `page.pdf({ preferCSSPageSize: true, printBackground: true })`, read as latin1; count matches
of `/\/Type\s*\/Page(?![s])/g`; read each `MediaBox`. No match at all is `not-run`, never a pass. The buffer is
also written to the runs folder.

**M16 the QR.** `matrix(svg)`: the module grid, from the path's `M x y h1v1h-1z` runs and the `viewBox`.
Structural checks need nothing else: three finder patterns exact, timing rows alternate, the fifteen format bits
are a valid codeword for level M, the quiet zone is four modules. The independent check needs an encoder. The App
already depends on `qrcode`, but the lab does not resolve it. The gate tries, in order: `GIFT_QR_MODULE` (a path to
an installed `qrcode` package), then `createRequire(<repository root>/package.json).resolve("qrcode")`. If neither
resolves, QR-02 is `not-run`. It never passes on the structural checks alone, and nothing is added to
`package.json`.

**M17 baseline boxes and words.** `rects(roles)` returns the `getBoundingClientRect()` of each named role, settled,
at `scrollY` 0. The first proof run on `89742348` writes `gate/baseline-rects.json` for `give`, `mint`, `redeem`
(settled), `flipped` and `gone` at D1, D2, T1 and T2, for the roles `object`, `card`, `head`, `start`, `turn-btn`,
`priv`, `year`, `numeral`, `seat-new`, `seat-next`, `reg` and `gone-env`; and `gate/baseline-copy.json`, the set
of sentences in `visible(body)` for every state. Any assertion that says "the baseline rect" reads the first file.
The second feeds `copy.new` in the report (4.10). The reviewer reads both before they are committed; neither is
rewritten afterwards.

### 4.8 Limits

`gate/limits.json` at W0. One file, one set of numbers, for all six workstreams.

```json
{
  "sampleMs": 10,
  "fit":      { "actionBottomMargin": 8, "airAbove": 24, "airBelow": 16,
                "cardMinWidth": { "390x844": 296, "390x664": 296, "360x640": 200, "375x553": 200, "320x640": 200 },
                "aspect": 1.41, "aspectTolerance": 0.02 },
  "hit":      { "cols": 10, "rows": 3, "minTarget": 44 },
  "speed":    { "large": { "minShortSide": 160, "lengthsPerS": 6, "capPxPerS": 3200 },
                "small": { "capPxPerS": 1200, "perFrameOfWidth": 0.6 } },
  "hinge":    { "maxDegPerS": 1050 },
  "story":    { "min10to90Ms": 160, "maxStepShareOfPeak": 0.2, "signFlipFloorShare": 0.05 },
  "flight":   { "min10to90Ms": 400, "min10to90MsBelow768": 180, "movedPx": 4, "movedByMs": 150, "handoverPx": 0.5 },
  "turn":     { "maxDegPerS": 300, "maxStepDegPerS": 20, "reverseMaxDegPerS": 320, "reverseMaxStepDegPerS": 110,
                "minDegAt100": 8, "pressScale": 0.99, "pressWithinMs": 80 },
  "sheet":    { "aspectTolerance": 0.005, "maxGrowthPerFrame": 0.15 },
  "opening":  { "sealedForMs": 3000, "idleMinMs": 4000, "liftMinMs": 300, "liftMaxMs": 400, "flapMinMs": 250,
                "totalMaxMs": 2400, "sealedArrivalMaxMs": 900, "wordsByMs": 2400, "wordsByReducedMs": 1560,
                "tailMaxMs": 360, "clearancePx": 4, "readMinPx": 13 },
  "budget":   { "venueMaxMs": 1400, "mintBelow768Ms": 900, "pressMaxMs": 360, "kitLandMs": 360, "showOpenMs": 400,
                "showCloseMs": 220, "copyCheckMs": 220, "copyRevertAtMs": 1400, "copyRevertFadeMs": 140,
                "initialMs": 140, "printMs": 900, "turnMinMs": 560, "turnMaxMs": 900, "startMaxMs": 900,
                "goneMs": 560, "emailMs": 1400, "interruptMs": 80, "navigateMs": 140 },
  "contact":  { "windowMs": 400, "leadMs": 40 },
  "wave":     { "lastWithinMs": 400 },
  "contrast": { "text": 4.5, "largeText": 3, "mark": 3 },
  "email":    { "minTextPx": 11, "sealMinPx": 56, "sealMinTravelPx": 10 },
  "print":    { "clearMm": 5, "qrMinMm": 25, "qrMinShowPx": 168, "inkMaxShare": 0.1 },
  "sampled":  [ "turner", "lift", "edge", "light", "fly-path", "email-seal", "email-env" ],
  "lateStarts": [ { "name": "copy-revert", "after": "copy", "atMs": 1400, "why": "brief section 9: Copy reverts at 1400 with a 140 fade" } ],
  "rate":     [ { "name": "turn-reverse", "how": "reverse", "roles": ["turner", "lift", "edge", "light"], "why": "brief section 9: a second press reverses the turn from where it is" } ]
}
```

**Who owns which number.** W0 owns this file and every key name in it. The workstream that owns a number owns
its value. Nothing is renamed and nothing is removed by any workstream, and there is one key per number (PLAN.md
section 8, J8). The motion numbers (`sampleMs`, `speed`, `hinge`, `story`, `flight`, `turn`, `sheet`, `wave`) are
W3's limits L1 to L6 and its turn and flight figures, copied from W3 section 4.1 and section 7. W3 is their
single source. They are written here at W0, not later, for two reasons: W2 lands before W3 and its timeline must
already meet them, and the baseline proof needs them to be the numbers the fixes will be held to. W3's pass 0
confirms each value against its own section 4.1 and changes a value only where 4.1 differs, with the `why`. It
does not edit the gate's readers. It adds only these new keys, under these names: `flight.minVisibleMs` 400,
`flight.minVisibleMsBelow768` 300, `flight.maxHoldMs` 140, `turn.minDegAt17` 1, `turn.clearPx` 4,
`turn.reverseMaxCarryDeg` 8, `story.strikeMaxMs` 80, `story.strikeNearShare` 0.1, and `paths.allowed`, the closed
list of sampled paths: `turn`, `turn-back`, `flight`, `seal-home`, `seal-start`, `seal-in`, `card-home` (J2). It
leaves `sampled` in place, because the baseline proof reads it.

The `opening` timings are W2's values under the names above. W2 adds only `opening.linerHoldMs` 300 and
`opening.linerHoldMsHeld` 280. It uses `wordsByReducedMs`, `idleMinMs`, `readMinPx` and `tailMaxMs` as they are
named here and adds no second name for any of them. `opening.sealedArrivalMaxMs` is 900 at W0, the brief's own
figure for when the page is legible. W2 lowers it to 560 in its pass B1, once pack 1 has been answered and the
brief row that carries the 560 has been written (J17). Holding 4000 and 1560 here as limits is not an answer to
pack 1: OPEN-16 takes no side on whether the envelope opens by itself, and the brief states neither number until
the founder has seen pack 1. `opening.tailMaxMs` is the tail that ends the opening when Start is pressed while it
is under way (J1).

`fit.cardMinWidth` is W1's size table. W1 adds `fit.sizeFloor` at its pass: the floor for `__gift.fit().size`
at each listed viewport size, read by PH-06.fit. `email` and `print` are W5's. `email.sealMinTravelPx` stays 10: W5b builds a lift of 20 px in the mail-size
drawing and reports the figure as built (J20). The handover press has one key, `budget.pressMaxMs`, the brief's
360; there is no `ven.pressStillMs` (J10). The card's proportion is `fit.aspect` within `fit.aspectTolerance` at
every size, under text spacing too; there is no looser allowance below 768 (J19). No other spec's acceptance
table carries a number of its own for these measurements: it cites the key.

Two more blocks are named here, as the owning specs wrote them, and are added by their owners in their own passes
with their own values (PLAN.md section 8, J29). `shelf`, W1's, from W1 section 7.1: `shelf.tile`,
`shelf.centresMax` and `shelf.centresMin`. `object`, W4's, from W4 section 7.1: `object.growMax`,
`object.fieldWhole`, `object.fieldForbidden`, `object.fieldContrast`, `object.textBackdropLumMax`,
`object.seatClearPx` and `object.roomBesideMax`. No other key is added to either block. W5's keys are named here too, as W5 section 7 wrote them, and are
added by W5a and W5b in their own passes: `ven.buttonShiftPx`, `ven.doneFoldPx`, `print.qrMinShowDeskPx`
(W5a); `end.homeChordMaxPx`, `print.clearTopSideMm`, `print.clearBottomMm`, `print.clearFoldMm` (W5b);
`ven.registerStillMs` only on a yes to pack 2 item 2.2 and `end.homeStillMs` only on a yes to pack 4 item
4.4 (J11). `print.clearMm` and `print.qrMinShowPx` stay. The opening's reduced
total keeps its one key, `opening.wordsByReducedMs`, as above.

How the motion limits are applied:
- **One sampling step.** Every speed, angle and step figure is taken between neighbouring samples `sampleMs`
  apart (10 ms) by M6. Where the critic measured at 20 ms, the assertion also reports the 20 ms figure for
  `reproduce` and judges the 10 ms one.
- **Large objects (L1).** A translating part whose painted shorter side is `speed.large.minShortSide` or more
  (the envelope, the card, the print sheet) may move at most `min(lengthsPerS x its own length along the travel,
  capPxPerS)` px/s. The gate reads the part's own box, so the limit follows any size change: 3,200 for the XL
  envelope (542 long), 2,712 for M (452), 1,830 for S (305), 2,976, 2,508 and 1,692 for the three cards.
- **Small objects (L2).** Anything smaller (the seal, the flying square) may move at most `speed.small.capPxPerS`
  and at most `perFrameOfWidth` of its own width at that moment in 16.7 ms.
- **Hinges (L3).** A flap may turn at most `hinge.maxDegPerS`. The card's turn at most `turn.maxDegPerS`; a
  reversal at most `turn.reverseMaxDegPerS`.
- **Sheets (L4).** A sheet that grows to become the page keeps its proportion within `sheet.aspectTolerance` and
  grows at most `sheet.maxGrowthPerFrame` in 16.7 ms.
- **Story moves (L5, L6).** Between 10 and 90 per cent of its change a story move takes at least
  `story.min10to90Ms`; between neighbouring samples its speed changes by at most `maxStepShareOfPeak` of its peak
  and never changes sign while above `signFlipFloorShare` of its peak. The turn is held to
  `turn.maxStepDegPerS` in place of the share. Which moves are story moves is W3's list (its section 4.1); the
  gate reads it as the roles `env-body`, `flap`, `fly`, `turner`, `paper`, `sheet-box`, and for the opening `seal`,
  `flap`, `card` and `env-body`. A move of 24 px or less on `--ease`, a press and a give are not story moves.
  The show view's rise is built on `--travel`, as the brief says, and is not a story move either, so L6 does not
  apply to it (J18).
- **Explorations are held to the same file.** A version of the opening that needs a different number shows as a
  `fail` with its value. That is information for the pick, never a hidden allowance: nothing but an entry in
  `limits.json` with a `why` and an `authority` moves a limit, and none is written for an exploration.

What the numbers do to the baseline, worked from the two curves so the proof can be believed. `--travel`'s
steepest slope is 4.95 times its average. The baseline rise is 542 px in 560 ms on `--travel`: sampled at 20 ms it
peaks at 4,596 px/s (the critic measured 4,595), at 10 ms at 4,729; the limit for that envelope is 3,200. The
phone rise is 305 px in 360 ms: 3,872 at 20 ms (the reviewer measured 3,875), about 4,005 at 10 ms, against
1,830. The couple's flap is 180 degrees in 560 ms on `--ease`: it peaks near 1,380 deg/s at 10 ms against 1,050,
passes 5 to 96 degrees in about 70 ms stepped, and 20 to 160 degrees in about 180 ms against 250. The baseline
turn peaks at 780 deg/s and steps by 370 between two samples, against 300 and 20. All four are red, as they must
be.

**The three lists.**
- `sampled`: the roles whose animations may have more than two keyframes on the baseline (MOT-15). At W0 it is
  exactly the baseline's: the turn's five elements, the flight's path, and the email image's seal and envelope.
  No entry is ever added. It is the legacy form of the rule. From W3's pass 0 the build's rule is the closed list
  `paths.allowed` (the seven names above), and every new animation of more than three keyframes carries a
  `path:` id. The baseline's own turn, flight and email animations keep the legacy form until the pass that
  rewrites each (W3's passes A and B; W5b for the email), and the clause MOT-15.legacy closes it stage by stage.
  `sampled` stays in the file for the baseline proof. Version B's two extra paths (`hold-flap`, `hold-dip`) exist
  only in its exploration file, show there as a `fail` of MOT-15 with their names, are stated in pack 1 as B's
  cost, and join `paths.allowed` only if the founder picks B.
- `lateStarts`: the only animations that may be created after a moment's first 20 ms (G0-06). At W0 it is Copy's
  revert. W2 adds nothing: there is no idle nudge, and the idle opening is kept out of every stepped moment by
  `idle=off` and is measured by OPEN-16 alone.
- `rate`: the only playback-rate changes allowed (MOT-15). At W0 it is the turn's reversal, and nothing is ever
  added: Start pressed during the opening changes no playback rate (J1). W3's pass B stops calling `reverse()`.
  The `turn-reverse` entry stays in the file, because nothing is removed from it and the baseline proof still
  reverses (J8, J22). From that pass MOT-09's clause `.rate` holds the build to no rate change at all.

### 4.9 The couple's opening, once it is press-driven

The opening is a design pick that has not been made. The gate does not assume which version wins. W2 owns the
names; the gate reads them as W2 defines them.

- `?scene=redeem&idle=off` paints the envelope sealed and waiting. Assertions about waiting, fit and the control
  run here.
- `window.__gift.open()` starts the opening exactly as the couple's own act would, creating every animation of the
  moment in that one call. `__gift.at(ms)` then steps it, counted from the press, and `__gift.settle()` lands it.
- `?scene=redeem&opened=1` paints the page already opened and still, with no animation. Every settled-state
  assertion on the couple's page runs here, so none of them waits on motion.
- `window.__gift.openState` is W2's state word. It returns `"sealed"`, `"opening"` or `"open"`. The gate folds it
  into three phases with one table and never compares the raw word anywhere else:

| `openState` | Phase the gate uses |
|---|---|
| `sealed` | `waiting` |
| `opening` | `under-way` |
| `open` | `done` |
| anything else, or the name missing after W2 has landed | `error` |

  W2's five finer values (`sealed`, `pressing`, `opening`, `out`, `settled`) live on `data-cp-open` on `.cp-page`.
  That attribute is the opening's state and W2's own; the gate does not read it. `[data-open]` is the button
  `#open-seal` and nothing else (J3).

- `window.__gift.idleOpenMs` is `null` when the idle timer is off, or its time in ms. If the name is missing the
  idle clause of OPEN-16 is `absent`; it is never treated as a number.
- The real button is the role `open-btn`. Under reduced motion the gate identifies the three stills by what is
  painted (RM-02), not by an attribute, so it does not matter what W2 calls them.

On the baseline none of these exist. The gate then drives the old arrival with `__gift.replay()`, records
`legacy: { opening: "replay" }` in the report, and OPEN-02, OPEN-10, OPEN-11, OPEN-13 and OPEN-16 are `absent`.
That fallback is what lets OPEN-01, OPEN-03 to OPEN-09, OPEN-12, OPEN-14 and OPEN-15 be measured first on
`89742348`. It stays in the script for the baseline proof. W0's short pass at plan step 10, after W2's B1 and B2,
retires it from everyday runs (7.1).

Whatever the gesture is (a press, a press and hold), three things are asserted the same way: Enter on a real
button opens it fully; a tap on the seal never turns the card and never cuts the envelope away; and nothing but a
press on a control changes the course of the opening.

Start pressed while the opening is under way has one design (J1), and the gate holds it in one place. The
opening is W2's, so W2's tail ends it: every part the opening was moving finishes its own move at normal rate
inside `opening.tailMaxMs`, the card on the named path `card-home`. The seal is not the tail's: W3's hand-off
reads the painted seal's box at the press and carries it. The hand-off's `budget.startMaxMs` runs from the press
and the address is set at the press. No playback rate changes. There is no `hurry()`, no ghost, no `freeze()` and
no cross-fade for this case. The one assertion is W3-38 (gate id OPEN-19, W2's tail row tightened; 7.1), which OPEN-07 cites and does not
measure a second time. "Ended within `opening.tailMaxMs`" means every animation the tail creates; the hand-off's
own sheet and seal run their `budget.startMaxMs` from the same press (J23).

An exploration file is checked with
`--file=explore/<name>.html --stage=W2 --only=G0,S,PH,HIT,OPEN,RM,CUST,COPY,MOT-15,MOT-17`.
`--stage=W2` is used, and not `W2-X`, so that the OPEN rows W2 owns are due on the file. Results owned by `W5a`
or `W4-0`, which come before `W2` in `stages.json`, are read as not yet built and are not held against an
exploration. W2's exploration files copy W4's seal and seat contract as written, so no seal in them carries an
ampersand, and they draw the no-seat form at `?seat=0` (J4, J6). The baseline itself is run at `--stage=W2-X`
after an exploration pass, to show that nothing on it moved.
An exploration file is always run at its owner's stage under `--file` (PLAN.md section 8, J32).
`gift/explore/w5-home.html` is W5b's exploration copy of `home`, the only place its arrival is built until the
founder answers pack 4 item 4.4 (J11). It is run with the same command at `--stage=W5b`, with `END` added to
`--only`, so that W5-22's row, END-09, is due on it.
On `gift/explore/open-b.html`, MOT-15 reports Version B's `hold-flap` and `hold-dip` as paths off
`limits.paths.allowed`. The reviewer accepts exactly that red on that file, and it is shown in pack 1 as B's
cost (J2, J32). It is not an allowance: nothing is written to `limits.json` or `allow.json` for it.
An exploration file's fonts must be addressed `../../fonts/`; G0-01 fails loudly if they are not, so no exploration is measured in a
fallback face.

### 4.10 Report, table and frames

`gate/report.json` is written only for a full run of the default file. Runs with `--file`, `--rev` or `--only`
write `report.json` to the runs folder instead.

```json
{ "gate": 1, "file": "gift-h.html", "sha256": "<of the file>", "rev": "<HEAD or --rev>", "dirty": true,
  "stage": "W1", "mode": "gate", "counts": { "pass": 0, "fail": 0, "absent": 0, "error": 0, "notRun": 0, "later": 0, "regressed": 0 },
  "results": [ { "id": "PH-01", "owner": "W1", "closes": ["1", "C-01", "R03"], "scene": "redeem", "size": "390x664",
                 "status": "fail", "value": { "top": 642, "bottom": 690 }, "limit": "bottom <= 656", "frame": "PH-01-redeem-390x664.png" } ],
  "proposals": [], "copy": { "new": [], "gone": [] }, "exceptions": [], "limitsChanged": [], "retired": [],
  "legacy": {}, "witness": {}, "timing": {}, "ranAt": "" }
```

`dirty` is `true` for a pass under review, which is the working tree on top of the last accepted commit, and `rev`
is then that commit (4.13; PLAN.md section 8, J39). `results` is sorted by id, scene, size; numbers are rounded to one decimal. `witness`, `timing` and `ranAt` are the
only parts that may differ between two runs of the same file.
- `proposals` repeats `gate/proposals.json` with, for each entry, whether its text was found where it is declared.
- `copy.new` lists every visible sentence, by state, that is not in `baseline-copy.json`; `copy.gone` lists every
  baseline sentence no state shows any more. Neither is judged. They are the mechanical half of "every changed
  word is read".
- `exceptions` repeats `allow.json`. `limitsChanged` lists every key of `limits.json` whose value differs from the
  committed one, with its `why`. `retired` lists retired ids with their successors.
- Neither the report nor any file in `gate/` ever holds the code or the link whole (trap 16), or a cost or
  length candidate (COPY-05).

The printed table has one line per result that is not a plain pass, then the counts (the figures here are only an
example of the form):

```
FAIL   PH-01   redeem   390x664   bottom 690 > 656                     closes 1, C-01, R03    W1
later  OPEN-06 redeem   390x844   flap 20 to 160 deg in 180 ms < 250   closes 3, MO-01        W2
...
150 assertions · 380 results · pass 290 · fail 2 · later 86 · not run 1 (QR-02: no encoder) · regressed 0 · 149 s
```

Frames go to `<runs folder>/gate/<label>/`, never into the repository. A failing assertion writes one PNG named by
id, scene and size, with a 2 px `#ef4444` outline injected round the offending rect. `--frames` also writes the
fixed set in section 7.

### 4.11 Adding an assertion

Every later fix adds or tightens at least one assertion in the same pass. There is one catalogue, the one in
`check-gift.mjs`. The acceptance tables of W1 to W5 are lists of what must be true; when they are built, each row
of theirs becomes part of this catalogue by one of two routes, and never a second assertion for a measurement the
catalogue already makes:

- **Folded.** The row measures what an existing gate id measures. It is added to that id as a clause, the id's
  `from` list gains the row's own id (`"from": ["W2-10"]`), and the number goes to its key in `limits.json`. If the
  two numbers differ, the tighter is used, unless section 7.1 of this spec has already decided between them.
- **New.** The row measures something new. It takes a new id in its section (`OPEN`, `MOT`, `OBJ`, `VEN`,
  `END`, `EM`, `PH`, `HIT`, `A11Y`, `CUST`, `COPY`, `PRINT`, `RM`), with the row's own id in `from`. W0 owns
  every id, and an id is never reused. No builder picks "the next free id": a new id is one reserved in 7.1 or
  one fixed in the pass brief by the reviewer (PLAN.md section 8, J12).

Section 7.1 lists the folds this spec can already see. `--list` prints `from`, so any row of any spec can be found
by its own id.

The steps, which the gate checks:

1. Give it its id, an `owner`, the ids it `closes`, its `from`, its sizes, and a key in `limits.json` if it has a
   number.
2. Add its entry to `expect-baseline.json` with what it does on `89742348`: `fail` with the value, `absent`, or
   `pass`. Proof mode fails on any assertion with no entry.
3. Show it red before the fix: `node gift/check-gift.mjs --rev=<the commit the pass started from> --only=<id>`
   must exit 1. The output goes in the pass's evidence.
4. Use roles from `selectors.json`, never a bare class. Add the role if it is new.
5. If the fix is a new scene or state, add it to the gate's state list and to `ALIAS` in the build so the audit
   can reach it by `?state=`. List the new scenes, states, stills, moments and sizes in the pass's report. Do not
   edit `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json`: the reviewer
   (Fable 5.2, as W6) applies the list after the step, as PLAN.md section 13 tables it (J15).
6. If the wording it shows waits on the founder, give its element `data-proposal="<id>"` and add an entry with
   the same id to `gate/proposals.json` (`{ "id", "scene", "role", "text", "decision", "status": "proposed" }`).
   COPY-10 fails if an element has no entry or an entry has no element. When the founder approves it, the
   sentence loses the attribute and the entry moves to `copy-lock.json` with the reference of the founder's
   words, in the same pass (J14). A sentence that is only spoken (a live-region sentence or a label) cannot carry
   the attribute: its entry is marked `"spoken": true`, it is read in `exposed` of its role on its scene, and the
   builder lists it in the pass report (PLAN.md section 8, J33).

**Interim assertions.** An assertion written for a state of the build that a later workstream is designed to
replace says so when it is written: `"interim": { "until": "W2", "successor": "OPEN-04" }`. The successor must
exist in the catalogue, though it may still be `later`.

**Retiring.** An assertion may be retired only when its subject is designed away (the legacy arrival) or its
successor has landed. A row that passes on the baseline, a `KEEP` row above all, is never reworded and never
retired to suit a rebuilt part: the role it reads is re-pointed (MOT-14 and `kit-first`; OBJ-03 and `mark`).
Only the reviewer retires a row, with a reason, through this field and nothing else; there is no
`gate/retired.json` (PLAN.md section 8, J38). No builder retires a row: a builder whose pass lands a successor,
or finds a row with nothing left to measure, stops and reports it. The reviewer marks the assertion
`"retired": { "why": "...", "successor": "<id>", "by": "<the pass in which the reviewer retired it>" }` in the
pass that lands the successor. It stays in the catalogue, still runs in the baseline proof, and no longer counts
in a gate run. The ratchet accepts a retired id only while its successor passes. Ids are never reused. Each later
spec's section 7 names the ids it expects to be retired; the reviewer rules on each, and on any retirement no
spec names.

### 4.12 The other two checks

- **The elevate audit** keeps its job: the lock's colours, weights, families, radii, ramp, leading, CSS times, and
  contrast on flat grounds, at 1440x900, 1280x800, 768x1024 and 390x844. The gate adds what the audit cannot see.
  Where both look, the gate measures the hard cases: text over a gradient by pixel (OBJ-09), the target a finger
  can reach (HIT-02), and the ramp, the radius ladder and text opacity as computed, at the five sizes the audit
  never loads and for sizes set through custom properties, `calc()` or script (G0-08 to G0-10).
- **`shoot-gift.mjs`** keeps its job: the frames a person reads, and its own five loud failures. The gate takes the
  same lock, so the two never overlap. The audit takes no lock, so the protocol runs the three one after another.
- W0 edits neither, and no builder of any workstream edits either, or `gift/build-hybrid.mjs`. Section 6 lists
  what W1, W2 and W5 need from them when their work lands; each builder names it in its report and the reviewer
  (Fable 5.2, as W6) makes the change (J15).

### 4.13 The review protocol, mechanical half

The reviewer runs this after every pass, from the lab folder, in one shell, one command at a time. Where the
session provides the shared queue for heavy jobs, each browser command goes through it.

The builder commits nothing, so the pass under review is the working tree on top of the commit the pass started
from, which is the last accepted pass. The reviewer commits it as one commit only when every step below holds.

```
1  git rev-parse --short HEAD ; git status --short
2  git diff --stat HEAD -- . ; git diff --quiet HEAD -- ../../../../package.json ../../../../pnpm-lock.yaml
3  node gift/check-gift.mjs --rev=89742348 --expect=gate/expect-baseline.json --label=baseline
4  node gift/check-gift.mjs --stage=<this pass's stage name in stages.json> --frames --label=<this pass>
5  node <elevate skill>/scripts/audit.mjs --lab=gift/audit-h --viewport=1440x900     (then 1280x800, 768x1024, 390x844)
6  node gift/shoot-gift.mjs --key=h --only=stills,seq        (add ,video on a motion pass)
7  git diff HEAD -- gift/gate/
```

What each must show:
1. `HEAD` is the commit the pass started from, the last accepted pass, and the changes listed are the pass and
   nothing else. No commit was made by the builder.
2. Only files in the pass's border changed. `package.json` and the lockfile did not. `GIFT-BRIEF.md`,
   `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` and `gift/audit-h/elevate.config.json` did not.
3. Exit 0: the gate still sees the baseline as the review did. This is the proof that a green result is not a blind
   one, and it is rerun every pass because every pass may touch the script.
4. Exit 0, no `error`, no `regressed`; the `sha256` and the pass and fail sets equal to the `gate/report.json`
   the builder left in the working tree. Every `not-run` is read and accepted by name. `copy.new` and
   `copy.gone` are read sentence by sentence. `proposals` is read: every entry found where declared, and every
   `data-proposal` element paired with an entry.
5. Zero findings at each size.
6. `problems: []`.
7. Every changed threshold, list entry, role, exception, locked sentence, allowed word, stage and retirement is
   read. A loosened limit, a new list entry, a new exception, a retirement or a changed locked sentence without a
   recorded reason sends the pass back. A changed entry in `expect-baseline.json` without the reviewer's own
   ruling in it sends the pass back.

Then the frames in section 7 are read by eye. The gate decides nothing by taste; it only clears the ground for it.

What a pass must leave:
- In the working tree, for the commit the reviewer makes for the pass: the build, `gate/report.json` from a full
  run at that state, and any new assertions with their `expect-baseline.json` entries. The reviewer adds the
  shots from step 6 and makes the commit. In the report, `rev` is the commit the pass started from and `dirty`
  is `true`; the `sha256` of the file is what ties the report to the state that is committed.
- In the session scratchpad, under `<runs folder>/gate/<label>/`: `gate.txt` (the full output of step 4),
  `baseline.txt` (step 3), `red-first.txt` (4.11 step 3, one block per new assertion), `audit-<size>.txt` for the
  four sizes, `shoot.json`, the failure and fixed frames, the print PDF, and `pass.json`: the commit, the file's
  `sha256`, the ids added, folded and retired, the ids turned green, every `not-run` with its reason, every
  `derived` value the run recorded, and anything the builder could not make reproduce.
- Nothing is reported that was not observed on the final state. A step that could not run is written as not run.

What the gate does not replace. These are steps of the plan, not of this script, and a green gate never stands in
for them: the two blind panels of six seats (panel one after W3's passes, plan step 12, before W4 pass 1; panel
two at the end, plan step 17); the founder's four rendered packs (pack 1 after step 6, pack 2 after step 7,
pack 3 after step 8 and answered before step 14, pack 4 after step 15); a hand check on two real phones, one of
each platform, before pack 1, for the things 4.5 says the gate cannot see; and the test prints before pack 4.
The gate's part in each is to supply the frames (`--frames`) and the report at the exact commit. Their results are kept with the plan's evidence, not in
`gift/gate/`.

## 5. Build notes for Opus 5.5

Each step is one reviewable change. The builder commits nothing; the reviewer commits the pass as one commit once
the gate is green. Red-first proof uses `--rev=<the commit the pass started from>`. W0 is three passes in the
plan's order (PLAN.md section 5): pass 1 at step 1 (everything below, to a baseline proof), pass 2 at step 2
(whatever the proof run shows did not reproduce, answered row by row), and one short pass at step 10, after W2's
B1 and B2, that retires the legacy replay opening from everyday runs. The builder edits `gift/check-gift.mjs`,
`gift/gate/` and, in pass 1 only, the lab's `.gitignore`; nothing else.

Order of work:

1. Write the runner: arguments, `--list`, the lock, the memory floor, `--rev`, contexts, `ok()`, the result model
   (owners, `ownerFor`, stages from `stages.json`, the ratchet, retirement), the report and the table. Prove it
   with two dummy assertions before writing a real one.
2. Write the init script (4.7, M8 first, then M2 to M7) and `selectors.json`.
3. Write `S-*`, `G0-*` and the floor sweep. Run `--stage=W0` on the baseline: it must exit 0. If a `KEEP` row
   marked (d) is red, stop and report it (4.4); do not adjust it.
4. Write the sections in catalogue order. After each, run it alone with `--only=` and compare with section 7's
   last column before moving on.
5. Write `expect-baseline.json` from section 7's last column. Run proof mode; it writes `baseline-rects.json`,
   `baseline-copy.json` and `indigo.json` on its first run. Fix the script, never the numbers.
6. Record every `derived` value the first run produced in `pass.json` for the reviewer to confirm.
7. Write `gate/README.md`. Add `gift/.gate-rev-*.html` and `gift/.shoot.lock/` to the lab's `.gitignore`.

Structure: one file. Keep the catalogue as an array of
`{ id, owner, ownerFor, closes, from, sizes, scenes, limit, interim, retired, run(page, ctx) }` so `--list`,
`--only`, stages and proof mode all read the same data. `run` returns `{ status, value, limit, rect }` and never
prints. Every number in a `run` comes from `limits.json` by key; no threshold is typed into an assertion.

The traps. Each of these would produce a confident wrong number.

1. **Three selectors that do not move.** `.o-flap` is a fixed box; `.of-hinge` rotates. `[data-fly]` is a fixed
   box; `.fly-x` and `.fly-s` move. `[data-seat]` matches seat 0, not the new one. The critic's first pass read
   a flap that never opened, a flight with a peak of 0 px/s, and the wrong square, from exactly these
   (`measures.json`: `F.flap`, `G.flyPeakPxPerS`, `I.seat`). How to tell: any series that is constant, or any
   speed of zero, is an `error`. The gate enforces this on itself.
2. **Rects are not paint.** `.ol-hinge` at `rotateX(-180deg)` with a hidden back face has a full rect and paints
   nothing. That invisible rect is finding 14. An element at opacity 0 has a rect. An envelope clipped at the
   stage's foot has a rect that runs to y 1254. Use M2 for every "is it on screen" and "does it touch" question,
   and `elementFromPoint` for every "can it be pressed" question. They answer different things: the liner fails
   the second and passes the first.
3. **`elementFromPoint` skips `pointer-events: none`.** So it cannot be used for collision: W1's fix for finding
   14 will set that on the envelope's parts. Collision is M3 rects, with M10 `pair` for the evidence frame.
4. **`at()` freezes the page.** After any M6 run, `page.goto` again before a real-time sample, an interaction or a
   settle. How to tell: a press that should settle a moment does nothing.
5. **Never step to a moment's end, and never step back.** A `fill: "none"` animation paused at its end leaves
   `document.getAnimations()` for good (section 3). The turn is `free` and `fill: "none"`: sampled to 900 it can
   never be settled, and any class that waits on its `finished` promise is never cleared. M6 clamps to one step
   before the end; read the end after `__gift.settle()`. How to tell: `settle()` after a stepped turn leaves the
   card mid-air, or a later workstream's "turning" class is still on the object.
6. **Never start `flipped` or `handover` with `replay()`.** It starts the turn on the next frame (2029) and the
   press from a 400 ms timer (2028), after any `at()` has already run, so the stepped page shows nothing moving.
   Start the turn with `__gift.turn()`. Start the press by loading `?scene=mint`, settling, and calling
   `document.querySelector('[data-press]').click()` inside `evaluate`; once W3 lands `__gift.press()`, use that.
   `replay()` is used for one thing only: the legacy arrival on `redeem` (4.9), which has no timer.
7. **Playwright's own input is input.** `page.mouse.click`, `keyboard.press` and `mouse.wheel` all reach `still()`
   and land a venue moment. Use them only where that is the test (KEEP-07, OPEN-07). To start something without
   input, call `__gift.open()`, `__gift.turn()` or the element's `click()` inside `evaluate`.
8. **The mint hides `#app` until the fonts are in.** "The first frame" of the mint is the first `animate` call in
   the M8 log, not the navigation.
9. **A moment's clock is the log, not a stopwatch.** Budgets (MOT-05, MOT-16, OPEN-10) are `max(delay + d)` over
   the moment's logged animations, which is exact. Real time is only the witness. A logged playback rate changes
   the effective total: divide by it, and report both.
10. **Moments must be made in one call, and G0-06 says exactly which.** `at(ms)` sets every animation to the same
    time. That is only true to the design if the whole moment was created together. G0-06 checks the nine moments
    M6 steps and nothing else. Copy's revert is started by a timer by design; it is in `lateStarts` and is not a
    stepped moment. Do not widen G0-06 to "any animation made without input": the baseline would fail it, and so
    would W2's idle timer, which is designed.
11. **The duration at creation is not the whole truth.** A playback rate set later, or forty keyframes on a
    two-curve animation, changes what plays without changing `d` or `easing`. That is why M8 logs rates, keyframe
    counts, offsets and per-keyframe easings, and why MOT-15 reads all four. `reverse()` is a rate change; the
    turn's reversal is the one in `limits.json` `rate`. W3's pass B stops calling it; the entry stays in the file
    (4.8; J8, J22), and from that pass MOT-09 allows no rate change on the build. No other rate change is ever
    allowed: Start pressed during the opening sets none.
12. **Scroll before you probe, and say which.** Fit assertions (PH) read at `scrollY` 0 and never scroll. The
    hit-map scrolls each control to the centre first. Do not mix them in one probe.
13. **Phones are a phone context.** `isMobile` and `hasTouch` make `(pointer: fine)` false, so the hint reads
    "Tap the card". Do not compare a phone string with a desk string.
14. **Pixels.** Read at scale 1 from PNG only. Scale 3 is for ink bounds (OBJ-08) and the mark (OBJ-03) and
    nothing else. Never hand-pick a coordinate: the critic's emblem figure came from three fixed points; the
    gate finds the glyph by difference (`pair` with the glyph made transparent) and reports the median.
15. **Forced colours.** Computed colours are system colours there. Assert structure (a border or outline exists
    and has width), never a hex.
16. **Print.** Never call the page's own print. `page.pdf` uses print media by itself; `emulateMedia` is for the
    DOM reads and must be reset. A PDF whose page objects cannot be found is `not-run`.
17. **The gate may inject CSS for three things only:** the text-spacing test, a `pair` shot, and the failure
    outline. Never to make a probe work. If a thing cannot be measured without changing the page, it is `absent`.
18. **Copy scans read what is rendered,** not the source. The source holds `mint`, `seat` and `redeem` as scene
    names, classes and one address, and `free` as a property name nine times; none is on screen. The one allowed
    `redeem` is inside `app.signalstudio.ie/redeem/`, removed before the word rule runs, as `interaction-check.mjs`
    does. The one source scan for words, S-06, strips `/* */` and `<!-- -->` comments first (line 34's comment
    says "payment card") and leaves bare `free` out of its list for that reason.
19. **The code is absent from the markup by design** (line 835 joins it). Build the gate's copy of the code and
    the link the same way, from three parts, so the gate's own source and report never hold it whole where a scan
    of the repository would trip. The report stores `"<code>"` and `"<link>"` in its values.
20. **Computed, not written.** The ramp, the radius ladder and text opacity are read from `getComputedStyle` in
    G0-08 to G0-10 because W1, W2 and W4 set sizes through custom properties and script. Read the four
    `border-*-radius` longhands; a percentage is off the ladder. An `rx` on an SVG shape inside a scaled `viewBox`
    (the liner's squares, `rx="3"`, line 1128) is a drawing unit, not a CSS radius, and is not judged.
21. **One measurement, one assertion.** When a later spec's row measures what a gate id already measures, fold it
    (4.11). Two ids with two thresholds for one measurement is the fault this file exists to prevent. How to tell:
    `--list` shows two rows with the same roles, scene and method.
22. **A role may be a pseudo-element** (4.6). Do not `querySelector` a selector that ends in `::after`: split it,
    resolve the host, and read `getComputedStyle(host, "::after")`.
23. **Windows.** Build file addresses with `pathToFileURL`. Remove the lock and the `--rev` file in `finally` and on
    `SIGINT`. Do not leave a browser running: `browser.close()` in `finally`.
24. **Do not edit `gift/gift-h.html`.** If the gate needs something from the build, it goes in section 6 as a
    request to the workstream that owns it.

## 6. API

Added by W0 (all outside the build file):
- `gift/check-gift.mjs` and its flags `--file`, `--rev`, `--stage`, `--expect`, `--only`, `--frames`, `--label`,
  `--list`, `--json`; exit codes 0 to 4.
- `gift/gate/` and the files in 4.1.
- Environment `GIFT_QR_MODULE`; `GIFT_RUNS` reused from `shoot-gift.mjs`.
- `window.__gate`: reserved for the gate's injected library. The build must never define it.
- `gift/.gate-rev-<rev>.html`: a temporary file, ignored by git.
- Nothing is added to the build. An earlier draft offered a `data-g` attribute; it is withdrawn, and there is no
  `data-g` anywhere, in any workstream. The role map in `selectors.json` is the only link between the gate and
  the build.

Shared names the gate reads. Each belongs to the workstream named, which builds it under exactly this name; the
gate reads it and builds nothing. Where another spec's text differs from this table, PLAN.md section 8 decides;
where it is silent the owner's own spec wins and `selectors.json` or the fold table of 7.1 absorbs the
difference, so the gate never needs a second edit.

| Name | Owner | What the gate needs it to do |
|---|---|---|
| `window.__gift.open()` | W2 | Start the opening as the couple's act would, creating the whole moment in one call. Does nothing unless sealed |
| `?opened=1` | W2 | Paint `redeem` opened and still, no animation, no idle timer. `flipped` implies it |
| `?idle=off`, `?idle=<ms>` | W2 | Switch the idle timer off, or set it. Ignored by the baseline |
| `window.__gift.openState` | W2 | W2's state word. The getter returns `"sealed"`, `"opening"` or `"open"`; the gate folds it (4.9). The five finer values (`sealed`, `pressing`, `opening`, `out`, `settled`) live on `data-cp-open` on `.cp-page`, which the gate does not read |
| `window.__gift.idleOpenMs` | W2 | A getter: the idle time in ms, or `null` when the timer is off or the build never opens by itself. W2's draft does not have it yet; the gate needs it for OPEN-16 |
| Roles `open-btn`, `seal`, `seal-layer` | W2 | The real button, `#open-seal`, which carries `[data-open]`; the whole seal on the envelope still resolving as `seal`; and its layer `.o-sealb`, which must not be `aria-hidden` where it holds the button (4.6) |
| `window.__gift.names(label)` | W1 | Repaint the current scene for that label, as if the venue had typed it, and rerun the fit. Study only. Names never go in an address |
| `window.__gift.fit()` | W1 | Returns the fit the page chose, with `size`. PH-06.fit reads `size` against `fit.sizeFloor` |
| Roles `cp-first`, `cp-words`, `cp-stage`, `cp-acts`, `cp-after` | W1 | The couple page's blocks, under W1's `data-cp-*` hooks, used by every later workstream |
| `window.__gift.turn(to)`, `press()`, `start(face)` | W3 | Start the turn, the handover press and the hand-off with no timer and no input. Until they exist the gate uses trap 6's route |
| `window.__gift.sealSeat()`; roles `seal-seat`, `seal-kept` | W4, in its pass 0 (stage `W4-0`) | The one square the seal rests in on the card, and the kept seal. W2 lands the seal on it; OPEN-13 reads both. If the founder declines the seat at pack 1.2 there is one fallback (J6): the seal presses back onto the pocket and leaves with the envelope, there is no kept seal, and `sealSeat()` returns `null` |
| Every seal without an ampersand | W4, in its pass 0 | W4 pass 0 removes the ampersand from every seal, the stand-in's included. W2 removes none. W5b later removes the old stand-in element itself (J4). OBJ-02 reads it |
| Role `su-seal`, the hook `data-su-seal` | W3; W5b draws its square with the same hook | The square on the sign-up still, outside every `[data-su-in]` group (J5). END-07 reads it through `seal-any` |
| Roles `their-square`, `one-of-yours`, `bookplate`, `cost-slot`, `env-seams`, `seal-bed`, `throat`, and `mark` and `light` re-pointed | W4 | As in 4.6. By class or by the build's own hooks, never by `data-g` |
| `window.__gift.ready` | W4 | A promise that resolves when the type is in and the fit has run. M1 awaits it when it exists |
| Scene `register` | W5a | Listed in `__gift.scenes`, reachable by `?scene=`, with a `?state=` alias. It opens settled; its arrival plays only on `__gift.replay()` (J11) |
| Scenes `message`, `home` (and any other W5 adds) | W5b | Listed in `__gift.scenes`, reachable by `?scene=`, with `?state=` aliases. `home` opens settled (J11) |
| Roles `copy-message`, `fix-names`, `take-back`, `done`, `call-line`, `dup-note`, `date-note`; `kit-first` re-pointed | W5a | As in 4.6 |
| Role `print-seal` | W5b | As in 4.6 |
| `data-proposal="<id>"` and `gate/proposals.json` entries | W2, W4, W5 | One pair per sentence that is shown in the build and waits on the founder: the message to paste (decision 8), and any headline, hint or label a founder pack names. W4's candidates live only in its exploration file until pack 3 approves them, and then join the baseline without the attribute |
| `ALIAS` entries in the build | whoever adds a state | 4.11 step 5 |
| Named in the builder's report, applied by the reviewer (Fable 5.2, as W6): the audit `states`, and `STILLS` and `MOMENTS` in `shoot-gift.mjs` | whoever adds a state | 4.11 step 5. No builder edits `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` or `gift/audit-h/elevate.config.json` (J15) |
| Named in W1's report, applied by the reviewer: sizes 390x664, 360x640 and 375x553 in the couple's stills | W1 | So the frames a person reads match the sizes the gate measures |
| Named in W2's report, applied by the reviewer at plan step 10: the `redeem` moment starts with `__gift.open()`, and a still of the sealed state | W2 | `replay()` will mean the sealed arrival once W2 lands |
| `limits.json`: the motion values confirmed against W3 4.1 | W3, in its pass 0 | 4.8. No key is renamed or removed, and only the keys 4.8 names are added |

What the gate does not ask for, so no spec needs to add it for the gate: `data-g`, which exists nowhere. The
build may carry state attributes of its own (`data-cp-open` on `.cp-page`, `data-kind` on the date note,
`data-handed` on the register line). The gate decides nothing on them: VEN-03, VEN-05 and RM-02 measure what is
painted and said, and where a folded row of W2 or W5 reads such an attribute, that is a second clause which never
decides the result alone. `[data-open]` is the button `#open-seal` and nothing else.

`data-proposal` is read. Every sentence that waits on the founder carries `data-proposal="<id>"` and has a
`gate/proposals.json` entry with the same id and status `proposed`. COPY-10 fails if an element has no entry or
an entry has no element, and the run that proves the round done fails if either remains. An approved sentence
loses the attribute and moves to `copy-lock.json` in the same pass (J14). A sentence that is only spoken (a
live-region sentence or a label) cannot carry the attribute; its entry is marked `spoken` and is listed in the
pass report (J33).

Names the gate depends on that must never be renamed: `__gift.at`, `__gift.settle`, `__gift.replay`,
`__gift.turn`, `__gift.scenes`, `?scene=`, `?state=`, `?names=0`, `?motion=off`.

## 7. Acceptance

Sizes: D1 1440x900, D2 1280x800, T1 1024x768, T2 768x1024, P1 390x844, P2 390x664, P3 360x640, P4 375x553,
R 320x640. Phones: P1 to P4. Methods M1 to M17 are in 4.7. Every number named as a key (`fit.airAbove`) is in
`limits.json` (4.8); an assertion never carries a number of its own.

Columns. **Owner** is the stage at which a red result becomes due (4.4); `KEEP` is always due and must be green on
`89742348`. **On 89742348** is the content of `expect-baseline.json`: (c) the critic's `measures.json`, (r) a
reviewer's return, (d) derived from the source or the curve, to be recorded on the first run and confirmed by the
reviewer. A cell that says `absent` means the subject does not exist yet.

Three rules hold for every row:
- A row is one measurement and one judgement. Where a row has several clauses, each clause is its own result with
  the row's id and a suffix (`OPEN-06.flap`, `OPEN-06.lift`), so one clause cannot hide another.
- "Painted" always means M2. "Settled" always means M1 followed by `__gift.settle()`.
- A row that names a role which does not resolve reads `absent`, never `pass`.

### Run health and source

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| G0-01 | all, every state | M1 font checks; request log | Both faces loaded; no failed request | keep 10 | KEEP | pass |
| G0-02 | all, every state | Console and page-error listeners | None | keep 10 | KEEP | pass |
| G0-03 | all, every state | Request log and `performance.getEntriesByType("resource")` | Only `file:` addresses: the page and the two fonts | keep 10 | KEEP | pass |
| G0-04 | all, every state | `scrollWidth - innerWidth` | At most 1 | floor | KEEP | pass |
| G0-05 | all, every state | `visible(body).length`; `h1` count in `exposed` | Over 40 characters; exactly one `h1` | floor | KEEP | pass |
| G0-06 | D1, P1; the nine stepped moments: mint, opening, turn, start, print, gone, the email image, the press, the show view | For each, a real-time witness page (M7) with no input, run to 200 ms past the moment's total; M8 `t` of every `animate` call. `redeem` is loaded with `idle=off` | Every call of the moment is made within 20 ms of its first. No call is made later, except an entry in `limits.json` `lateStarts` | protects M6 | KEEP | pass (d). Known late calls, none inside a stepped moment as the gate drives it: Copy's revert (lines 1263 to 1267, listed in `lateStarts`), and `replay()` on `handover` and `flipped` (lines 2028, 2029), which the gate never calls (section 5). If a stepped moment fails, the call is named and the reviewer rules before any stepped number is trusted |
| G0-07 | all | Each role resolves where declared; every name in `__gift.scenes` is a state the gate knows | All resolve; none unknown | protects the gate | KEEP | pass |
| G0-08 | all, every state | M12 leaves that are painted: computed `font-size`, `font-weight`, `font-family` | Size is one of 11, 12, 13, 15, 16, 17, 20, 28, 38, 64, 96, 128, 288; weight 400 or 600; family Geist or Geist Mono | lock T1; rules-23 | KEEP | pass (d). The audit passes the four sizes it loads; the other five are to be recorded |
| G0-09 | all, every state | Every painted element: its four computed corner radii | Each is one of 0, 2, 4, 6, 8, 10, 12, 16, 24, 999 px. No percentage | lock T1 | KEEP | pass (d) |
| G0-10 | all, every settled state | M12: effective opacity of every painted text leaf (the product of `opacity` up the tree) | Exactly 1. Text is never dimmed by opacity | lock T1, R08 | KEEP | pass (d): every CSS `opacity` in the file is 0 or 1 |
| S-01 | file | Every `#hex`, `rgb()` and `rgba()` literal in the file, script included | In the 18, at any alpha. A system colour keyword is allowed only inside `@media (forced-colors: active)` | keep 10 | KEEP | pass |
| S-02 | file | The `style` block, inline styles, and every style string written in the script | No `filter`, `backdrop-filter`, `mix-blend-mode`, `color-mix(`, `position: fixed`, `@keyframes`, `infinite` | keep 10 | KEEP | pass |
| S-03 | file | `font-size`, `font-weight`, `border-radius`, transition and animation times as written, in the same three places | On the ramp; 400 or 600; on the radius ladder; on the time ladder | keep 10 | KEEP | pass |
| S-04 | file | Text search | No `<script src`, `<link`, `url(` other than the two fonts, `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `import(`, `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `iterations` | keep 10 | KEEP | pass |
| S-05 | file | Text search | No em dash or en dash character anywhere in the file | words | KEEP | pass |
| S-06 | file | The source with `/* */` and `<!-- -->` comments removed, matched without case | None of `words.json` `money` as a whole word or phrase. The bare word `free` is not matched here (it is an identifier in the script nine times); "for free" and "free of charge" are | decision 5 | KEEP | pass (verified by hand against `89742348`: the only hit before stripping is the comment on line 34) |

### Truth on a phone

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| PH-01 | phones, R, and from W1's pass the three logged sizes (4.5); `redeem` sealed and opened, both also with `names=0`, `flipped`. Not `home`: it has no start button, and W5's own fold row holds it there | M1; rect of `start` at `scrollY` 0, without scrolling to it; M4 at that scroll position | `top >= 0`, `bottom <= innerHeight - fit.actionBottomMargin`, hit-map 30 of 30 | 1, C-01, R03 | W1 | fail P2: 642 to 690 in 664 (c). fail P3: 696 to 744 in 640 (c). fail P4: 642 to 690 in 553 (c). pass P1. `flipped` the same (d) |
| PH-02 | phones; `redeem` sealed and opened, `flipped` | Union of M3 `parts(object)`; rects of `turn-btn` and `start`; `documentElement.scrollHeight`; rect of `cp-after` | At `scrollY` 0 the object, `turn-btn` and `start` are wholly inside the viewport at every phone size. At P1 the page does not scroll (`scrollHeight <= innerHeight + 1`). At P2 to P4 nothing but `cp-after` lies below the first screen | 1 | W1 | fail P2: `start` ends at 690 in 664, page 844 tall (c). fail P3: page 898 in 640 (c). fail P4: card bottom 616 in 553 (c). pass P1 |
| PH-03 | phones; `gone`, `gone` started | Rects of the `h1`, the first paragraph, the help link, the object, at `scrollY` 0 | `h1` and first paragraph wholly visible at every phone size; help link too at P1; `h1.top < object.top` under 768 wide | 5, C-02 | W1 | fail P2: `h1` 660 to 732 in 664, page 902 (c). fail P1: help link 852 to 870 in 844 (r); object first |
| PH-04 | phones; `redeem` opened, `flipped` | Card rect (M2) against the nearest painted text leaf above and below (M12) | At least `fit.airAbove` above and `fit.airBelow` below | 4, CR-05, C-12 | W1 | fail P1: 1 px above, 10 px below (r) |
| PH-05 | P1; `redeem`, `flipped`, `gone`, `start` | CSSOM: every style rule that matches `.cp-page`, `#app` or a descendant on these scenes; its `height`, `min-height`, `max-height`, `top`, `bottom`, `inset` | None is in `vh`. (`svh`, `dvh` pass. A `vh` fallback written before an `svh` line is dropped by the CSSOM and passes.) | 1, C-01 | W1 | fail: `#app` (line 87) and `.cp-page` (line 524) `min-height: 100vh` |
| PH-06 | phones, R; `redeem` opened, `flipped`. Clause `.fit` also `redeem` sealed, and from W1's pass the three logged sizes (4.5) | Painted width of `card` (M2). Clause `PH-06.fit`: `__gift.fit().size` | At least `fit.cardMinWidth` for the size. The recorded width is also held by the ratchet: no later pass may lower it at a listed size. `PH-06.fit`: `size` is at least `fit.sizeFloor` for the size | 1; whole-22 | KEEP; `PH-06.fit` is W1 through `ownerFor` | pass (d): 296 at P1 and P2; the rest to be recorded. It exists so that finding 1 cannot be passed by shrinking the object. `PH-06.fit` absent: no `__gift.fit` |
| HIT-01 | all; every state and flow state; every painted control | M4 | 30 of 30 on every control | 14, R01 | W1 | fail `mint` P1: "Give another" rect 16, 362, 358, 48; middle row 6 of 10 blocked by the liner, whose box is 16, 342, 216, 126 with pointer events on (c). The same at P3, and the bottom row of "Show the link and code" (r). pass elsewhere |
| HIT-02 | all; every control except a link inside a sentence | M5 | At least `hit.minTarget` by `hit.minTarget` | R06, keep 10 | W1; `copy-code` on `flipped` is W4-2 through `ownerFor` | fail `flipped` D1: Copy code 37 px tall (r). pass elsewhere (d) |

### The couple's opening

Run at P1, P2, P3, D1, D2 unless said. Timelines by M6 at `sampleMs` after `__gift.open()`; on the baseline, after
`__gift.replay()` (4.9). "Phase" is the gate's fold of `openState` (4.9).

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| OPEN-01 | P1, D1 | Load with motion on, `idle=off`, no input. M7 for `opening.sealedForMs`: flap angle (M9), `seal` painted, phase | Flap under 1 degree, seal painted, phase `waiting`, throughout. Once the sealed arrival has ended, `document.getAnimations()` has nothing running | 2, decision 1 | W2 | fail: the flap first moves at 770 ms by itself (c) |
| OPEN-02 | P1, D1 | `open-btn`: tag, accessible name, M4, M5, in the M14 walk. In a fresh page focus it and press Enter; in another, Space | A `button` with a name; 30 of 30; target met; Enter and Space each reach phase `done` | 2, CN-01 | W2 | absent |
| OPEN-03 | P1 touch, D1 mouse | A real tap, then in a fresh page a real click, at the centre of the painted `seal` while waiting. Read 150 ms later and after settle | At 150 ms: `data-face` is `front` and `env-body` is painted. After settle: `data-face` still `front` | 2, C-04 | W2 | fail: tapped 450 ms into the arrival, the card rests on `back` and the envelope is at opacity 0 (c) |
| OPEN-04 | P1, P2, P3, D1, D2 | For each t: M3 `parts(object)` against every painted text leaf and control outside the object | No part's rect comes within `opening.clearancePx` of a text or control rect at any t. (OPEN-15 stops this being passed by hiding the words) | 4, C-03, MO-06, CN-08 | W2 | fail P1: the open liner's top is at 134.4 inside the sub line (131 to 179) from the flap passing upright until 1560; at 1720 the card's top is 99.6, across the same line (c). First painted overlap about 840 ms (d). pass D1 (d) |
| OPEN-05 | P1, D1; also `gone` started, `start`, `mint`, the show view | At each t, and in each still: every painted `seal-any` | Exactly one where the scene has a seal; no `clip-path`; its rect within 10 per cent of square | 3, 8, CN-02, CR-13, decision 2 | W2; `gone` started is W4-1 through `ownerFor` | fail: from 760 the painted seals are the two halves, each with a polygon clip (lines 372, 373). fail `gone` started: one clipped half |
| OPEN-06 | P1, D1 | Flap angle per t (M9). `flap20to160Ms`: from over 20 degrees to over 160. `liftMs`: from the seal's transform first changing to the flap passing 5 degrees. `flap5to96Ms` is also reported, for `reproduce` only | `flap20to160Ms >= opening.flapMinMs`. `liftMs` between `opening.liftMinMs` and `opening.liftMaxMs`, with exactly one whole seal painted throughout the lift | 3, MO-01 | W2 | fail `.flap`: about 180 ms against 250 (d); `flap5to96Ms` 84 in real time, 770 to 854 (c), about 70 stepped (d). fail `.lift`: the seal is two clipped halves, so it is never whole (lines 372, 373); the move is 360 ms of 5 degrees and 6 per cent (r) |
| OPEN-07 | P1 | Three fresh pages. 300 ms into the opening send: a wheel; a key that is not on a control; a pointer press on bare ground. Read 100 ms later. Fourth page: press `start` at 300 ms; the address log (M8) | First three: phase still `under-way`, `env-body` painted, face `front`. Fourth: the address shows `scene=start` within `budget.navigateMs`. The tail itself is held by one assertion, W3-38 (gate id OPEN-19, 7.1), which this row cites and does not measure again (4.9; J1): no rate change is logged; every animation the tail creates has ended within `opening.tailMaxMs` of the press, while the hand-off's own sheet and seal run their `budget.startMaxMs` from the same press (J23); exactly one seal is painted in every sample (with the seat declined, J6: never more than one); everything has ended within `budget.startMaxMs` | 2, MO-07, review section 5 item 2 | W2 | fail: any of the three lands the moment in one frame; the envelope is gone within 60 ms (c, r) |
| OPEN-08 | P1, D1 | At each t in the exit: painted area of `liner` and `flap` against painted area of `env-body` | Never a painted liner or flap while the body's painted area is zero; nothing of the envelope painted after settle unless the still keeps it whole | 4, MO-11, CN-11 | W2 | fail P1: a liner triangle is left at 1640 to 1760 with the body clipped away (c, r) |
| OPEN-09 | P1, P2, D1, D2, and 1280x720 | At each t: every painted part of the object | `top >= 0`, `left >= 0`, `right <= innerWidth`. Leaving by the foot is allowed | C-03 | W2 | fail 1280x720: the liner's apex is cut by the top of the window (r, d). pass P1, D1 (d) |
| OPEN-10 | P1, D1 | M8 after `open()`: `max(delay + d)`. The sealed arrival the same way from load | Opening at most `opening.totalMaxMs`; sealed arrival at most `opening.sealedArrivalMaxMs` | decision 3 | W2 | absent. The legacy arrival is 2400 from load |
| OPEN-11 | P1, D1 | Rects of `card`, `start`, `turn-btn`, `hint`, every `words` leaf: `?opened=1` against `open()` then settle | Equal within 0.5 px; `?opened=1` logs no animation; phase `done` in both | protects the settled runs | W2 | absent |
| OPEN-12 | P1, D1 | M6 at `sampleMs`: top-left of each painted envelope part and of the card (L1), the seal (L2), the flap's angle (L3) | Each under its limit in 4.8, taken from the part's own box at that size | 15, MO-02 | W2 | fail P1: the fall is about 8,400 px/s at 10 ms (d: 638 px in 360 ms on `--travel`); the reviewer read 4,880 over 60 ms (r). fail: the flap peaks near 1,380 deg/s against `hinge.maxDegPerS` (d) |
| OPEN-13 | P1, D1 | Rect of `seal-kept` after `open()` and settle; rect of `seal-seat`; `__gift.sealSeat()`; the same on `?opened=1`; count of painted `seal-any`. (After the opening settles, `seal` is the hidden seal in `seal-layer`, gone with the envelope; the seal on the seat is `seal-kept`) | The seal rests on `seal-seat` within 0.5 px in both; `sealSeat()` returns that rect; exactly one seal is painted, and it is `seal-kept`. If the founder declines the seat at pack 1.2, the row holds the one fallback instead (J6): `sealSeat()` returns `null`, and after settle and on `?opened=1` no seal is painted on the page. The reviewer writes that form of the row when it accepts W4's pass 0, and retires any clause left with nothing to measure by 4.11 (J26, J38); W4's builder changes only its own rows. In that form the clause `OPEN-13.seat` has nothing left to measure and the reviewer retires it by 4.11 (J26) | 8, idea B, decision 2 | W2: due once W2 lands the seal on the seat that W4's pass 0 defined. The clause `OPEN-13.seat` (`seal-seat` resolves and `sealSeat()` returns its rect) is W4-0 through `ownerFor` | absent |
| OPEN-14 | phones; `redeem` sealed, and with `names=0` | At `scrollY` 0, at the first painted frame and again at rest: M12 leaves inside the first screen; `start` by M4 without scrolling | The venue's name and the couple's names are painted (with `names=0`: the no-names line), each at a computed size of at least `opening.readMinPx`. `start` is painted, wholly in the first screen and 30 of 30, from the first frame | 2, 4; whole-22 | W2 | fail: while the envelope is shut the couple's names are painted nowhere, and at the first frame every `words` leaf is at opacity 0 (d, line 1790). fail P2 to P4: `start` is below the first screen (c, as PH-01) |
| OPEN-15 | P1, P2, D1 | M6 from the press: effective opacity of `head`. The same with reduced motion | `head` is at opacity 1 no later than `opening.wordsByMs` from the press, and no later than `opening.wordsByReducedMs` under reduced motion, and stays there | 4; whole-22 | W2 | pass (d): on the legacy arrival the words land by about 440 ms from load. It exists so that OPEN-04 cannot be passed by holding the words back |
| OPEN-16 | P1 | `__gift.idleOpenMs` with the timer left on and with `idle=off`. Load with `idle=600`, no input: M8 and phase at 1,000 ms and after settle. Fresh page with `idle=600`: move the pointer at 400 ms, read at 800 | Whether the envelope ever opens by itself is W2's question and the founder's to see; the gate takes no side. With `idle=off`: `null`. With the timer left on, one of two: `null`, and then `idle=600` leaves the phase `waiting` at 1,000 ms; or a number of at least `opening.idleMinMs`, and then with `idle=600` the opening starts by itself, every animation of it created within 20 ms, it reaches phase `done`, and a pointer move restarts the wait (at 800 ms the phase is still `waiting`) | 2, idea A, decision 1 | W2 | absent |

### Reduced motion

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| RM-01 | P1, D1; context option, and `?motion=off` | Play every moment (mint, press, show, close, opening, turn, start, print, gone, copy, email); M8 | `html` has no `anim`; every logged animation has `props` `["opacity"]`, `d <= 220`, the settle curve; no CSS transition runs | keep 10 | KEEP | pass |
| RM-02 | P1, D1 | Load `redeem` reduced, `idle=off`. At 40 ms and 1000 ms, then after `open()` at each 20 ms until settle: which of `env-any`, `flap-any`, `front-any` are painted, the painted flap's angle, the painted seal, every painted rect; M8. The stills are told apart by what is painted, never by an attribute | Before the press, at both times: one envelope painted, flap under 1 degree, one whole seal. After `open()`, in order: that sealed still; an opened still (flap at 170 degrees or more, the card's front painted above the body); the card alone at the rects of `?opened=1`, no envelope painted. Each still holds with no rect changing inside it. They are joined only by opacity fades of at most 220 | 12, MO-09, C-11 | W2 | fail: the envelope is at opacity 0 at 40 ms; the only animations are 220 on `obj-light`, `obj-glow` and `cp-hint` (c) |
| RM-03 | D1 | Mid-mint, `emulateMedia({ reducedMotion: "reduce" })` | Nothing running within `budget.interruptMs`; `anim` gone; the next turn logs opacity only | keep 10 | KEEP | pass (r) |

### Motion

Gate ids here are `MOT-nn`. `MO-nn` in the Closes column is a finding of the motion reviewer.

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| MOT-01 | `mint` D1, D2, T1, T2, P1; `print` D1, P1; `start` D1, P1 | M6 at `sampleMs`: top-left of each large part (`env-body`, `card`, `sheet-box`, `paper`); the part's own length along the travel. `peak10` is judged; `peak20` is also reported, for `reproduce`. M7 once at D1 as witness | `peak10` at most the L1 limit for that part (4.8). Witness within 25 per cent of stepped | 15, MO-02 | W3 | fail D1 rise: `peak20` 4,595 px/s, 434.9 to 343.0 between 260 and 280 ms (c); `peak10` about 4,730 against 3,200 (d). fail P1: `peak20` 3,875 (r); `peak10` about 4,005 against 1,830 (d). Print and start to be recorded (d) |
| MOT-02 | D1 (every size once MOT-03 passes) | M6 at `sampleMs`: centre and width of `fly`. `t10`, `t90`: when it has covered 10 and 90 per cent of its path. `restMs`: from `fly` first painted to its centre leaving the seat by `flight.movedPx` | Peak at most `speed.small.capPxPerS` and at most `speed.small.perFrameOfWidth` of its own width per 16.7 ms. `t90 - t10` at least `flight.min10to90Ms` (`min10to90MsBelow768` under 768 wide). `restMs` at most `flight.movedByMs`. First sample within 2 px of `seat-new`'s centre; last within `flight.handoverPx` of `seal`'s | 16, MO-03 | W3 | fail: 2,767 px/s at 701 ms in real time (c), 2,797 stepped (r); about 47 px a frame on a square 47 to 54 wide (r); `t90 - t10` to be recorded, expected under 400 (d); hand-over 2.8 px off (r) |
| MOT-03 | D1, D2, T1, T2, P1, P2 | During the mint: does `fly` exist and paint | It does at every size | 26, MO-05 | W1 | fail T1, T2, P1, P2: no flight; `flight()` returns when the seat is off screen (line 1506). pass D1, D2 |
| MOT-04 | D1, P1 | M8 begin times after contact (as KEEP-01), with the nearest squares added | Begin times are non-decreasing in this order: the envelope gives, the nearest squares, the ring, the numeral, the register line. The last begins within `wave.lastWithinMs` of contact | idea E | W3 | absent: no square but the ringed one moves |
| MOT-05 | D1, T2, P1 | M8: `max(delay + d)` over the mint | At most `budget.venueMaxMs`; under 768 wide at most `budget.mintBelow768Ms` | R04, decision 3 | W3 | fail P1: 940, the envelope's give-back at 580 plus 360 (r). pass D1: 1400 |
| MOT-06 | D1, P1; every moment, plus hover and focus on each control | The `transitionrun` log; computed `transition-property` of every element | Only `opacity` and `transform` are ever transitioned. There is no list of exceptions | R07, MO-14 | W1 | fail: CSS transitions on `background-color` and `box-shadow` (lines 124, 141) and `text-decoration-color` (125) |
| MOT-07 | P1, D1 | After `turn()`, M6 at `sampleMs`: `turner` angle (M9); velocity between samples | Peak at most `turn.maxDegPerS`. Largest change between neighbouring velocities at most `turn.maxStepDegPerS` | 28, MO-04 | W3 | fail: 780 at 380 ms, 410 at 390, 250 at 400; 210 at 480, 580 at 490, 670 at 500 (c). Peak 780; largest step 370 |
| MOT-08 | P1, D1 | The same series from a pointer press and from Enter on `turn-btn`; M7 at 80 and 100 ms: `turner` angle and the scale of `lift` | At least `turn.minDegAt100` degrees at 100 ms, both ways. The press answer (a scale of `turn.pressScale` or less within `turn.pressWithinMs`) is given both ways | 28, MO-04 | W3 | fail: 2.2 degrees at 100 ms, 5.4 at 150 (c); the press answer is pointer only (lines 2084 to 2095) |
| MOT-09 | P1 | M7: `turn()`, then `turn()` again at 300 ms; velocity per frame for 200 ms; M8 rate log | Peak at most `turn.reverseMaxDegPerS`; largest change between neighbouring frames at most `turn.reverseMaxStepDegPerS`. Clause `.rate`: on the baseline the only rate change is the turn's reversal, the `rate` entry `turn-reverse` (4.8); on the build from W3's pass B no rate change is logged and the reversal is a new animation whose id is `path:turn-back`, of 360, 560 or 900 by the distance left | MO-10 | W3 | fail: about +560 then -560 across one sample (r) |
| MOT-10 | P1, D1 | After a click on `start` inside `evaluate`: M6 at `sampleMs` on `paper`'s matrix; M10 a 12 by 20 grid of pixels at each 40 ms | `paper`'s x and y scale within `sheet.aspectTolerance` of each other at every t; growth at most `sheet.maxGrowthPerFrame` per 16.7 ms. No sampled frame where every grid pixel is one colour | 7, MO-08 | W3 | fail: the sheet scales by 1.32 across and 2.02 down at P1, 4.09 and 1.81 at D1 (d, line 1923). Blank white at 570 ms in real time (c), 640 to 680 stepped (r) |
| MOT-11 | P1 | 200 ms after pressing `start` (M7): `leaving`'s `inert` and `aria-hidden`; duplicate ids; `h1` count in `exposed`; `activeElement` | `leaving` is inert and hidden; no duplicate id; one `h1`; focus is not inside `leaving` | 7, R09 | W1 | fail: not inert; `id="head"` twice; two `h1`; Tab lands on the fading "Start your plan" (r) |
| MOT-12 | P1, D1 | M8 after `start`: `max(delay + d)`; the address log | At most `budget.startMaxMs`; `scene=start` in the address within `budget.navigateMs` | keep 7 | KEEP | pass |
| MOT-13 | D1, P1 | M7 after a click on `show`: opacity of the view's contents at 80 ms | At least 0.3 | MO-13 | W3 | fail: under 0.05; a 400 travel fade from 0 (d, line 1616) |
| MOT-14 | D1, P1 | Press `press` with real input; read at once | `kit-first` is 30 of 30 on M4 and holds focus in the same frame. `kit-first` is `[data-copy="code"]` at W0; W5a re-points it to `[data-copy="message"]`. The row is not reworded | keep 7 | KEEP | pass |
| MOT-15 | D1, P1; every moment | The source's `LADDER` (line 865); M8: `d`, `delay`, `easing`, `iterations`, `kf`, `kfEasings`, the rate log | `LADDER` equals 0, 80, 140, 220, 360, 400, 500, 560, 900, 1200, 1400. Every `d` is on it. A `delay` is a start time, not a duration, and is not held to the ladder (brief section 9: delays are not durations). 1200 and 1400 appear only as a `d` with `delay` 0 that spans a whole moment. No keyframe carries an easing of its own. `iterations` 1. Clause `.kf`: an animation with more than two keyframes is allowed in three forms only. (a) Its `id` is `path:<name>` with the name in `limits.paths.allowed`; this is the only form in which more than three keyframes are allowed on new work, from W3's pass 0. (b) It has exactly three keyframes and its first and last are equal; this binds every workstream (J21). (c) The legacy form: it has no `path:` id and sits on a role in `limits.sampled`. On the baseline every such animation is in form (c), and that is the baseline's rule: more than two keyframes only on a role in `sampled`. Every easing is one of the two curves, or `linear` on an animation in form (a) or (c). Clause `.legacy`: no animation is in form (c); it is due at stage W3, and at W5b for the email's two animations, so the row is not red between W3's pass 0 and the passes that route each animation through `sampled()` (J21). Clause `.rate`: every rate change is an entry in `rate`. The entry `turn-reverse` stays in the file (4.8; J22); from W3's pass B, MOT-09's `.rate` allows no rate change on the build | keep 10, decision 3 | KEEP; `.legacy` is W3 through `ownerFor`, and W5b for `email-seal` and `email-env` | pass. `.legacy` fail (d): the turn's five elements, the flight's path, and the email image's seal and envelope |
| MOT-16 | D1, P1 | One result per line of the brief's section 9 table: `max(delay + d)` of that moment's log (M8), against its key in `budget` | First paint `initialMs`. The press `pressMaxMs`, each `kit` group's own `d` at most `kitLandMs`. Copy `copyCheckMs`, reverting at `copyRevertAtMs` over `copyRevertFadeMs`. Show `showOpenMs` to open, `showCloseMs` to close. Print `printMs`. The forward turn between `turnMinMs` and `turnMaxMs`, on `--travel`; the reversal is not this line: it is MOT-09's and W3's rows, at 360, 560 or 900 by the distance left. Start `startMaxMs`. Gone `goneMs`. The email image `emailMs`, once. A moment the brief's table does not list has no line: the register's arrival (440, pack 2.2) and `home`'s (1060, pack 4.4) get a line and a key only when the founder has said yes and the brief row is written (J11) | decision 3; brief section 9 | KEEP; the press line is W5a | fail `.press`: 900 against 360 (d): the cover's turn is 900 (line 1832) and the last `kit` group lands at 560. W5a builds the press inside the brief's 360 under the one key `budget.pressMaxMs` (J10). See section 10, item 10. Every other line pass (d): show 400 and 220, print 900, email 1200, start 900, gone 520, copy 220, 1400, 140 |
| MOT-17 | D1, P1; every moment outside the mint | M8 `props` | Only `opacity` and `transform` | R07, MO-14 | W1 | fail: `strokeDashoffset` in Copy (line 1252); `visibility` in start (1933) |
| MOT-18 | D1, P1; the mint | M8 `props` | Only `opacity` and `transform` | R07, MO-14 | W3 | fail: `boxShadow` in the seal's press (lines 1471, 1472) |
| MOT-19 | `mint` D1, P1; `turn`; `start`; `print` | M6 at `sampleMs` on each story role (4.8): `t90 - t10` of its change; the largest change between neighbouring speeds as a share of the peak; sign changes | `t90 - t10` at least `story.min10to90Ms`. Step share at most `story.maxStepShareOfPeak`. No sign change above `story.signFlipFloorShare` of the peak | 15, MO-02 | W3 | fail P1 rise: 123 ms against 160, and a step of 27 per cent (d: 360 ms on `--travel`). D1 rise: 191 ms, step to be recorded (d) |
| MOT-20 | `mint` D1, P1 | M6 at `sampleMs`: the mint's `flap` angle (M9) | Peak at most `hinge.maxDegPerS` | 15, MO-01 | W3 | pass D1: about 1,016 deg/s (d). fail P1: about 1,581 (d) |

### The object

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| OBJ-01 | D1, T2, P1; `flipped`, `flipped` `names=0`, `handover` | M12 leaves on `back`: computed sizes | The largest text is `cover-names` (with `names=0`, whatever W4 sets as the title). It is larger than `cover-wm` and than `cover-code` | 27, CR-02, 6 | W4-2 | fail D1: wordmark 38, code 28, names 17 (c). P1: names 15, code 20 (r) |
| OBJ-02 | all states, D1, P1 | Every text node and `::before` or `::after` `content` holding "&" inside `object`, any `seal-any`, the stand-in | Only inside `gram`, or inside a names string | 8, CN-02, CR-01, decision 2 | W4-0 for every seal and the stand-in: W4's pass 0 removes the ampersand from all of them, and W2 removes none (J4). The cover's mark (`.cv-imp::after`) is W4-1 through `ownerFor` | fail: `.seal .amp`, `.cv-imp::after`, `.su-seal .amp` |
| OBJ-03 | close context, D1; `flipped` | M10 `pair` on `mark`'s rect with the mark made transparent; median of the pixels that differ against the same pixels without it, and the mark against its neighbours | At least `contrast.mark` | 8, CR-01 | W4-2 | fail: glyph against tile 1.01, tile against ground 1.23 (c); 1.10 and 1.16 (r). `reproduce`: under 1.3. W4 keeps this row and does not retire it: it keeps its id, method and limit, and `mark` is re-pointed to the cover's white square (4.6) |
| OBJ-04 | D1, D2; settled `redeem` opened, `flipped`, `give`, `handover` | The showing face: its rect; its matrix; `perspective` and `transform-style` up to `object` | x, y, width and height each within 0.02 of a whole number; the face and its ancestors carry no 3D matrix at rest | 31, CR-03 | W4-1 | fail `flipped` D1: 851.67, 185.53, 352.66 by 496.93, under `matrix3d(-1, ..., -3, 1)` (c) |
| OBJ-05 | P1, P2, D1 `flipped`; P1, D1 `handover` | M11, then on `back`: `scrollHeight` and `clientHeight`; every text leaf's rect; the card's height over width | `scrollHeight <= clientHeight`; no two leaves overlap; every leaf inside the face. The card's height over width is `fit.aspect` within `fit.aspectTolerance` (1.41 within 0.02) at every size and under text spacing (W4 4.6; J19). There is no looser allowance below 768 | 32, R02 | W4-1 | fail P1 `flipped`: 418 in 418 before, 459 in 418 after (c). `handover` P1: 339 in 282; D1: 525 in 496 (r) |
| OBJ-06 | D1 `mint`, P1 show view | M10 at scale 1: the pixel one in from each of the sealed envelope's four corners. `env-seams`, which may be a pseudo-element role (4.6): painted | All four corners agree (all paper, or all ground); seams painted while sealed | 29, CR-04 | W4-1 | fail: top corners paper, bottom corners ground (r, d); `.ob-seams` is `display: none` when sealed (line 326) |
| OBJ-07 | D1, T2, P1; every sealed envelope | `seal` rect against `env-body` and the flap's depth | 64, 56 or 40 px square by size; its centre within 1 px of the flap's apex | 30, keep | KEEP | pass: 64 by 64, centred 868, 346 (r) |
| OBJ-08 | close context, D1; `redeem` opened | M10 ink bounds at scale 3: the first initial's left ink edge against the left ink edge of the lines below; the gaps either side of the ampersand | Hang within 1.5 px; the two gaps within 1.5 px of each other | CR-07 | W4-1 | fail: the O hangs 4.3 px in; gaps 5.0 and 9.67 (r) |
| OBJ-09 | D1, P1; `flipped`, `redeem` opened, `mint`, `handover` | For each text leaf on a face or the envelope: its colour over the worst backdrop pixel from M10 `pair` with text transparent | `contrast.text`; `contrast.largeText` for 24 px and up, or 18.66 px and up at 600 | R05 | W4-2 | fail: the cover's 11 px label, 4.41 on #5d55e7 (r). `reproduce`: 4.2 to 4.5 |
| OBJ-10 | all nine; `flipped` | Centre of the hint's marker against the centre of its first text line | Within 1 px | CR-09 | W4-1 | fail T2: 8.5 px (r) |
| OBJ-11 | D1, D2; `mint`, `give` | Left of the caption against left of the painted object | Within 0.5 px | CR-10 | W4-1 | fail `mint` D1: 692 against 676 (r) |
| OBJ-12 | P1, D1; `redeem` before any turn | M13 for the code and each of its two unique parts | None anywhere. After the first turn: once, as text on `back`, in no attribute | R16 | W4-2 | fail: present in the inert back face from load (r) |
| OBJ-13 | D1, T2, P1; `give` typed; then `redeem` opened and `flipped` through `__gift.names` | For "Clodagh & Marcus", "Áine & Stephen", "Siobhán-Áine & Maximilian", "Aoife", and nothing: overflow, ellipsis, a size off the ramp, on both faces and the envelope | None | keep, T9 | KEEP on the venue side; the couple's side is W1, which adds `names()` | pass on the venue side. absent on the couple's side until `names()` exists |
| OBJ-14 | all states with an object | Height over width of the card and of the envelope | `fit.aspect`, give or take `fit.aspectTolerance`; never between 1.50 and 1.70 | keep, T3 | KEEP | pass |
| OBJ-15 | P1, D1; `redeem` opened | `visible(hint)`; the accessible name and description of `turn-btn` as `exposed` returns them | None holds the word "code" | 6, C-05, CN-04 | W4-2 (W4 owns every string of the turn control; W1 owns its structure) | fail: "Your code is on the back. ..." |
| OBJ-16 | P1, D1; `redeem` opened, `flipped` | `one-of-yours`: painted, text | Exists on one of the two; names the venue; holds no digit | 9, CN-03 | W4-2 | absent |

### The venue's flow

Flows start at `?scene=give` and use real input.

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| VEN-01 | D1, P1 | Give "Orla & Conor". On `mint` and again after the press: `fix-names`, `take-back`. Press `fix-names`, change a letter, give again: read the year. Fresh flow: `take-back`, and a confirm if one is asked: read the year | Both are buttons, 30 of 30, in the Tab walk. After a fix the year reads as after one give. After taking back: 57 left, 7 given and not started | 17, V1 | W5a | absent: the controls are "Show the link and code" and "Give another" (c) |
| VEN-02 | D1, P1 | Type "Clodagh & Marcus", then "clodagh and marcus", then "Niamh & Ruairí", then "Orla & Conor" | For the first three `#names` is described by a painted `dup-note` that holds the names as they are in the register; for the fourth there is none. The form can still be sent | 18, V3 | W5a | fail: no such text (c) |
| VEN-03 | D1 | Type each into `#wedding`: "10/6/28", "10-06-2028", "June 10 2028", "10th of June 2028", "10 6 2028", "6/10/28"; then "next summer"; then "10 June 2019" | The first five show "10 June 2028" in `date-note` and on the card; the sixth "6 October 2028" (day first, always). "next summer": `aria-invalid="true"`, `#wedding` is described by a painted note whose colour differs from a plain hint's, and the first Enter stays on `give` with focus in `#wedding`. "10 June 2019": the same, and its sentence is different from the "next summer" sentence and from the plain hint | 19, V2 | W5a | fail: "Write it like 10 June 2028." for the first three, in the plain hint colour, `aria-invalid` unset; Enter seals with no date; 2019 accepted with no remark (c) |
| VEN-04 | D1, P1 | Type "Aoife"; then "Siobhán-Áine & Maximilian". Read `gram` with spaces removed | Never one letter and "&". Never "S&M" | 20, V10, CR-15 | W4-1 | fail: "A&" (c, r); "S&M" (r) |
| VEN-05 | D1, P1 | After the press: `done`, and a way to give another. Press `done` | Both exist as controls. After `done`: the scene is `register` or `give`, focus is on the heading, and the couple's line in the register reads "handed over" | 21, V4 | W5a | absent: Copy code, Copy link, Show to the couple, Print the card only (c) |
| VEN-06 | D1, T2, P1 | After the press: `env-body` and `seal` on the page's object | Both painted, the flap under 1 degree. The code is in the kit as text, and CUST-01 still holds before the press | 22, CN-05 | W5a | fail: no envelope; the bare cover shows (c) |
| VEN-07 | D1, P1 | Give, settle, "Give another": read the kicker, the sentence by the button, the numeral, the given count, which seat is `seat-next`. Give again: read the numeral and the caption | Second give: plan 25 of 80, 55 will be left, 56 left, 24 given, the ring on square 25. After it: 55 left, square 25 named, the ring on 26 | 23, V5 | W5a | fail: "Plan 24 of 80", "56 will be left", "57 plans left", 23 given (c) |
| VEN-08 | D1, P1; `give`, `mint`, each give of VEN-07 | Count seats by class against the legend, the numeral, the given line and `reg-count`, before and after | Seats total 80; started plus not started equals given; given plus left equals 80; every figure agrees with the seats; `reg-count` rises by one with a give | 23, V16, keep 6 | W5a | fail: `reg-count` reads 24 before and after (r). The rest pass |
| VEN-09 | D1, P1 | `visible(show-view)`; `call-line` on handover | The show view holds "app.signalstudio.ie" as text; `call-line` is painted and holds it too | 24, V7 | W5a | fail: no address in the show view (c); no line to read out |
| VEN-10 | D1; print media | `visible` of the print scene and the sheet; `.crop`; `print-seal` | No "cut", "scissors" or "corner marks"; no crop marks; `print-seal` painted on the sheet, square, drawn in outline | 25, V8, CN-09 | W5b | fail: "Cut on the four corner marks."; crop marks present; no seal (c) |
| VEN-11 | `mint`: D1, D2, T1, T2, P1, P2. `give`: D1, D2, T2; at T1 and the phones it is measured and logged, not judged | Rects at `scrollY` 0 of `seat-new` (on `give`: `seat-next`), `seat-next`, `numeral` | Each wholly inside the viewport | 26, V9 | W1 | fail T1 `mint`: the critic's figure is 902 in 768 for the first square of the shelf, read through `[data-seat]` (c); the new square sits lower, about 950 (r, d); numeral cut. fail P1: below 844 (c: 837 to 865 for the square read; r: 905 for the new one). T2 to be recorded: 958 for the first square (c), in view; the new one about 1014 to 1038 in 1024 (r, d). pass D1, D2 |
| VEN-12 | D1 | Press, "Print the card", "Back to the plan" | The code is painted without a second press; M8 logs no second record line | V11 | W5a | fail: the page returns unpressed (r; line 2076 paints `handHTML(false)`) |
| VEN-13 | D1, P1; `give`, `mint` | The kinds of seat painted (started, given, failed, next, left) against the legend's entries and its hidden text; any caption that says "ringed" | Every kind painted has a named entry. If a caption says "the ringed square", one square is ringed | V13 | W5a | fail: the red-ringed and indigo-ringed kinds have no entry; two are ringed (r) |
| VEN-14 | D1 | `give` with "Orla & Conor", then with "Siobhán-Áine & Maximilian": top of the submit button. After the press with "Clodagh & Marcus": `getClientRects()` of the names inside the `h1` | The button moves at most 1 px. The names sit on one line | V14 | W5a | fail: the button moves 60 px, 623 to 683, with the reviewer's long label (r; the gate's own figure to be recorded); "Hand it to Clodagh / & Marcus." (r) |
| VEN-15 | D1; `mint`, handover after the press, `print` | `visible` text | No sentence holds "Showing them". "history" at most twice across the three | V12 | W5a | fail: "Showing them is noted in the plan's history."; more than two mentions (r) |
| VEN-16 | D1, P1; `mint`, handover; later W5's next-visit state | `visible(row-new)`; any line that reads "Started" | The new line reads "Not started". A "Started" line carries a day and never a clock time (`/\b\d{1,2}:\d{2}\b/`) | decision 6, keep | KEEP; the next-visit state is W5a | pass. The next-visit state is absent |

### The ends of the journey and the email

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| END-01 | P1 | The text of `email-button` against the text of `start` | Not the same words | 7, C-07, CN-10 | W5b | fail: both "Start your plan" (c) |
| END-02 | D1, P1 | `copy-message` on handover after the press; M8 copy log; the `message` scene; `gate/proposals.json` | Two clauses, split by W5's Part column (J28). `END-02.a`, on handover: the control exists. The payload is one sentence, a space, and the link, and nothing else. The sentence names the venue, passes COPY-01 to COPY-05, and holds no digit. `END-02.b`, the `message` scene: the scene shows the same words. In both, until the founder approves the sentence it has an entry in `proposals.json` with status `proposed` | 10, V6, CN-06, decision 8 | `END-02.a` is W5a (W5-01); `END-02.b` is W5b (W5-18), through `ownerFor` | absent |
| END-03 | P1; `message` | `exposed` of the link preview frame | No name of the couple, no code outside the link itself, no venue number | 10, idea F | W5b | absent |
| END-04 | P1, D1; `register` and `home` | G0; the object; a painted label that says it is a stand-in; M13 | Two clauses, split by W5's Part column (J28). `END-04.a`, `register`: one `main`, one `h1`; marked a stand-in by one painted label; no code. `END-04.b`, `home`: one `main`, one `h1`; the card at rest; marked a stand-in; no code; no venue number | 7, CN-07, idea B | `END-04.a` is W5a (W5-17); `END-04.b` is W5b (W5-21), through `ownerFor` | absent |
| END-05 | P1 | The `h1` of `redeem` opened against the email's subject and its `h1`, without case or the full stop | Different from both | C-10, CN-10 | W5b. It lands last and owns the email, so the row is met on the email's side whichever heading stands on the page (J13) | fail: the same sentence (r) |
| END-06 | P1; `redeem` opened | Count of the venue's name in `visible` text inside the first screen | One or two | C-10, T2 | W2. The kicker and the heading are W2's, and W2 brings the count to two or fewer whichever heading stands. If the founder declines the new heading at pack 1.4, the page half of minor C-10 is recorded as not built, with the founder's reason, and this row still holds (J13) | fail: three (r) |
| END-07 | P1, D1 | One square, all the way. For each boundary, `message` to `redeem`, `redeem` to `start`, `start` to `home`: painted `seal-any` in the last settled frame before and the first painted frame after. For the two in-page changes also M6 at `sampleMs` across the change, with M7 once as witness: the painted seal's box | Exactly one seal painted before and after each boundary. In every sample of an in-page change exactly one seal is painted and it is whole, and the square obeys L2: at most `speed.small.capPxPerS` and at most `speed.small.perFrameOfWidth` of its own width in 16.7 ms. On `redeem` to `start` W3-39 holds. If the founder declines the seat at pack 1.2 (J6, J26), the opened `redeem` page paints no seal. The `redeem` to `start` boundary from the opened front then holds W3-39's declined form: never more than one seal painted, and `su-seal` at opacity 1 by 900 (nothing flies; the still's square fades in over 140 from 760, W3 4.8). From the sealed envelope it is unchanged. The reviewer writes that form of the row when it accepts W4's pass 0, and retires any clause left with nothing to measure by 4.11 (J26, J38). W4's builder changes only its own rows | idea B; whole-19 | W5b; `redeem` to `start` is W3 through `ownerFor` | absent for `message` and `home`. fail `redeem` to `start` (d): the card's printing fades within 80 ms and a different 40 px seal is simply present on the still; to be recorded |
| EM-01 | P1, 600x1100 | `email-image`: is it, or is it inside, a link whose `href` is the link | Yes | 11, C-06 | W5b | fail (c) |
| EM-02 | P1 | Each text leaf inside `email-image`: computed size times the image's scale | At least `email.minTextPx` | 11, R17, CR-11 | W5b | fail: 7.2 (r) |
| EM-03 | P1 | Painted width of `email-seal` | At least `email.sealMinPx` | 11, C-06 | W5b | fail: 36.4 (c) |
| EM-04 | P1 | M7 over the image's moment: the travel of `email-seal` on screen; M8 for the image | At least `email.sealMinTravelPx`, or the image logs no animation at all (a still) | 11, MO-12 | W5b | fail: 6.2 px, 323.8 to 330 (c) |
| EM-05 | `email` text | Index of the link against index of "sees your names" in `email-text` | The link comes first; the first 120 characters still hold no code and no link | C-13 | W5b | fail: the privacy paragraph is first (r) |
| EM-06 | 600x1100 | M14 on `email-button` | The ring shows | R14 | W5b | fail: a white ring on white (r) |
| EM-07 | 600x1100, P1 | Brief T7: computed `display` and `position` outside the image; tables' roles; one heading; the button's bare `href`; body sizes; byte length; subject length; the image's moment by M8 | No flex, grid or positioning; `role="presentation"`; one; exact; 16 and up; under 60 KB; under 60 characters; at most `budget.emailMs`, once | keep | KEEP | pass (r, d) |

### Accessibility

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| A11Y-01 | D1, P1 | M14 per scene, then the scene's job by keys only: `give` type and Enter; `mint` Enter on the press; handover each copy, Show, Escape, Print; `redeem` open, Space on the turn, Enter on start; `gone` the help link | Every painted control is a stop; no stop is unpainted; each job completes; focus is never lost to `body` | keep 10, T8 | KEEP | pass, except the stop to `print` (A11Y-05) |
| A11Y-02 | D1, P1 | M14 ring test on every stop | The ring shows on both grounds | keep 10 | KEEP | pass, except the email (EM-06) |
| A11Y-03 | D1, P1; every state | `main` elements; where the `h1` is | One `main`, holding the `h1` | R10 | W1 | fail: none on `redeem`, `flipped`, `gone`, `start`, `print` (r) |
| A11Y-04 | D1 | `document.title` after each in-page change, against a direct load of that scene | The same | R10 | W1 | fail: after the press the title is still "Plan made · Glenmara House" (r) |
| A11Y-05 | D1 | `activeElement` after each in-page change | The heading or a control, never `body` | R10 | W1 | fail: handover to print leaves `body` (r) |
| A11Y-06 | D1, P1; every state, settled | M12: every text node in `exposed` whose effective opacity is under 0.05, outside `.sr` | None | R08 | W1 | fail `mint`: the old "23" in `b.fig` (r; line 1311) |
| A11Y-07 | P1; `flipped` | M14 order; the rects of `turn-btn`, Copy code and the code. Structure only: the words are OBJ-15's | After the turn, Copy code comes after `turn-btn` in the walk, or `turn-btn` is the stop before the card. Where the live sentence or the description says "under" or "below", Copy code is under the code | R11, C-12 | W1 | fail: order is Copy code, Start, Turn; "with Copy code under it" while it sits above (r) |
| A11Y-08 | forced context, P1, D1; `flipped`, `redeem`, `give`, handover, show view | Computed `border` and `outline` on the card, the envelope, every `.btn`, every field; the turn button pressed against not; the QR | Each has an edge at least 1 px wide; the pressed state differs; the QR tile has `forced-color-adjust: none` and stays ink on white | R12 | W1 | fail: edges are box shadows, which forced colours drop (r) |
| A11Y-09 | R; every state | Every painted text leaf and control | `left >= 0` and `right <= 320`; all 80 seats inside the width or inside a scrolling region | R13 | W1 | fail `give`, `mint`, handover: "Account" ends at 343; the numeral at 323; 72 of 80 squares show (r). The couple's pages pass |
| A11Y-10 | P1, D1 | On `turn-btn`: tag, name, `aria-pressed` before and after, `aria-controls`; faces' `inert` and `aria-hidden`; `live` text; `activeElement`; Enter and Space | A button with a constant name; pressed toggles; controls resolves to `object`; the hidden face is inert and hidden; the live text is a sentence; focus stays | keep 10 | KEEP | pass |
| A11Y-11 | D1, P1 | Show view: role, `aria-modal`, label; siblings; Tab; Escape; focus after | A labelled modal dialog; everything else inert and hidden; focus cannot leave; Escape closes; focus returns to `show` | keep 9 | KEEP | pass |
| A11Y-12 | D1 | Send `give` empty | `aria-invalid`, described by a painted message, said in `live`, focus in `#names`, scene still `give`; typing clears it | keep | KEEP | pass |
| A11Y-13 | D1, P1; every state | M11, then outside the object: clipped text (`scrollWidth > clientWidth` under `overflow` hidden with text), overlapping leaves | None | R02 | KEEP | pass (r) |

### Custody, privacy and words

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| CUST-01 | D1, P1 | M13 on `give`, on `mint` at its first frame and settled, on `start`, `gone`, `home`: the code and its two unique parts | None, anywhere | keep 10, T4 | KEEP | pass |
| CUST-02 | D1, P1; every state | Where the code is text: `visible` and `exposed` | Only handover after the press, `message`, `print`, `email` (once, below the button), `flipped`, and `redeem` after a turn. Never in a title or a `live` sentence | keep 10 | KEEP | pass |
| CUST-03 | D1 | M8 copy log after each copy control | Exactly the code; exactly the link; `live` says which | keep 10 | KEEP | pass |
| CUST-04 | D1, P1; every flow | The address log; every `src`, `href`, `srcset`, `poster`, `url()` | No name and no code in any address or image address. The one exception is the couple's own link, where it is shown or copied | keep 10 | KEEP | pass |
| CUST-05 | D1, P1; show view and every couple state | `exposed` text and attributes | No other couple from the register; none of the venue's numbers (`of 80`, `plan left` or `plans left`, `plan` followed by a number, each as whole words); the privacy sentence as locked | keep 8, 9; T5 | KEEP | pass |
| COPY-01 | D1, P1; every state and flow state | Every surface of M12 and M13 that a person reads or hears, the email's subject, preheader, body and text, the print sheet, every copy payload, every `live` sentence; the allowed `redeem` address removed first | None of `words.json` `banned`, matched as whole words without case | words, T2 | KEEP | pass |
| COPY-02 | the same | The same surfaces | No exclamation mark, em dash or en dash | words | KEEP | pass |
| COPY-03 | the same | The same surfaces | None of `words.json` `money`, as whole words or phrases without case | words, decision 5 | KEEP | pass |
| COPY-04 | P1, D1 | Count of "18 months" in `visible` text | `redeem` opened: one. `flipped`: at most one. `email`: none. The print sheet: none | 13, decision 5 | W5b | fail: the print sheet says "It runs 18 months from the day you start it." (c; line 1635). The pages pass |
| COPY-05 | every couple state, the email, the sheet, `message`; and every element in the document, hidden or not | `textContent` of the whole document, attributes and pseudo-element `content` included (M13), against `words.json` `money`. `cost-slot`: count, text, computed `display` | No wording about what the couple pays exists anywhere, shown or hidden. If `cost-slot` exists there is exactly one, on the couple's page, with no text and `display: none`. `proposals.json` and the report hold no cost or length candidate | 13, decision 5 | KEEP; the `cost-slot` clause is W4-2 | pass. `cost-slot` absent |
| COPY-06 | every state | Every email address, domain, code-shaped string and capitalised word that does not start a sentence | Only `words.json` `names`: the invented venue, people, couples, product and place words; addresses at `example.com` and the help address; the one domain; the one code | invented data; sentence case | KEEP | pass (d) |
| COPY-07 | every state | Every text leaf set in Geist Mono | Does not end in a full stop or question mark; no segment between middle dots is longer than seven words | mono rule | KEEP | pass (d) |
| COPY-08 | P1, D1 | No pattern `\d{2}/\d{2}`, no four groups of four digits; the code exactly as it is, never regrouped | None; exact | T3 | KEEP | pass |
| COPY-09 | every state | Each sentence in `copy-lock.json`, where it is declared | Present word for word | keep 8 | KEEP | pass |
| COPY-10 | every state named in `proposals.json`, and every state for the attribute | Each entry's `text` in `visible` of its `role` on its `scene`; every element in the document that carries `data-proposal`, with its id | Found word for word, once, on an element that carries `data-proposal` with the entry's id. Every element that carries `data-proposal` has an entry with the same id and status `proposed`; an element with no entry fails, and an entry with no element fails, except an entry marked `spoken` (J33): it is found word for word, once, in `exposed` of its `role` on its `scene`, and needs no element. An entry with status `approved` has moved to `copy-lock.json` and its sentence has lost the attribute | decision 8 | KEEP | pass: the file is empty at W0 and no element carries the attribute |

`copy-lock.json` at W0 holds: "The link is theirs to open. Opened here, it would start the plan on your own
account." (handover); the privacy sentence exactly as `privHTML` (line 1730) writes it, without the length
sentence (couple's page and email); the two headings and two bodies of `goneHTML` (lines 1942 to 1945); "Show to
the couple" (the control); the show view's heading as `showHTML` (line 1565) writes it. The builder copies each
from the source at `89742348`, not from this spec, and the reviewer reads the file against the rendered pages
before it is committed.

`words.json` `banned` is the lock's list: membership, member, licence, license, subscription, voucher, coupon,
gift card, card number, credit, balance, seat, invitation, invite, redeem, redemption, claim, unlock, activate,
generate, mint, issue, expires, expiry, valid.

`words.json` `money` is: any currency sign; any sum (a digit followed by a currency word or sign); free, for free,
free of charge, paid, pay, pays, paying, payment, nothing to pay, no charge, cost, costs, charge, charged, price,
priced, reduced rate, discount, on the house, complimentary, VAT, GDPR, compliant, compliance. A new way of
saying it that a workstream proposes is added to this list before the wording is discussed, not after.

### Print and the QR

| Id | Sizes | How it is measured | Pass when | Closes | Owner | On 89742348 |
|---|---|---|---|---|---|---|
| PRINT-01 | print | M15 on `print` | One page; `MediaBox` 595 by 842, give or take 1 | keep 10, 25 | KEEP | pass |
| PRINT-02 | print | Width of `qr` under print media, in mm at 96 to the inch | At least `print.qrMinMm` | keep 10 | KEEP | pass: 34.9 mm (r) |
| PRINT-03 | print | Every painted element on the sheet | At least `print.clearMm` from each edge | R15, 25 | W5b | fail: a mark 18.7 px, 4.9 mm, from the edge (r) |
| PRINT-04 | print | Every text leaf under 17 px on the sheet: colour | #111111 at full strength | R15 | W5b | fail: 0.62 and 0.72 alpha (r) |
| PRINT-05 | print | M10 on the sheet under print media: share of pixels that are not white | At most `print.inkMaxShare` | keep, notes | KEEP | pass (d) |
| PRINT-06 | print | `redeem` opened and `flipped` under print media: the page ground, every text leaf's contrast with white; M15 | White ground, every leaf at `contrast.text` or more, one page | R15 | W5b | fail: a full ink page, or white on white (r) |
| PRINT-07 | print | M8 and `getAnimations()` under print media | Nothing runs | keep | KEEP | pass |
| QR-01 | D1, P1 show view; print | M16 structural checks; `fill` values; M4 over the tile; widths | Valid; #111111 on #ffffff; nothing over it; at least `print.qrMinShowPx` wide on screen. Two clauses, split by W5's Part column (J28): `QR-01.a` is the show view, `QR-01.b` the print | keep 10, T4 | KEEP, both clauses. W5a's tightening of `.a` (W5-07) and W5b's of `.b` (W5-24) come due at those stages through `ownerFor`; what passes on the baseline stays protected (4.4) | pass: 216 and 196 px |
| QR-02 | the same | M16 against an independent encoder for the link, level M | Every module equal. With no encoder resolvable: `not-run`, never a pass | keep 10 | KEEP | pass where an encoder resolves (r: equal to qrcode 1.5.4, version 4, mask 2). From the lab folder none resolves today, so the first run is expected to read `not-run` unless the reviewer runs it from a checkout that has one |
| QR-03 | the same | The matrix against `qr-golden.json` | Equal. `not-run` until QR-02 has passed once and written the file | keep 10 | KEEP | pass after QR-02 |

### What must not be lost

Owner `KEEP`: always due, and green on `89742348`.

| Id | Sizes | How it is measured | Pass when | Protects |
|---|---|---|---|---|
| KEEP-01 | D1, P1 | The contact beat. M6 at `sampleMs` on `seal`'s scale: `contact` is the first t where it is smallest. M8 begin time (`delay`) of: the seal's press, the envelope's give (`.o-arr` scale), the ring (`ring`), the roll (`roll`'s new digit), the register line (`row-new`) | All five begin inside a window of `contact.windowMs`. None of the last four begins more than `contact.leadMs` before `contact`. Baseline at D1 from `playMint` (line 1437): press 920, give 960, ring 1000, roll 1000, line 1016, contact 1000 | 1 |
| KEEP-02 | D1, T2, P1 | The card front. `gram` text; the ampersand's colour; the plate's shadow; left edges of the five lines; `names=0` | "O&C"; #4f46e5; a plate is drawn; the five lefts within 1 px; with `names=0` the front reads "For the two of you", the monogram is the lone ampersand, and "Orla" and "Conor" appear nowhere in M13 | 2 |
| KEEP-03 | D1, T2, P1; `redeem` opened | `edge`: painted, its colour, how far it shows below `front`. M10: one column of pixels under the card's centre | #4338ca; 4, 3 or 2 px by size; the pixels agree | 3 |
| KEEP-04 | P1, D1 | M6 after `turn()`: `turner` angle at the midpoint of the turn's own `d`; the face and `back`'s ground after; then `turn()` twice 300 ms apart by M7 | Between 60 and 120 degrees at the midpoint; ends on `back`, ground #4f46e5; the second press sends the angle back down and ends on `front`, `aria-pressed` false | 4 |
| KEEP-05 | D1, P1; every state | Computed grounds of `env-body`, the flap's shape, `liner`, `front`, `back`. Then every painted element whose ground, colour or shadow is one of the four indigos, by first class | Envelope and front in the white family; liner and back indigo. Every indigo class is in `indigo.json` | 5 |
| KEEP-06 | all; `give`, `mint`, any open envelope | Squares in the liner's drawing; which differ. Seats on the shelf, by kind | 80 and exactly one lit, the one for this plan. 80 seats: 16, 7 and 57 before, 16, 8 and 56 after, the ring on 24 then 25 | 6 |
| KEEP-07 | D1, P1 (D1 only until HIT-01 passes) | Nothing makes the venue wait. M7 from the mint's first `animate`: M4 on `press` and `give-another` within 50 ms; a real click on `press` at 100 ms. Fresh page: a key at 300 ms; another, a wheel; another, Tab | Both 30 of 30 at once; the click reaches handover within 100 ms. After the key and the wheel nothing is running within `budget.interruptMs`; after Tab the moment carries on. No control is ever `disabled` or inert during a venue moment | 7 |
| KEEP-08 | every state | COPY-09 | As there | 8 |
| KEEP-09 | D1, P1 | The show view: A11Y-11, CUST-05, a sealed envelope (`env-body` and `seal` painted, flap shut) beside the code, the heading | All hold | 9 |
| KEEP-10 | | MOT-15 (every clause but `.legacy`, which is W3's and W5b's and is red on the baseline by design), S-01 to S-06, G0-03, G0-08 to G0-10, CUST-01 to CUST-04, RM-01, A11Y-10, PRINT-01, QR-01 to QR-03 | All hold | 10 |
| KEEP-11 | D1, D2; `redeem` sealed and opened | The desk page. Ground colour; M17 `rects` of `card`, `head`, every `words` leaf and `start` against `baseline-rects.json`; scroll; OPEN-04 at these sizes | #111111; every rect within 1 px of the baseline's; the words wholly left of the object; no scroll; the opening never comes within `opening.clearancePx` of the words | 11 |

`indigo.json`, `baseline-rects.json` and `baseline-copy.json` are written by the first run on `89742348` and read
by the reviewer before they are committed. After that an indigo on a class not in the list fails KEEP-05, a desk
rect off the baseline fails KEEP-11, and a sentence that appears or disappears is listed in the report (4.10).
A workstream whose spec moves something on the desk page says so, re-records the one rect in the same commit with
the `why`, and the reviewer reads the change in step 7 of 4.13.

### 7.1 One catalogue: folds, decided differences and retirements

This is the map from the other five specs' acceptance rows to gate ids. Each spec's own section 7 map is the
full list for that spec; this table holds the folds this spec decides, and where the two differ on a row listed
here, this table wins, because W0 owns the ids. Once built, `--list` prints each assertion's `from`, and that is
the truth. A row of another spec that is not listed here or in that spec's own map is **New** (4.11) unless it
measures what a gate id already measures, in which case the workstream folds it and adds it to `from`.

| Other spec's row | Folds into |
|---|---|
| W1-F01, W1-F03, W1-G01, W1-F06, W1-F14 | PH-01, PH-02, PH-03, PH-04, PH-05 |
| W1-F02 | PH-06.fit, the size floor, a clause of PH-06, owner W1. PH-06 keeps its meaning, its owner `KEEP` and its baseline pass |
| W1-T01, W1-T03 | HIT-01, HIT-02 |
| W1-S01, W1-S03, W1-S06 | VEN-11, MOT-03 (owner W1; the centres are W1's new VEN-18), A11Y-09 |
| W1-M01, W1-M03, W1-M04, W1-M05, W1-M06, W1-M07 | A11Y-06, MOT-11 (owner W1; W3 keeps it green through its rewrite of `playStart`), A11Y-03 to A11Y-05, A11Y-07, A11Y-08, MOT-06 and MOT-17 (owner W1; the seal's press is MOT-18, owner W3) |
| W2's rows | W2's own section 7.1 map. Decided here: W2-02 is PH-06.fit, re-proved sealed and opened; W2-03 is OPEN-14, extended; W2-08 is OPEN-13 and OPEN-05, extended; W2-11 is OPEN-04 and OPEN-15; W2-18 is OPEN-16; W2-28 is END-06. W2's rows read `seal-seat` and `seal-kept` as W4's pass 0 wrote them |
| W3-01, W3-03, W3-15; W3-04, W3-05, W3-07; W3-09 | MOT-01; MOT-02; MOT-03 |
| W3-11; W3-12; W3-13; W3-14; W3-16 | MOT-04; MOT-05; MOT-20, unchanged; MOT-06, MOT-17 and MOT-18; MOT-19. W3-13 and W3-16 fold here and take no new id (J28) |
| W3-10 | New MOT-34, owner W3. Not a clause of KEEP-01, which must pass on the baseline and is left as it is. It is a W3-owned row of its own (contact at 500 under 768 wide and at 1000 from 768), expected to fail on the baseline |
| W3-17 | MOT-15, its clauses `.kf` and `.legacy`. No new id |
| W3-20, W3-25; W3-21; W3-22; W3-24 | MOT-08; MOT-07; new MOT-25, owner W3; MOT-09 |
| W3-30; W3-31, W3-32; W3-35; W3-41 | MOT-12; MOT-10; MOT-11 (W3-35 folds here and takes no new id, J28); MOT-13 |
| W3-02, W3-06, W3-08, W3-23, W3-26, W3-33, W3-34, W3-36, W3-37, W3-39 | New MOT-21, MOT-22, MOT-23, MOT-26, MOT-27, MOT-28, MOT-29, MOT-31, MOT-32, MOT-33, in that order, owner W3. MOT-24 and MOT-30 are not issued: the rows once numbered so (W3-16, W3-35) fold into MOT-19 and MOT-11 |
| W3-38 | OPEN-19, W2's tail row (W2-17), tightened. The one assertion for Start pressed while the opening is under way (4.9; J1), cited by OPEN-07 |
| W3-39 | MOT-33. Cited by END-07 for `redeem` to `start` |
| W3-50 | RM-01 |
| W3-51 to W3-53 | New RM-05, RM-06, RM-07, in that order, owner W3 |
| W4's rows | W4's own section 7.1 map. Decided here: OBJ-26, OBJ-36 and OBJ-37 are issued as W4 numbers them and keep their own clauses. The one clause each shares with an existing row is folded and stated once: OBJ-26's proportion is OBJ-05's (`fit.aspect` within `fit.aspectTolerance`), OBJ-36's slot clause is COPY-05's `cost-slot` clause, and OBJ-37's opened rect clause is OPEN-13's. Where two rows read one figure they read the same limits key. OBJ-03 is kept and reads the white square. Owners of W4's new rows, as W4 section 7.1 assigns them (J28): `W4-0` OBJ-31; `W4-1` OBJ-25, OBJ-26, OBJ-28, OBJ-29, OBJ-30, OBJ-32, OBJ-33, OBJ-37, OBJ-38, OBJ-39; `W4-2` OBJ-17 to OBJ-24, OBJ-27, OBJ-34, OBJ-35, OBJ-36, OBJ-40. OPEN-05 for a started dead end and VEN-04 are W4-1. If the founder declines the seat at pack 1.2, OBJ-37 carries its declined form (J26) |
| W5's rows, W5-01 to W5-38 | W5's own section 7 map. Decided here: W5-36 is MOT-14, unchanged, through the role `kit-first`; W5-26 reads `email.sealMinTravelPx`; W5-38 reads `budget.pressMaxMs`. W5-17 is new VEN-22, W5-19 new END-08, W5-22 new END-09 and W5-23 new END-10. END-02, END-04 and QR-01 are split into `a` and `b` clauses by W5's Part column (J28): `END-02.a` W5-01, `END-02.b` W5-18; `END-04.a` W5-17, `END-04.b` W5-21; `QR-01.a` W5-07, `QR-01.b` W5-24. Where W5-05, W5-10 or W2-19 reads a state attribute, the threshold is on what is painted and exposed and the attribute is a second clause that never decides |

Ids fixed before the first pass, so that no builder picks one (J12):

| Ids | For |
|---|---|
| OPEN-17 to OPEN-28 | W2's new rows, as W2's section 7.1 maps them. OPEN-13 to OPEN-16 keep the meanings this spec gives them and are never reissued |
| RM-04 | W2's new reduced-motion row |
| OBJ-17 to OBJ-39 | W4's new rows, reserved as W4 numbers them, with the owners in the fold table above |
| OBJ-40 | W1-X01, written at W1's pass, owner W4 (`W4-2`) |
| PH-07 to PH-16, A11Y-14, A11Y-15, HIT-03, HIT-04, VEN-17, VEN-19 to VEN-21, CUST-06 | W1's new rows, as W1's section 7.1 maps them |
| PH-17 | W1-G03, the label on the started dead end. Held for good; it is not retired |
| VEN-18 | W1-S03's centres |
| MOT-21 to MOT-23, MOT-25 to MOT-29, MOT-31 to MOT-34; RM-05 to RM-07 | W3's new rows, as the fold table above maps them. MOT-24 and MOT-30 are not issued |
| VEN-22, END-08, END-09, END-10 | W5's new rows: W5-17, W5-19, W5-22, W5-23 |
| Any other new id | Fixed in the pass brief by the reviewer |

This section and section 7 are the only table of gate ids (PLAN.md section 8, J28). The "new ids" rows of
`GLOSSARY.md` point here; where they differ, this table holds.

Where two specs gave different numbers for one measurement, this is the number the gate holds, and why. Each is
a delegated decision (section 9), open to challenge by the owner named.

| Measurement | Held as | Why | Owner who may change it |
|---|---|---|---|
| How fast a flap may open | `opening.flapMinMs` 250 over 20 to 160 degrees, and `hinge.maxDegPerS` 1,050 | W2 owns the opening's timing, W3 the speed. Both hold. An exploration whose flap needs more shows as a fail with its value | W2, W3 |
| Speeds of everything that moves | W3's L1 to L6, sampled at 10 ms | One source for the numbers and one step, so no two specs can be built to different limits | W3 |
| The hit-map grid | 10 by 3 on every control | It is the grid that found finding 14; a coarser grid in another spec is folded into it | W0 |
| PH-02, no scroll | At P1 only; at P2 to P4 the object, the turn control and the action in the first screen | W1's layout puts `cp-after` below the first screen at short sizes, by design | W1 |
| OBJ-10, OBJ-11 | 1 px and 0.5 px | W4's own figures, tighter than the draft's | W4 |
| EM-04, the email seal's travel | `email.sealMinTravelPx` 10, one key | W5 owns the email. W5b builds a lift of 20 px in the mail-size drawing, about 13 on screen at 390 wide, and states the figure as built; the floor stays 10 (J20) | W5 |
| The handover press | `budget.pressMaxMs` 360, one key | The brief's figure, which does not change. The press is W5a's; W3 builds none of it; there is no `ven.pressStillMs` (J10) | The founder |
| Start pressed during the opening | `opening.tailMaxMs` 360, at rate 1 | W2's tail; one design (J1) | W2 |
| The opening's keys | W0's names, W2's values | One key per number (J8). `sealedArrivalMaxMs` is 900 until pack 1 is answered, then 560 (J17) | W2 |
| VEN-14, the button under long names | 1 px | W5's own figure, tighter than the draft's 4 | W5 |
| Print clearances | `print.clearMm` 5 at W0; W5 may tighten it | A tightening needs no ruling; it is one edit with a `why` | W5 |
| VEN-11 on `give` at T1 and the phones | Logged, not judged | W1 keeps the form first there and the shelf below it; the mint is judged at every listed size | W1 |

Retirements this spec can already see. Each is made by the reviewer, through the `retired` field, in the pass
named, which lands the successor, as 4.11 says (J38). No builder retires a row. Any other retirement is named in
the owning workstream's own section 7 and ruled on by the reviewer. PH-17 is held for good. OBJ-03 is kept; W4
re-points role `mark` to the white square. MOT-14 is kept; W5a re-points role `kit-first`. If the founder
declines the seat at pack 1.2, the clauses left with nothing to measure (`OPEN-13.seat`, and W4's seat rows as
W4 names them) are retired by the reviewer in W4's pass 0 (J26).

| Retired | In the pass of | Successor | Why |
|---|---|---|---|
| W1's interim collision row on the legacy arrival (W1-F08) | W2 | OPEN-04 | The arrival it measures is replaced by the opening |
| The string clause W1 writes for the turn control (in W1-M05) | W4 | OBJ-15 | W4 owns the control's words |
| The legacy `replay` path of the OPEN rows, in everyday runs | W0, in its short pass at plan step 10, after W2's B1 and B2 | The same rows through `open()` | The path stays for the baseline proof (4.9) |

### Frames the reviewer reads by eye

Written by `--frames` to the runs folder. The gate clears these; it does not judge them.

1. `redeem` sealed at P1, P2, P4 and D1: is the envelope the whole first screen, can the couple read who it is
   from and who it is for, and is the way in obvious.
2. The opening from the press, twelve stills, at P2 and D1; and the three reduced-motion stills at P1.
3. `redeem` opened at P1 to P4: the air round the card, the hint, the two actions.
4. `flipped` at P2 and D1, and the cover at scale 3: does it read as the cover of their plan; is the mark theirs.
5. The cover under text spacing at P1.
6. `gone`, both reasons, at P2.
7. The mint at D1 at the flight's fastest frame and at contact; the mint settled at T1 and P1 with the shelf in view.
8. The turn at 100, 300, 450 and 600 ms at P1: one movement, or a hitch.
9. Start at five real-time marks at P1: does the paper stay paper, and does one square carry through.
10. Handover after the press at D1 and P1; the show view at D1; `message` and its preview; `home`.
11. The sealed envelope's four corners and the seal at scale 3: paper, or a diagram.
12. The print PDF, page 1; the email at P1.
13. `flipped` in forced colours at P1; the mint at 320 wide.

Findings the gate cannot judge, which stay with these frames: the light (CR-08), the seal's material (30), the
envelope's throat and edge (29), the stand-in's finish (CR-12), the code's measure on the cover (CR-14), and
whether the cover reads as theirs (6, 27).

## 8. Must not regress

The gate is the thing that protects the list, so each item is an assertion that is green on `89742348` and due at
every stage. A pass that turns one red is sent back whatever else it achieved.

| Review section 3 item | Assertion |
|---|---|
| 1 Contact as the cause | KEEP-01 |
| 2 The card front and its no-names form | KEEP-02, OBJ-13, OBJ-14 |
| 3 The painted indigo edge | KEEP-03 |
| 4 A real 3D turn onto indigo, reversing | KEEP-04, A11Y-10 |
| 5 White outside, indigo inside, indigo nowhere new | KEEP-05 |
| 6 The liner as the venue's year | KEEP-06, VEN-08 |
| 7 Nothing makes the venue wait | KEEP-07, MOT-12, MOT-14 |
| 8 The plain honest words | KEEP-08, COPY-09 |
| 9 "Show to the couple" | KEEP-09, A11Y-11 |
| 10 The discipline underneath | KEEP-10 and what it names |
| 11 The desk-size couple page | KEEP-11 |

Every other row that passes on `89742348` is protected in the same way by the ratchet (4.4), whoever owns it.

The gate's own must-nots:
- The baseline proof (4.13 step 3) passes at every pass. If a change to the script changes a baseline number, the
  change is wrong.
- No assertion is deleted. One is retired only with a passing successor, or when its subject is designed away,
  and only by the reviewer, through the `retired` field (4.11; J38).
- No threshold is loosened, and no entry is added to `sampled`, `lateStarts` or `rate`, without a `why` and an
  `authority` the reviewer has read. `allow.json` is empty and stays empty unless the reviewer writes the entry;
  MOT-06, MOT-17 and MOT-18 never read it, so "opacity and transform only" has no exceptions.
- `expect-baseline.json` changes only by the reviewer's ruling, recorded in the entry.
- The gate never holds a cost or length candidate, a real person's name, a machine path, or the code or link
  written whole (section 5).
- The run stays under three minutes on this machine. A section that grows past its budget is split by `--only`,
  never skipped.
- `gift/shoot-gift.mjs --key=h` and the four audit runs stay green on `89742348` after W0 lands. W0 touches
  neither, and neither reads `gift/gate/`.
- W0 adds nothing to the App's `package.json` or lockfile. If no independent QR encoder resolves, QR-02 reads
  `not-run`; it is never a pass.

## 9. Founder checkpoints and delegated decisions

**Founder checkpoints.** W0 draws nothing, so nothing in it is shown to the founder for a pick. It holds the founder's
decisions and it carries two things to the founder:

1. `gate/proposals.json`, printed in every report: every sentence that is shown in the build and still waits on
   the founder, each paired with an element that carries `data-proposal`. At W0 it is empty. The first entries
   come with W5a's wording for the venue's screens (pack 2); W5b's sentence for the message to paste (decision 8)
   follows (pack 4). Each is put in front of the founder with the rendered page, in the plan's pack for it, never
   decided by the gate. Wording about cost is not held here at all:
   by decision 5 none is shown, and none is committed.
2. A change to a sentence in `copy-lock.json` is a change to words the founder has seen and liked. It is named to the founder with
   the rendered page before the pass that changes it is accepted.

The assertions that hold the founder's decisions of 3 December 2026. A workstream may tighten these. None may be loosened
or retired without the founder's recorded words:

| Decision | Held by |
|---|---|
| 1. The couple open it | OPEN-01, OPEN-02, OPEN-03 |
| 2. The seal lifts off whole, is never torn, keeps its shape, size and place, and is the venue's square; the ampersand stays on the card | OPEN-05, OPEN-06, OPEN-13, OBJ-02, OBJ-07 |
| 3. No change to budgets or ladders; venue moments at most 1400; the couple's opening counted from the press | MOT-05, MOT-15, MOT-16, OPEN-10 |
| 5. The length line once on the couple's page; no cost sentence shown; no length line on the printed card until the founder rules | COPY-04, COPY-05, S-06 |
| 6. The venue sees "Started" with the day on the next visit, never live | VEN-16 |
| 8. The message to paste, with a proposed sentence | END-02, COPY-10 |

Decisions 4 (no venue-written line) and 7 (a server matter) build nothing, so nothing asserts them; the scan of
COPY-06 would catch a venue-written line appearing. The two picks that are still the founder's, between the versions of the
opening and on the rebuilt cover, are not assumed anywhere: every OPEN row is true of any version (4.9), OPEN-16
takes no side on whether the envelope may open by itself, and no OBJ row names a cover design.

**Delegated decisions**, each open to challenge:

1. **One set of thresholds, in one data file, each owned by the workstream it binds.** W3 owns the speeds, W2 the
   opening's timings, W1 the sizes, W5 the email and print figures. They are written into `limits.json` at W0 so
   that the baseline proof and every exploration are held to the numbers the fixes will be held to. Reason: three
   specs carried three different speed limits at three sampling steps for the same move.
2. **Where two specs differed, the number in 7.1 is the one held.** Reason: a difference left open is decided by
   whoever builds first. Each line names the owner who may change it.
3. **Stages are data.** A fail owned by a later workstream reads `later` and does not fail the run; the order is
   `stages.json`. Reason: the builds land in order on one file, and a gate that is red for work not yet due would
   be ignored. The default, with no flag, is still every assertion due.
4. **The baseline proof is rerun every pass, in place of a separate self-test.** Reason: it is the strongest
   evidence that a green result is not a blind one, it costs under three minutes, and it needs no extra code.
5. **"Opacity and transform only" is read strictly**, CSS hover and focus transitions included, with no list of
   exceptions. Reason: the rule as given in the lock has no exception, two reviewers flagged the same lines, and
   a list of exceptions is an invitation. W1 builds the three changes (section 10, item 6).
6. **Collision is measured by painted rects with 4 px of clearance, not by pixel overlap, and is paired with a
   rule that the words must be there** (OPEN-14, OPEN-15). Reason: it is exact and quick, it makes the design rule
   simple (the object has its own band), and without the pair it could be passed by showing nothing.
7. **The code and link are never written whole in the gate's source or report.** Reason: the build keeps the same
   discipline at line 835, and the repository is public.
8. **Real time is a witness, not the judge,** except where time is the subject. Reason: this machine is shared and
   short of memory; a stepped timeline gives the same number every run.
9. **The phone context is touch.** Reason: it is what a couple holds. Layout numbers do not depend on it. What
   emulation cannot show is named in 4.5 and left to the plan's hand check.
10. **A venue-side stress label is typed; a couple-side one comes through `__gift.names()`.** Reason: names may not
    go in an address.
11. **The elevate audit and `shoot-gift.mjs` are left as they are by W0 and by every builder.** Reason: they are
    trusted, and one writer at a time applies to scripts too. A workstream that changes what they cover lists the
    stills, moments, states and sizes it needs in its report; the reviewer (Fable 5.2, as W6) changes
    `gift/shoot-gift.mjs`, `gift/build-hybrid.mjs` and `gift/audit-h/elevate.config.json` (J15).
12. **Day first, always, for a numeric date (VEN-03).** Reason: the venues are Irish, and a date read the other way
    round is a wrong wedding day on a printed card. W5 may challenge it.
13. **The role map is the only hook.** No attribute is added to the build for the gate alone. Reason: three specs
    had begun to add three sets of hooks for the same parts.
14. **The gate reads W2's state words through one fold and W4's seat through one role.** Reason: W2 owns the
    opening's names and W4 the square the seal rests in; the gate must not become a third definition of either.
    A role is written once, by the workstream that lands it first.
15. **Gate ids for motion are `MOT-nn`.** Reason: `MO-nn` is the motion reviewer's numbering, and two meanings for
    one id had already produced a wrong citation.
16. **Owners follow who builds the fix, by `ownerFor` where one row has two.** Reason: an assertion that comes due
    at a stage whose builder cannot fix it stops the build for nothing.
17. **Money words are matched in the source and in hidden text as well as on the page.** Reason: decision 5 says no
    cost sentence is shown, and a hidden candidate in a public file is one edit from shown.

## 10. Brief amendments this spec needs

The gate asserts rules. Where a founder's decision or an accepted finding changes a rule of `GIFT-BRIEF.md`, the
gate follows it, and the brief must say so no later than the commit that makes the first dependent assertion due.
None of these changes a ladder. Rows 1 to 11 are not conditional: each is either made or not asked. Row 12 is
conditional on pack 1.

No builder edits `GIFT-BRIEF.md`. **Trigger** says when the brief is edited. Unconditional rows are written in
the plan's one brief commit (plan step 3), by Fable 5.2. A conditional row is written in one commit by Fable 5.2
after the pack that answers it. The step 3 commit carries no row that states an answer the founder has not given
(J17). **Whose row** names the workstream whose spec carries the amendment and whose assertions depend on it; it
does not name who writes it.

| # | Brief rule | Change | Authority | Trigger | Whose row | Assertions that depend on it |
|---|---|---|---|---|---|---|
| 1 | Section 9 table, "The arrival, `redeem`, 2400, once per arrival"; section 6 `redeem` | The envelope waits sealed. The couple open it. The 2400 is counted from their press | Decision 1; decision 3 | Unconditional | W2 | OPEN-01, OPEN-02, OPEN-10, OPEN-15 |
| 2 | Section 9, "Any key except Tab, any press and any wheel settles everything at once" | True on the venue's side. On the couple's side only a press on a control changes the course of the opening, and it is ended by a tail of at most 360 ms at rate 1. No playback rate changes | Review section 5, item 2, accepted with "go with your recommendations on everything" | Unconditional | W2 | OPEN-07, KEEP-07, MOT-15 |
| 3 | Section 10, "`redeem`: the object present at once, its light fading in over 220" | Three stills joined by fades of at most 220: sealed, opened, the card alone. The total of 1560 is not in this row; it is in row 12 | Finding 12, accepted | Unconditional | W2 | RM-02 |
| 4 | T4, the code may sit in `redeem`'s hidden back face from load | It is written on the first turn | Minor R16, accepted in the sweep. A tightening | Unconditional | W4 | OBJ-12 |
| 5 | Section 13, the checks; the brief's frame sizes of 1440 and 390 by 844 | `gift/check-gift.mjs` is added as a check, with its nine sizes, and its report is part of every pass | Idea G, accepted | Unconditional | W0. W0's builder does not write it; it is in the step 3 commit like every other row | all |
| 6 | Section 9, "Opacity and transform only ... change one hex's alpha, or cross-fade two layers" | One sentence added: the rule covers CSS transitions and hover and focus states as well as scripted animation; a colour that changes on hover or focus changes at once or by a cross-fade of two layers | The lock as written; minors R07 and MO-14, accepted. Delegated decision 5 | Unconditional | W1 | MOT-06, MOT-17, MOT-18 |
| 7 | C4 and T2 on length | No change. The baseline's print sheet carries the length line; decision 5 keeps it off paper until the founder rules, and keeps any cost sentence out | Decision 5 | None | none | COPY-04, COPY-05, S-06 |
| 8 | Not the brief, which has no such words. The build's header comment and `gift/gift-h.notes.md` say the seal is broken by the couple | They become: lifted off whole, never torn or clipped, and at rest in the form pack 1.2 picks. No brief commit is needed | Decision 2 | With W2's pass B1 | W2, whose builder may edit the build's header comment and its own section of the notes | OPEN-05, OPEN-06, OPEN-13 |
| 9 | The 18 colours and nothing else | System colour keywords are allowed inside `@media (forced-colors: active)` only | Minor R12, accepted in the sweep. It is W1's amendment; listed here because S-01 reads it | Unconditional | W1 | S-01, A11Y-08 |
| 10 | Section 9 table, "The link and code land after the press, handover, 360" | No change asked by W0. A fact the review did not record: on `89742348` the press is still at 900 (the cover's turn) and its last group lands at 560. The gate holds the brief's 360 as `budget.pressMaxMs`, the one key for the press. The press is W5a's and is built inside the 360; the figure does not change and no amendment is asked. W5 keeps 360 and writes no new figure to the key (J10) | Brief section 9; the source at lines 1588 and 1832 | None | W5a | MOT-16 |
| 11 | Section 9, speed and smoothness, which the brief does not limit today | No change asked by W0. W3's limits L1 to L6 are its amendment (W3 section 10 row 6): they add limits and change no budget and no ladder. They are listed here because `limits.json` holds them from W0 as the numbers the fixes are held to. The show view's rise stays on `--travel` and needs no amendment (J18) | Findings 15, 16, 28, accepted | Unconditional | W3 | MOT-01, MOT-02, MOT-07, MOT-09, MOT-10, MOT-19, MOT-20, OPEN-12 |
| 12 | Section 9 table: the sealed arrival, when the page is legible, and whether the envelope opens by itself; section 10, the reduced-motion opening's total | The sealed arrival of 560, the idle open after 4000 and the reduced-motion opening's 1560, each only as the founder answers. They are built in W2's explorations and shown in pack 1 on each opening's time line | The founder's answer to pack 1 (items 1.1 and 1.5) | Conditional on pack 1. One commit by Fable 5.2 after the pack | W2 | OPEN-10 (`sealedArrivalMaxMs` moves from 900 to 560 in W2's B1), OPEN-15, OPEN-16 |

## 11. Dependencies, order and size

- **Before it:** nothing. It needs only `89742348`, the review's evidence, and `@playwright/test`, which resolves
  from the lab folder today (1.64.1). No independent QR encoder resolves from the lab folder today, so QR-02 and
  QR-03 read `not-run` until the reviewer runs the gate once from a checkout that has one; W0 installs nothing.
- **It unblocks:** everything. The plan's step 3, the one brief commit, and then W1 at step 4 may start once
  step 3 of 4.13 exits 0, the reviewer has confirmed the seven reproduced numbers of 4.4, and W0's pass 2 has
  answered what did not reproduce. W2's explorations run in their own files under `--file`, at plan step 6,
  after W3's pass 0.
- **Order.** The order is PLAN.md section 5, and it wins over any order written in a spec. Step 1 W0 pass 1.
  Step 2 W0 pass 2. Step 3 one commit of unconditional brief amendments, written by Fable 5.2. Step 4 W1. Step 5
  W3 pass 0. Step 6 W2 passes X1 to X3, then pack 1 and the hand check on two real phones. Step 7 W5a passes 1
  and 2, then pack 2. Step 8 W4 pass X, then pack 3. Step 9 W4 pass 0. Step 10 W2 B1 and B2, then W0's short
  pass retiring the legacy replay opening from everyday runs. Step 11 W3 passes A, B and repair. Step 12 panel
  one. Step 13 W4 pass 1. Step 14 W4 pass 2 and its fix pass. Step 15 W5b passes 3, 4 and 5, then one short pass
  for what the test prints show, then pack 4. Step 16 W6, the presentation. Step 17 panel two.
  `stages.json` holds the same order as stage names: `W0` (steps 1 and 2), `W1` (4), `W3-0` (5), `W2-X` (6),
  `W5a` (7), `W4-0` (9), `W2` (10), `W3` (11), `W4-1` (13), `W4-2` (14), `W5b` (15). Step 8 is an exploration and
  changes no baseline row, so the baseline is run at `W5a` after it. W0's short pass at step 10 runs at `W2`.
  Steps 16 and 17 run at `all`. The gate does not depend on the order: a different one is one edit of that file
  and of the `owner` fields.
  Two things any order must respect: `__gift.open()` and `?opened=1` (W2) exist before a later workstream's OPEN
  rows come due, and `__gift.sealSeat()` (W4's pass 0) exists before OPEN-13 does.
- **It keeps moving:** each later workstream adds its assertions, states, roles and limits through 4.11, folding
  its own acceptance rows into this catalogue. W0 has no second phase of its own.
- **Size:** L. About 1,900 lines of script and 500 of data. Two build passes are expected: the first builds the
  runner, the library and the catalogue and reaches a baseline proof; the second answers what the reviewer finds
  when the numbers are compared (some `reviewer` and `derived` entries will not reproduce first time, and each is
  a question about either the probe or the finding). A third short pass follows W2's B1 and B2 at plan step 10,
  to retire the legacy opening path from everyday runs.
- **What done looks like:** `--stage=W0` on `89742348` exits 0; `--stage=all` exits 1 with the red list of
  section 7 and nothing else; proof mode exits 0 with the seven numbers inside their ranges; every (d) cell of
  section 7 has a recorded value the reviewer has confirmed; the run takes under three minutes; `--list` prints
  every id with its owner, `closes` and `from`; and the reviewer has read the thirteen frames once against the
  review's own evidence images and found them the same pictures.
