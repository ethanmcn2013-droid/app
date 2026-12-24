# Venue console scorecard

Fixed on 24 December 2026, before the first round, so the marks can be compared. Every round uses the same scan, the same jobs and new reviewers who are not told the earlier marks. A round's mark is its lowest, never an average. The bar is 9 for every judged line and a pass on every measured one.

## Judged, out of 10

| Line | The standard to be held against | 9 means |
|---|---|---|
| Design | Linear, Stripe | Every screen looks composed by one hand. Nothing looks like a template |
| Delight | Apple, Things | Each area has one moment worth showing somebody, and it comes from the venue's own data or objects |
| Intuitive use | Airbnb for hosts | Someone who runs weddings, not software, does every job first time without reading |
| Flow | Linear, Superhuman | No dead ends. After each job, the next step is obvious. Mistakes are cheap |
| Motion | Apple, Linear | Movement explains what changed. It never delays anyone and can always be interrupted |
| Usefulness | Figma (rooms), GitHub (the year map) | A venue would open it weekly without being asked |
| The seal | Good engraved stationery, a signet ring | A country house would be glad to put it on its own letters |

The products named are standards from general knowledge. They have not been tested side by side.

## Measured (`node scan.mjs`)

| Measure | Pass |
|---|---|
| Text contrast, both themes | 4.5 to 1, or 3 to 1 at 24px and over |
| Hit areas on a phone | 44px, or 24px for one item in a dense grid |
| Cut-off text and sideways scrolling, at 1920, 1366 and 390 | None |
| Type sizes in use on one screen | 7 or fewer |
| Press to next paint | 100 ms at most |
| Frames while dragging a table and sliding the guest number | 95 in 100 within 20 ms |
| Longest movement | 1,400 ms |
| Reduced motion | Nothing moves |
| Console errors | None |

## Jobs, with the fewest presses we should accept

| Job | Presses |
|---|---|
| Give a plan to a couple and copy the link | 4 (two names typed) |
| Fix the email that came back | 3 |
| Set a room for 120 and publish it | 4 |
| Find out which layout a couple chose | 2 |
| See if couples use Seating | 1 |
| Let a new colleague in | 4 |

# Results

## Judged

Round 1 is the build before the scorecard. A dash means that line was not marked on its own.

| Line | Round 1 | Round 2 | Round 3 | Round 4 |
|---|---|---|---|---|
| Design | 7.4 | 8.3 | 8.1 | 8.6 |
| Delight | 6.2 | 8.2 | 8.2 | 8.5 |
| Intuitive use | 7.0 | 8.2 | 8.3 | 8.7 |
| Flow | 6.5 | 7.3 | 7.8 | 8.3 |
| Motion | 5.3 | 7.8 | 7.4 | 8.1 |
| Usefulness | 6.0 | 7.8 | 8.2 | 8.6 |
| The seal | - | 7.8 | 8.2 | 8.7 |
| **Lowest** | **5.3** | **7.3** | **7.4** | **8.1** |

Delight was marked by two reviewers each time, and the lower one counts. The phone was marked on its own too: 4.0, 8.5, 7.9, 8.4.

**No line has reached 9.** The fixes made after round 4 have been tested but not marked, so the marks above belong to the build before them.

## Measured

| Measure | Round 1 | After round 4 fixes |
|---|---|---|
| Contrast | 11 fails | Pass |
| Hit areas on a phone | 991 fails | Pass |
| Type sizes | 31 fails | Pass |
| Cut-off text, sideways scrolling, console errors, reduced motion | - | Pass |
| Dragging and sliding | - | Dragging holds 16.8 ms a frame. Sliding the guest number is 16.7 ms, or 33 ms when the machine is busy |
| Press to next paint | 204 ms on Home | Changing page takes 130 to 360 ms on a busy machine, 75 to 200 ms on a quieter one. **Misses 100 ms**, worst on Seal. Changing the tool on Home passes |

**The scan changed between rounds 1 and 2**, so part of the fall in fails is the ruler. It no longer counts type drawn on the envelope, it treats a whole table row as the target when a name in it is small, and it leaves 700 ms between page presses. The rest came from fixes.

## What each round found

- **Round 1.** Movement hid what changed, phones were an afterthought, seals looked cut out and glued on.
- **Round 2.** A room change was lost once it was sent, publishing could not be undone, small seals lit differently from large ones, automatic layouts were lopsided.
- **Round 3.** Nothing checked a room before it was sent, the final number led nowhere, tables jumped when their shape changed.
- **Round 4.** The second half of a double press reached the page behind, setting a couple's room out again renumbered their tables, a couple had no undo or warning, and a fourth layout broke Rooms on a laptop. All fixed since.

`node check.mjs` now runs 122 checks. The final number, sent by the couple, was added after round 4 and has not been marked.

## Not tested

- Seals drawn live by Claude on the hosted page.
- A real phone. Phone sizes and touch were tested in a desktop browser.
- People who run a venue. Every reviewer so far has been an AI playing the part.
