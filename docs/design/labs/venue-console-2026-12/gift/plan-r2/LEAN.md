# Round two, cut to desktop

Written 7 December 2026. This page replaces sections 5, 10, 11 and 12 of `PLAN.md` and wins wherever the two
differ. The specs in `specs/` stay as the design source; a builder reads them through the filter below.

## Why

The founder cut the scope on 7 December 2026. The words are in `../GIFT-BRIEF.md` section 16. In short: desktop
only, no phone work, no side-by-side explorations, improve the locked hybrid in place, get to a gift experience
with motion and design at the bar, front end only.

The first plan was about 24 build passes, a gate of 158 checks at nine sizes, four packs and two panels. That was
too much for one surface. This plan is four build passes and one panel.

## The filter every builder applies to a spec

- Build only what a person sees at 1440 by 900, 1280 by 800 and 1280 by 720.
- Skip anything that names a phone, a tablet, a width under 1024, a thumb, a tap, touch or the small-viewport unit.
- Skip every exploration file, compare page and pack. Build on `gift/gift-h.html` directly.
- Where a spec waits on a pack answer, take the row in `DELEGATED.md`.
- New sentences the founder has not seen are marked `data-proposal`.
- Do not break the page on a phone on purpose, and do not spend time on it.

## The passes

One writer at a time on `gift/gift-h.html`. Each pass is one Opus 5.5 build, one review by a fresh Fable 5.2
agent, and one fix round (a second only if a must-fix is still open). An accepted pass is a commit.

| Pass | What lands | Built from | Gate stage |
|---|---|---|---|
| A · the opening | The envelope arrives sealed and waits. A press anywhere on it opens it. The seal lifts whole and comes to rest on the card. One timeline from the press. "Start your plan" is live from the first frame. Reduced motion is three stills. Includes the seal and seat contract and the shared motion helpers | W2 (the baseline passes B1 and B2), W4 pass 0, W3 pass 0 | W2 |
| B · motion | The mint retimed so the eye can follow the square. The turn as one path that reverses from where it is. The hand-off at Start with no blank frame. The limits L1 to L6 met | W3 passes A and B | W3 |
| C · the object | The envelope drawn as one construction, the light, the card flat on whole pixels at rest, the cover of their plan | W4 passes 1 and 2 | W4-2 |
| D · the venue's flow and the ends | The give form catches a second give, a typed duplicate and a misread date. Corrections while a plan is not started. The handover keeps the envelope sealed and offers a message to copy. "Started" with the day on the next visit. In the email and the print, only the faults the review found at desktop | W5a, and the desktop findings of W5b | W5b |

**The founder reviews before the panel.** On 7 December the founder asked to see the finished build first: "Show me before you run the blind panel. Just pause once it's up to that stage." So after the four passes the artifact is rebuilt and shown, and the panel waits for the go-ahead.

After the four passes: one blind panel of six seats on the real file at desktop, each finding met by a refuter,
confirmed findings fixed, then the honest ending (gate met, or the distance itemised). The final lock is the
founder's.

## The gate

`gift/check-gift.mjs`, trimmed to desktop. It is an instrument and a ratchet, not a proof: a full run takes under
two minutes, a row that passed may not fail later, and the rows a pass owns go green in that pass. The reviewer's
eyes and the panel decide; the gate keeps them honest about numbers (speeds, durations, fit, the Ink lock, the
words).

## How a pass is reviewed

1. The diff against the start commit. Only the files in the brief.
2. `node gift/check-gift.mjs --stage=<stage>` from the lab folder. Nothing that passed before fails now.
3. Fresh frames at 1440 by 900 and 1280 by 720 of every state the pass touched, read by eye. For motion, frame
   strips at real speed.
4. The words: copy rules, `data-proposal` on anything new.
5. Accept and commit, or return with findings exact enough to fix without asking.

After acceptance: commit, push, and the private artifact is republished at the same link.

## Parked, said plainly

- Everything at phone and tablet size, including the first plan's W1. The known phone faults from the round one
  review are still there.
- The three versions of the opening, the cover exploration, the home exploration and the four packs.
- The message as it lands in a phone's thread, and the first screen inside the plan.
- Three checks that need a person and were never run: a hand check on real phones, the pasted message on real
  phones, and test prints on an office printer.
