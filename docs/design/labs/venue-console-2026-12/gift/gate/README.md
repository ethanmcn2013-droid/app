# The gift gate

`gift/check-gift.mjs` measures the gift prototype `gift/gift-h.html` in a real browser and says, row by row,
whether each rule holds. It is desktop only. Phone and tablet are out of scope.

## Sizes

- D1, 1440x900: every assertion runs here.
- D2, 1280x800: added where the answer can differ by size: fit, overflow, clipping, position, hit areas.
- 1280x720: only where an assertion names it (OPEN-09).
- 600x1100: the email's own width, for the email rows.
- print: the A4 sheet under print media.

Timing, copy, colour and type are measured at D1 only.

## How to run

Run from the lab folder. One browser at a time; the gate takes `gift/.shoot.lock` itself and waits if it is held.

- `node gift/check-gift.mjs` runs everything (`--stage=all` is the default). A full run takes under two minutes
  and writes `gate/report.json`.
- `node gift/check-gift.mjs --stage=W2` is a builder's run: rows owned by later stages read `later`.
- `node gift/check-gift.mjs --only=OPEN,KEEP-04` runs a section or a few ids.
- `node gift/check-gift.mjs --list` prints every assertion: id, owner, sizes, scenes, limit, what it closes, where
  it came from, and whether it is built.
- `node gift/check-gift.mjs --rev=<commit>` measures the file as it was at that commit.
- `--frames` adds the fixed frame set and a frame for each failing row, with the offending boxes outlined. Without
  it no screenshots are taken.
- `--json` prints the whole report instead of the table.

Evidence goes to `GIFT_RUNS` (or the system temp folder).

## How to read the table

Only rows that are not passing are printed, one per line:

    STATUS   id[role]   scene   size   measured value  (limit)   closes ...   owner

- `FAIL` the page breaks the rule. The value is what was measured; the limit is in brackets.
- `ABSENT` the thing is not built yet. The owner's pass builds it.
- `ERROR` the gate could not measure: nothing moved, a role did not resolve, a probe threw. Fix the gate or the role.
- `not-run` the row needs something missing (a QR encoder, a busy machine). The reason is printed.
- `later` the row belongs to a later stage than the one asked for.
- `REGR` the row passed in the committed `gate/report.json` and does not now (the ratchet).

The last two lines give the counts and the time per section. The run exits non-zero while any due row fails.

## Where the numbers live

No assertion carries a number of its own. Thresholds come from `limits.json`; the probes' own windows and waits
from `limits-pending.json`; the locked palette, ramp and ladder from `lock.json`. Roles come from `selectors.json`.
`stages.json` gives the stage order. `allow.json` lists the not-run rows the ratchet may accept.

## What the gate cannot see

A real screen reader, a real printer, a real mail client. A green gate is not a claim about them.
