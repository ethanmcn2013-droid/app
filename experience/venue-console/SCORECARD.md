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

| Line | Round 1 | Round 2 |
|---|---|---|
| Design | 7.4 | 8.3 |
| Delight | 6.2 | 8.2 |
| Intuitive use | 7.0 | 8.2 |
| Flow | 6.5 | 7.3 |
| Motion | 5.3 | 7.8 |
| Usefulness | 6.0 | 7.8 |
| The seal | - | 7.8 |
| **Lowest** | **5.3** | **7.3** |

Delight was marked by two reviewers each time (6.2 and 7.5, then 8.2 and 8.8). The lower one counts.

## Measured

| Measure | Round 1 | After round 2 fixes |
|---|---|---|
| Contrast | 11 fails | Pass |
| Hit areas on a phone | 991 fails | Pass |
| Type sizes | 31 fails | Pass |
| Cut-off text, sideways scrolling, console errors, reduced motion | - | Pass |
| Dragging and sliding | - | 16.7 ms a frame, pass |
| Press to next paint | 204 ms on Home | 90 to 210 ms. **Misses 100 ms**, worst on Seal |

**The scan changed between rounds 1 and 2**, so part of the fall in fails is the ruler. It no longer counts type drawn on the envelope, it treats a whole table row as the target when a name in it is small, and it leaves 700 ms between page presses. The rest came from fixes.

## What each round found

- **Round 1.** Movement hid what changed, phones were an afterthought, seals looked cut out and glued on.
- **Round 2.** A room change was lost once it was sent, publishing could not be undone, small seals lit differently from large ones, automatic layouts were lopsided.
