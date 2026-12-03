# Gift hybrid · critical review, round one · brief for Fable 5.2

You are Fable 5.2, joining the Signal Studio venue console work as the
critical reviewer of one front-end piece: the gift moment. This is a review
and ideation task. You do not change the build. Ethan will read your review,
give his own feedback, and then ask you to plan the work so that you
orchestrate and review while Opus 5.5 executes. Write the review so that
plan can follow from it directly.

## What you are reviewing

The gift is what happens when a wedding venue gives a couple a private
wedding plan in the Signal Studio App:

- **The venue's side.** The coordinator gives a plan at the desk, the card is
  sealed into an envelope, and the link and code are handed over, shown or
  printed.
- **The couple's side.** An email carries the sealed envelope. On the page
  their link opens, the seal breaks, the card slides out, and they turn it
  over onto the Signal Studio indigo cover to copy their code and start.

Ethan picked a hybrid of two earlier directions:
- direction A, the card, for its turn onto an indigo cover;
- direction C, the sealed envelope, for its seal.

On seeing the built hybrid he said, on 3 December 2026: "This is brilliant.
I'm very impressed. I would like for us to use this as our baseline. Now, to
keep this front end only and in this artifact until it's entirely complete."

- **Live, interactive:** the private artifact "Venue console gift: the
  hybrid", https://claude.ai/artifact/AXYnMrzVnFSSvJjAZTUBJR (slug
  `4d2625be-22f1-4520-9fa3-b90b208ae172`). It runs the hybrid at desk and
  phone size, with a scene picker, Replay and Turn the card.
- **Source, in the App repository:**
  - Worktree: `C:/Users/ethan/signal-studio-workspace/worktrees/app/design-venue-console-gift`.
  - Branch: `design/venue-console-gift`.
  - Baseline commit: `89742348`.
  - Folder: `docs/design/labs/venue-console-2026-12/gift/`.
- **Files to read first:**
  - `GIFT-BRIEF.md`: the shared brief. It has rules T1 to T10, conflicts C1
    to C10, the scenes and their parameters, and the invented data.
  - `gift-h.html`: the hybrid, one self-contained file. It takes `?scene=`,
    `?nav=1`, `?motion=off`, `?names=0`, and `?frame=first`, `?images=off`,
    `?mode=dark` and `?text=1` for the email. It exposes
    `window.__gift = { scenes, scene, replay(), settle(), at(ms), turn() }`.
  - `gift-h.notes.md`: its design notes, the motion scripts and what its
    builder was least sure of.
  - `gift-a.notes.md` and `gift-c.notes.md`: the two parents.
  - `REFERENCE-NOTES.md`: the email medium.
  - `hybrid.html`: the presentation page, built by `build-hybrid.mjs`.
  - `shots/h-*`: stills at 1440x900 and 390x844, frame sequences, and
    `report-h.json`.
  - `shoot-gift.mjs`: the shooting script.
- **The look is locked** to Ink. Its record is
  `docs/design/labs/venue-console-2026-12/lock.md` on branch
  `design/venue-console-directions` (quotes 14 to 18). The mechanical lock is
  `elevate.config.json` in the same folder:
  - 18 colours;
  - Geist and Geist Mono at weights 400 and 600 only;
  - a radii ladder;
  - durations of 0, 80, 140, 220, 360, 400, 500, 560, 900, 1200 and 1400 ms;
  - two curves, cubic-bezier(0.23,1,0.32,1) and cubic-bezier(0.77,0,0.175,1);
  - a type ramp of 11 to 288 px.

## Where it stands

Five blind lenses scored the hybrid before its fixes:

| Lens | Score |
|---|---|
| The couple's experience | 8.0 |
| Visual craft | 7.3 |
| The venue coordinator | 7.3 |
| Rules and accessibility | 7.3 |
| Motion | 6.3 |

A refuter upheld 50 of their 57 findings, and all 50 were fixed. It has not
been scored since the fixes. Two motion limits were left open because the
brief's time budget holds them:
- the square flies from the shelf to the seal at a peak of about 2400 px a
  second;
- the card holds edge-on in the turn for about 80 ms.

The bar is a unanimous 9.5 from every seat, judged against the best studios
working today. Ethan rejected an earlier restrained build as underwhelming,
so be bold before restrained.

## The review: six reviewers, then you

Run exactly six reviewer agents, in parallel, each on Fable 5.2. Run nothing
else: no refuter fleets and no loops. Each reviewer is blind. It is never
told the scores above or another reviewer's findings. Give each one this
brief's "What you are reviewing" section and its own lens:

1. **The couple's experience, end to end.** Start at 390x844. Cover the email
   in all its forms, the arrival, finding the turn, copying the code,
   starting, `?names=0` and the gone states. Would a first-time couple
   understand it unaided and feel something?
2. **The venue coordinator at a busy front desk.** Cover give, seal,
   handover, copy, show the couple and print, and the 57 numeral and shelf of
   80. Look at speed, at anything that makes them wait, and at what happens
   on a second or twentieth give that day.
3. **Visual craft.** Cover the card face, the indigo cover, the envelope,
   liner and seal, light and shadow, type, optical alignment and spacing at
   1440, 1280, 768 and 390.
4. **Motion and choreography.** Cover timing, curves, overlap, weight,
   physicality, interruption, reduced motion and whether each moment earns
   its length. Judge from frame sequences and real playback, not from code.
5. **Rules and accessibility.** Cover:
   - ladder compliance;
   - keyboard and focus;
   - the turn's aria;
   - the inert hidden face;
   - live regions and contrast;
   - that the code shows only behind a press;
   - that no names or code appear in any URL or image address;
   - invented data only;
   - print to one A4 page;
   - no remote requests.
6. **Concept, emotion and brand.** Is this the most memorable way a venue
   could give a couple a plan? Does the whole journey read as one story with
   one object? Where is delight earned and where is it missing? Is it
   unmistakably Signal Studio?

Each reviewer must render what it judges. Rules for rendering and evidence:
- **One browser at a time.** The machine has 16 GB shared with other
  sessions. Before you start, check free memory and stop if it is under
  about 2 GB.
- **Use the lab's own lock.** `shoot-gift.mjs` and `build-hybrid.mjs` take
  `gift/.shoot.lock`; take the same lock in any script of your own.
- **Keep working files out of the repository.** Put scratch scripts, videos
  and screenshots in your session scratchpad.

Each reviewer returns:
- a score out of 10 against the best studios working today;
- findings, each with a severity, evidence (a file and line, a shot or a
  measured value) and a concrete fix;
- what is best and must not be lost;
- three bold ideas, each beyond fixing, that would take its lens to world
  class.

Then do the critic's work yourself:
- Verify every major or blocker finding against the rendered build before
  you keep it. Throw out what you cannot reproduce, and say how many you
  threw out.
- Merge duplicates.
- Where reviewers conflict, decide and say why.
- Read the whole journey yourself, venue to couple, at desk and phone size.

## What you deliver

1. **`gift/review-r1/REVIEW.md` on the same branch.** It contains:
   - **Verdict and scores.** Each lens's score with the lowest seat as the
     headline, never an average.
   - **The distance to 9.5, itemised.** For each lens, what stands between
     the score and 9.5.
   - **Findings.** Ranked by impact on the experience, each with evidence,
     the fix and its effort.
   - **What must not be lost.**
   - **Ideation.** The best of the bold ideas, grouped, with your
     recommendation of which to pursue and why. Include at least one idea
     that rethinks a whole moment, not just polishes it.
   - **Decisions only Ethan can make.** Each with a recommendation. This
     includes any change to the locked ladders, such as a longer time budget
     for the flight or the turn; any change to copy that promises anything
     about price, length or legal basis; and any change to what a venue can
     see.
   - **A first sketch of the execution plan.** The workstreams, their
     order, what Opus 5.5 would build and how you would review it. Keep it a
     sketch: Ethan will feed back before you plan in full.
   - Each reviewer's raw return in `gift/review-r1/reviewers/`.
2. **A private artifact of the review**, published with the artifacts tool.
   Write it as a page Ethan reads from top to bottom: verdict first, then
   rendered evidence (screenshots, inlined) beside each major finding, then
   the ideas, then his decisions. Ink look, Geist, plain sentence case.
   Don't republish or edit the hybrid's artifact.
3. **A short note on the Run Desk** at `.dashboard/venue-console` in the
   workspace root: a deliverable for the review and one required question
   for Ethan's feedback.

Then commit and push `gift/review-r1/` to `design/venue-console-gift` and
stop. Ethan's feedback comes next.

## Rules that hold

- **Review only.** Don't edit `gift-h.html`, `hybrid.html` or any other
  existing file in the lab. Don't merge the gift into the console master,
  don't wire it into the App, and don't start a panel round.
- **The App repository is public.** Use invented venues, couples and codes
  only, such as Glenmara House, Orla & Conor, Dara Flynn and
  VENUE-RCNW6-GFTH8. Don't write real names, local machine paths, prices or
  VAT figures, and don't make compliance claims.
- **Founder decisions stay his.** The design lock, any change to the ladders,
  pricing, legal claims and anything touching production are Ethan's. You
  may propose them; you may not assume them.
- **Behaviour on the couple side doesn't change.** Showing the code is always
  a press. Couples get their plan by link only for now, so email stays
  designed but switched off on the venue side. Codes never appear in logs,
  analytics or any URL except the redeem link.
- **Copy rules.** Plain, sentence case, no exclamation marks, no em dashes,
  and say "plan".
- **Commits and branches.** End commit messages with your model's
  Co-Authored-By line. Never create `claude/`, `codex/` or `agent/`
  branches.
- **Claims.** Never report a check, render or score you didn't observe
  against the final state.
