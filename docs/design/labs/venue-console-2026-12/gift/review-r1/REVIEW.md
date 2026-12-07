# Gift hybrid · critical review, round one

Reviewed: `gift-h.html` at baseline `89742348`, branch `design/venue-console-gift`.
Reviewer and critic: Fable 5.2. Date: 3 December 2026.
This is a review. Nothing in the build, the presentation page or the lab was changed.
The same review as a page with the rendered evidence beside each finding (private):
https://claude.ai/artifact/Tk4RE7swGYc5DbsUAJNzAS

## 1. Verdict

**The lowest seat is 6.5: the couple's experience.** The gate is a unanimous 9.5, so the
hybrid is three points short at its weakest seat and about two at its strongest.

It is the right direction and a strong baseline. The idea is good enough to be worth the
distance: one square leaves the venue's year, seals an envelope, and a couple opens it.
The venue's desk moment already shows what the finished piece could feel like. The
couple's phone, which is where almost every real couple will meet it, is the weakest
place in the journey, and that is why the headline is low.

| Seat | Reviewer's score | My read after verifying | Why I moved it |
|---|---|---|---|
| The couple's experience | 6.5 | **6.5** | Holds. Every major claim reproduced. |
| Motion and choreography | 6.8 | 6.8 | Holds. One sub-claim dropped, none of the large ones. |
| Concept, emotion and brand | 7.0 | 7.0 | Holds. |
| The venue coordinator | 7.1 | 7.0 | The mistake path is weaker than scored: a typed duplicate, a single name and a dropped date all go through. |
| Visual craft | 7.2 | 7.0 | The cover's centrepiece measures lower than reported: 1.01 to 1 between the mark and its tile. |
| Rules and accessibility | 7.8 | 7.5 | Its two layout majors break the main action on a real phone, and the present gate saw neither. |

These are lower than the scores taken before the last round of fixes (8.0, 7.3, 7.3, 7.3,
6.3). The build did not get worse. This panel tested harder: a real phone's visible
area in place of a full 844 px frame, real taps during playback, the second give of
the day, typed mistakes, and the whole journey from a texted link to the last frame.
A panel that only rises is not looking hard enough.

### How the review was run

- Six blind reviewers on Fable 5.2, one per lens, in parallel. None saw the earlier
  scores or another reviewer's findings. Nothing else was run: no refuters, no loops.
- They returned 4 blockers, 42 majors and 40 minors, and 18 ideas.
- I then checked all 46 blockers and majors against the rendered build myself, in one
  browser under the lab's lock, by measurement and by frame.
  - **40 reproduced as written.**
  - **5 hold with a claim corrected** (section 4 says which).
  - **1 thrown out** as a finding: it describes what a server may know before
    sign-in, which a front-end file cannot show. It is carried as a decision in
    section 7.
  - Three sub-claims inside kept findings did not reproduce and are dropped: ghosting
    in the reduced-motion turn, a date being dropped with no hint at all, and a seat
    position at 768 wide.
- After merging duplicates, the 45 kept findings are **32 distinct problems**.
- The 40 minors were read, not individually verified. They are carried into the plan
  as one sweep, and the widened gate in section 8 is what will hold them.

Evidence: frames in `evidence/`, numbers in `evidence/measures.json`, each reviewer's
full return in `reviewers/`.

## 2. The distance to 9.5, itemised

### The couple's experience · 6.5, three points short

1. **The phone has to be true, about 1.0.** The page is laid out to a full 844 px
   frame. In a phone browser's visible area the main action is cut by the fold, the
   opening covers the page's own words, and the dead end shows an empty envelope and
   nothing else.
2. **The couple has to do the opening, and the turn has to pay off, about 1.0.** They
   watch a 2.4 second clip that any touch cancels, then turn the card to find a code
   they do not need.
3. **The journey has to end somewhere, about 0.7.** The email and the page both say "Start your
   plan", the hand-off is a white rectangle, and the last frame is a placeholder.
4. **The first frame that really happens has to be designed, about 0.3.** Plans go by
   link only today, so the couple's first sight is a bare link in a text message.

### Motion and choreography · 6.8, 2.7 short

1. **Speed and weight, about 1.0.** The envelope's rise peaks at 4,595 px a second and
   the square's flight at 2,767. Large moves read as wipes.
2. **The couple's hero beat, about 0.8.** The flap goes from shut to past upright in
   84 ms. The break is not seen.
3. **The turn and the hand-off, about 0.5.** The turn's speed drops and jumps twice
   near edge-on, and its first 150 ms moves 5 degrees. Start is a flat white sheet.
4. **Phone and reduced motion, about 0.4.** The phone mint has no flight at all, and
   reduced motion shows a card with no envelope and no story.

### Concept, emotion and brand · 7.0, 2.5 short

1. **Agency, about 0.8.** The couple never open their own envelope.
2. **Meaning, about 0.6.** The seal carries the couple's ampersand and the page tears
   it in two. The best idea, one square of the venue's year, is never told to the
   couple.
3. **Payoff, about 0.4.** The turn has no reason in the happy path.
4. **One object, about 0.3.** The venue un-seals its own gift at handover, print drops
   the envelope and the seal, and a whole seal reappears on the sign-up page.
5. **Beginning and end, about 0.4.** The texted link and the last frame are undesigned.

### The venue coordinator · 7.0, 2.5 short

1. **The mistake path, about 1.0.** No way to fix a name or take a plan back at the
   moment of giving, a date that is not understood is quietly left off, no check for
   a couple already in the register, and one name alone makes "A&".
2. **Closure and repetition, about 0.6.** The handover page has no finish, and a
   second give shows the first give's numbers.
3. **The other three ways to hand over, about 0.5.** Nothing to paste into a text, no
   address to read out on a call, and a print that needs scissors.
4. **Narrower screens, about 0.4.** Below desktop width the square, the shelf and the
   numeral fall below the fold, so the story Dara is shown has no visible cause.

### Visual craft · 7.0, 2.5 short

1. **The cover needs an idea, about 0.8.** Its centre is a mark at 1.01 to 1 on a
   tile at 1.23 to 1, and its order is wordmark 38, code 28, names 17.
2. **Material truth, about 0.7.** The envelope is a diagram and the seal is drawn like
   an app icon.
3. **Crisp and composed, about 0.6.** The settled cover rests under a 3D transform
   with a 352.66 px face, and the phone hero has 5 px between the words and the card.
4. **Light and the small optical misses, about 0.4.**

### Rules and accessibility · 7.5, 2.0 short

1. **One functional defect, about 0.5.** A dead tap zone over "Give another" on the
   phone mint.
2. **Two layout failures, about 0.8.** The main action is below a real phone's fold,
   and the cover clips its text under the standard text-spacing test.
3. **About a dozen small rule misses, about 0.4.**
4. **The gate itself, about 0.3.** The present checks cannot see hit-testing, text
   spacing or a real viewport, which is why these passed.

## 3. What must not be lost

Fixing this build carelessly could cost more than it gains. These are the parts the
plan must protect, and the gate should assert the measurable ones.

1. **Contact as the cause of everything in the mint.** The seal lands, the envelope
   gives, the ring closes on the next square, 57 rolls to 56 and the register writes
   its line, all inside 400 ms. This is the proof of the idea.
2. **The card front.** The O&C monogram with the indigo ampersand, the blind plate,
   five lines that start within a pixel of each other, and its no-names form.
3. **The painted indigo edge.** A 4 px sliver under white stock that promises the
   cover before the card turns.
4. **The turn as a real 3D turn onto indigo**, with a second press that reverses it.
5. **The colour story.** White outside, indigo inside, and indigo nowhere else.
6. **The liner as the venue's year**, 80 squares with one lit. Untold today, and the
   raw material for the best ideas in section 6.
7. **Nothing makes the venue wait.** Every control is live from the first frame.
8. **The plain, honest words.** "The link is theirs to open. Opened here, it would
   start the plan on your own account." The privacy sentence. The dead ends.
9. **"Show to the couple".** The sealed envelope beside the code under "this plan is
   yours" is the warmest sentence in the journey.
10. **The discipline underneath.** Every colour, size, radius and time on the ladders;
    no remote requests; code never in the page before the press; reduced motion as
    opacity only; a turn with a complete keyboard and screen-reader contract; print to
    one A4 page; a true QR code.
11. **The desk-size couple page**, where one lit card sits in a dark room and the
    arrival never touches the words.

## 4. Findings, ranked by impact on the experience

Effort: S is under an hour of building, M is about half a day, L is a day or more or
needs exploring first. Source ids point into `reviewers/`.

### The couple's side

| # | Finding | Evidence I measured | Fix | Effort |
|---|---|---|---|---|
| 1 | **Blocker. The page does not fit a real phone.** | At 390 by 664 the button sits at 642 to 690 and the page is 844 tall. At 375 by 553 it is wholly below the fold. `evidence/01`. (C-01, R03) | Lay the page out to the visible viewport, with the object sized from the height that is left. | M |
| 2 | **The couple never open the envelope, and any touch throws the opening away.** | A tap on the seal 450 ms in: the envelope is at opacity 0 and the card rests on its code side. `evidence/05`. (C-04, CN-01, MO-07) | Make the opening the couple's own act. See idea A and decision 1. Until then, only a press on a control should skip, and it should finish the move fast, never cut it. | L |
| 3 | **Blocker. The seal's break cannot be seen.** | The flap first moves at 770 ms and is past 96 degrees at 854. At 820 the seal is already a squashed half. `evidence/04`. (MO-01) | Give the break 300 to 400 ms inside the same total. Let the halves part before the flap moves. | M |
| 4 | **The opening collides with the page's own words.** | On a phone the flap's point sits at 134 from 400 ms, inside the sub line (about 131 to 179). At 1,720 the card crosses "together" and a liner triangle is left behind. `evidence/02`, `evidence/03`. (C-03, MO-06, CR-05, CN-08) | The envelope owns the screen first and the words come after it. Clear the stray flap. | M |
| 5 | **The dead end's first screen is an empty envelope.** | At 390 by 664 the heading starts at 660. `evidence/06`. (C-02) | Words first, a small envelope second. | S |
| 6 | **The turn pays off with admin.** | The hint reads "Your code is on the back. Turn the card over to see it." The cover reads "Keep it to type in later, in Settings under Access code." (C-05, CN-04) | Give the back something worth turning for. See idea C. The code becomes a spare key at the foot. | L |
| 7 | **The journey has no ending.** | The email and the page share the label "Start your plan". 367 ms after the press the page is a flat white rectangle, at 570 it is blank, and it lands on a stand-in with a whole seal on it. `evidence/07` to `09`. (C-07, MO-08, CN-07) | One start. Keep the sheet a sheet until it leaves. Draw the last frame: the card inside their plan. See idea B. | L |
| 8 | **The seal means the wrong thing when it breaks.** | The seal carries the ampersand, the page splits it, and the cover's centre is a cracked ampersand at 1.01 to 1 on its tile. `evidence/10`. (CN-02, CR-01) | The seal is the venue's square and it lifts off whole. The ampersand belongs to the card. Decision 2. | M |
| 9 | **The best idea is never told to the couple.** | No line on the couple's page, cover or email says the plan is one of the venue's own. (CN-03) | One sentence without numbers, and the liner's lit square made legible. | S |
| 10 | **The first frame that happens today is undesigned.** | Handover copies a bare link or a bare code. No message to paste and no preview. `evidence/13`. (V6, CN-06) | "Copy a message" with one warm sentence and the link. Design the preview a messaging app shows, with no names in it. | M |
| 11 | **The email's envelope is not a link and barely moves at phone size.** | The image has no link. At 390 the seal is 36 px and travels 6 px. Flap type is under 9 px. `evidence/16`. (C-06) | Make the image the link, draw it phone-first, and give it one beat a thumb-sized screen can see. | M |
| 12 | **Reduced motion tells none of the story.** | With motion off the envelope is at opacity 0 by 40 ms. Three 220 ms fades only. (MO-09, narrowed: no ghosting found) | Tell it in three stills with cross-fades: sealed, opened, card. | M |
| 13 | **First-time questions go unanswered.** | The page says what it is and how long it runs. It does not say whether it costs anything or what happens at the end. (C-09, narrowed: length is stated) | One line each, once the founder settles the wording. Decision 5. | S |

### The venue's side

| # | Finding | Evidence I measured | Fix | Effort |
|---|---|---|---|---|
| 14 | **Blocker. A dead tap zone on the phone mint.** | 6 of 10 points across "Give another" at 390 hit the hidden card's liner, which keeps pointer events. `evidence/11`. (R01) | One line: no pointer events on the hidden card. | S |
| 15 | **Blocker. Large moves snap.** | The envelope's rise peaks at 4,595 px a second. The fall was not measured by me and is reported at 4,880. (MO-02) | 900 on the ladder for large objects, a shorter travel, or both. | M |
| 16 | **The square's flight cannot be followed.** | It rests 280 to 450 ms, then peaks at 2,767 px a second at 701 ms and is home by about 950. `evidence/17`. (MO-03) | Take off earlier and fly longer inside the same contact time. | M |
| 17 | **No way to fix a mistake at the moment of giving.** | After sealing, the only controls are "Show the link and code" and "Give another". (V1) | "Change their names" and "Take it back" while the plan is not started. | M |
| 18 | **A couple already in the register can be given a second plan.** | The form holds no check. The reviewer's typed duplicate went through, and the source has no duplicate logic. (V3) | A quiet line: "Clodagh & Marcus already have a plan from you." | S |
| 19 | **A date that is not understood is quietly left off.** | "10/6/28" shows "Write it like 10 June 2028." in the normal grey, the field is not marked, and Enter seals the card without the date. "10 June 2019" is accepted. (V2, narrowed: there is a hint) | Read common forms. Mark the field. Question a date in the past. | S |
| 20 | **One name alone makes "A&".** | Typed "Aoife": the card reads A&. `evidence/14`. (V10) | A single-name form for the monogram. | S |
| 21 | **Handover has no finish.** | Controls are Copy code, Copy link, Show to the couple and Print the card. The page notes each showing. Nothing says it was handed over and nothing leads on. `evidence/13`. (V4, narrowed) | "Done" that returns to the register with the plan marked handed over, and "Give another". | S |
| 22 | **The venue un-seals its own gift.** | On "Show the link and code" the envelope is gone and the bare indigo cover is shown. `evidence/13`. (CN-05) | The envelope stays sealed. The venue sees the back of the card through a different act, such as lifting it part way. | M |
| 23 | **The second give shows the first give's numbers.** | After a give, "Give another" still reads "Plan 24 of 80" and "56 will be left" beside "57 plans left". (V5) | Carry the count through the session. | S |
| 24 | **A call and a typed code have no address.** | The view turned to the couple holds no web address. The scan code is 216 px in a 240 tile. `evidence/19`. (V7) | A line to read out, and the short address under the code. | S |
| 25 | **Print needs scissors and drops the idea.** | "Cut on the four corner marks", then fold. One A4 page, no envelope and no seal. `evidence/15`. (V8, CN-09) | A no-cut fold that is its own envelope, with the seal printed at the closing edge. See idea D. | L |
| 26 | **Below desktop width the story loses its cause.** | At 1024 by 768 the seat is at 902 and the numeral at 694, cut by the fold. At 390 the seat is at 837 of 844, and the code skips the flight when the seat is off screen. `evidence/12`. (V9, MO-05, narrowed: at 768 by 1024 the seat is on screen) | Keep a compact shelf beside the envelope so the square always has a seat in view. | M |

### The object and its craft

| # | Finding | Evidence I measured | Fix | Effort |
|---|---|---|---|---|
| 27 | **The cover's order is inverted.** | Wordmark 38 px, code 28, names 17. It reads as the back of a gift card. (CR-02) | Their names are the title. The wordmark is the imprint. The code is a bookplate. | M |
| 28 | **The turn stutters near edge-on.** | 780 degrees a second at 380 ms, 250 at 400, 210 at 480, then 670 at 500. The first 150 ms turn 5 degrees. (MO-04) | One continuous curve through the crossing, and a first frame that moves. | M |
| 29 | **The envelope is a diagram.** | No seams when sealed, a flap whose top corners are points over a body with 6 px corners. `evidence/06`. (CR-04) | One construction for every state: seams, a throat, an edge. | M |
| 30 | **The seal is drawn like an app icon.** | Rounded tile, inner stroke, centred glyph. `evidence/09`, `evidence/12`. (CR-06) | A pressed thing with one light from the top left. Its place and size are right. | M |
| 31 | **The settled cover is soft at normal density.** | The back face rests under a 3D matrix with a 352.66 px box. (CR-03) | Drop the 3D transform at rest and snap to whole pixels. | S |
| 32 | **The cover clips under the text-spacing test.** | At 390 its content needs 459 px in a 418 px face. `evidence/20`. (R02) | Let the card grow on its own proportion when the reader's settings need room. | M |

### The minors

Forty, read and not individually verified. They include a 940 ms phone mint against a
900 limit, a 4.41 to 1 label, a 37 px tap target, a shadow animated in a keyframe, a
stale digit left for screen readers, a leaving page that stays live, missing
landmarks, monogram hang and kerning, a register count that does not move, and a
caption that says "the ringed square" when two are ringed. They go into one sweep
workstream, and each class gets an assertion in the gate.

## 5. Where the reviewers disagreed, and what I decided

1. **Is the broken seal a strength or a mistake?** The couple's reviewer praised the
   seal as one idea carried through, whole then broken. The concept reviewer called
   tearing the couple's ampersand the wrong symbol. **Concept is right.** A wedding
   gift should not open by splitting the mark that stands for the two of them. Keep
   the seal's shape, size and place, which are the parts the founder chose. Change
   what it does: it lifts off whole.
2. **Is interruption correct or a trap?** The rules reviewer measured it working as
   written: everything lands within 60 ms of any key, wheel or press. The motion and
   couple reviewers showed that the same rule deletes the couple's one moment.
   **Both are right, on different sides.** Keep the instant cut for the venue, who
   must never be held. On the couple's side, only a press on a control skips, and it
   plays the rest quickly.
3. **Should light move with the turn?** The craft reviewer proposed a highlight tied
   to the card's angle. The brief bans any moving sheen. **The rule stands.** A floor,
   a contact shadow and bolder still light are enough.
4. **Does the time budget need to change?** The motion reviewer shows the fixes fit
   inside the present limits by starting moves earlier and using 900 for large
   objects, which is already on the ladder. **No change to the ladders is needed.**
   Only the rule that the couple's arrival plays by itself changes, and that is the
   founder's call.
5. **Email or text first?** The couple's reviewer spent most on the email. Email is
   switched off and plans go by link. **The texted link comes first.** The email is
   polished last.

## 6. Ideas

Eighteen ideas came back. Four reviewers, working blind, arrived at the same first
one, which is the strongest signal in the review.

### A. The couple break the seal · rethinks the whole arrival · pursue first

The envelope arrives sealed and waits. The seal is the control. A press breaks it,
the flap releases, the liner holds for a beat and the card rises. The whole screen
belongs to the envelope until then, and the words come after. A plain "Open it"
button and the Enter key do the same. It opens by itself after a few idle seconds
and under reduced motion. "Start your plan" stays live throughout.

Why: it turns a clip they watch into something they did. It also removes three
findings at once: the opening that any touch cancels, the collision with the words,
and the break that cannot be seen, because the break now happens under their thumb.
It needs decision 1.

### B. One square, all the way · rethinks the ending · pursue

The square leaves the venue's shelf and seals the envelope. When the couple open it,
it lifts off whole and stays with the card. After sign-up it lands as the first mark
in their own plan. On the venue's side, their square fills and the register line
turns to "Started". One shape, the full stop of the wordmark, carries the story
across both accounts and gives each side an ending.

In this front-end piece that means three new frames: the seal travelling with the
card, a stand-in for the first screen inside the plan, and the venue's square
filling. The venue already sees plan state and the day a plan starts, so the filled
square shows nothing new. Whether it fills live at the desk is decision 6.

### C. A back worth turning for · rethinks the cover · pursue the first half now

Two ideas, one with no new scope and one with.

- **The cover is the cover of their plan.** Their names are the title. The ground is
  the liner at full scale: the year's squares pressed across the back and bleeding
  off the edges, with their one square in white. The wordmark is the imprint and the
  code sits in a small bookplate. Turning the card answers a question: this square is
  yours. It needs no new data and fixes findings 6, 8, 9 and 27 together.
- **A line from the desk.** The coordinator adds one short line, or picks a house
  line, and that is what the couple find on the back. This is the idea a couple
  would screenshot. It is new product scope and puts words written by a venue in
  front of a couple, so it is decision 4.

### D. The paper is the envelope · pursue

Print becomes a fold with no scissors: one A4 sheet folded twice, with the seal's
square printed across the closing edge. The couple open the paper as they open the
screen. It needs test prints on ordinary office printers before it is trusted.

### E. A throw the eye can follow, and one wave from the landing · pursue in part

Take the flight's time from the dead hold before it, so the square is in the air
while the envelope forms. At contact, order the effects by distance from the seal:
the envelope gives, the nearest squares nudge, the ring moves, the numeral rolls,
the register writes. I would leave out the tumble and the ghost trail. The contact
beat is already the best thing in the piece and should stay clean.

### F. One unbroken take · adopt as a rule for every boundary

The last frame of each surface is the first frame of the next, at the same scale and
place: text message to page, email to page, page to plan. Today the object is
proven inside each scene and dropped at every boundary.

### G. A gate that sees what people touch · do this before anything else

One check that runs in a single short pass and fails on any miss: a hit-map of every
control at every size, real phone viewports, the text-spacing test, a collision test
between the object and the words at each sampled time, the length of the break on
screen, peak speeds of the large moves, the page count of the print, and the QR
against an independent encoder. Every finding in this review sits where the present
gate cannot see. This is also how I would review the builder's work without taking
its word.

### Later, or not now

- **Material truth and a room with a floor.** Seams, a throat and an edge on the
  envelope, a pressed seal, a faint floor and contact shadow, and the seal's blind
  impression left on the card's face. Pursue inside the craft workstream, still light
  only.
- **An engraved finish.** The object drawn in line and type for forced colours,
  greyscale print and images off. Worth doing after the core is right.
- **The square fills while they are still at the desk.** A lovely beat. It needs a
  live status and touches what a venue sees in the moment. Decision 6.
- **Give a run.** Several couples at once after an open day. It is new scope and
  multiplies the mistake path, which is the venue side's weakest part. Park it.

## 7. Decisions only the founder can make

1. **May the couple open the envelope themselves?** This replaces the arrival that
   plays by itself within 2.4 seconds. *Recommendation: yes.* The seal is the
   control, it opens by itself after about four idle seconds and under reduced
   motion, and "Start your plan" is live from the first frame. Four of six reviewers
   asked for this independently.
2. **May the seal lift off whole and stop being torn?** The seal from direction C was
   part of the pick. *Recommendation: yes.* Its shape, size and place stay. It
   becomes the venue's square, it is never split, and the ampersand stays on the
   card where it belongs.
3. **The time budgets.** *Recommendation: no change.* Venue moments stay at 1.4
   seconds or under and every time stays on the ladder. The only change is that the
   couple's opening is counted from their press. If decision 1 is no, I would ask
   for the break to take 300 to 400 ms inside the present 2.4 seconds.
4. **A line from the venue on the back of the card.** This is new scope: words a
   venue writes, stored and shown to a couple. *Recommendation: not as free text in
   this round.* Build the cover without it first. If the founder wants it, start with
   a short set of house lines signed with the coordinator's first name.
5. **Words about cost and length on the couple's page.** The page says "It runs 18
   months from the day you start it." and so does the printed card, where the brief
   allows it only on the page. Nothing says whether the couple pays. *Recommendation:*
   the founder writes or approves one sentence on cost, the length line stays once on
   the page, and the founder rules on whether paper may carry it too.
6. **What the venue sees when a plan starts.** *Recommendation: the square fills and
   the line reads "Started" with the day, as already allowed, on the venue's next
   visit.* Filling it live while the couple stand at the desk shows the moment, not
   the day, and that is a change to what a venue can see.
7. **May the couple's page know a plan is gone before sign-in?** The page already
   reads the venue's name before any account exists. If it may also read the plan's
   state, the dead end can replace the envelope before the ceremony plays for a plan
   that cannot be started. *Recommendation: yes, state only.* This is a server and
   privacy question and is recorded here for the console work, not built in this
   piece.
8. **A message for the venue to paste into a text.** One sentence naming the venue,
   plus the link, with no price or length in it. *Recommendation: yes*, with the
   founder approving the sentence, since it is words sent to couples.

The couple's names on the page before sign-in remain a proposal, as the brief
records. Nothing here assumes it is settled, and the link preview in idea F carries
no names either way.

## 8. First sketch of the execution plan

A sketch only. The founder's feedback comes before the full plan.

**Roles.** Opus 5.5 builds. Fable 5.2 writes each brief, reviews every result against
the rendered build at an exact commit, and decides what goes back. The founder picks
and locks.

**Rules that hold throughout.** The gift stays front end only, in its own artifact.
One writer at a time on `gift-h.html`. One browser at a time, under the lab's lock.
Explorations are separate files, never the baseline. Nothing is reported that was
not observed on the final state.

| Step | What Opus 5.5 builds | How I review it | Needs |
|---|---|---|---|
| 0. The gate | The widened check from idea G, written to fail today on the defects measured here. | It must reproduce my numbers in `evidence/measures.json` before any fix is made. | Nothing |
| 1. Truth on a phone, and the defects | Findings 1, 4, 5, 14, 18 to 21, 23, 24, 26, 31, 32 and the minors sweep. No design choices. | Gate green, then I read every scene at 390 by 664, 390 by 844, 1024 and 1440. | Nothing |
| 2. The opening, explored | Two or three versions of the couple's opening in separate files: press to open, press and hold, and the present arrival re-timed. | Rendered side by side for the founder, each judged blind by the couple and motion seats. | Decisions 1 and 2 |
| 3. Motion | The rise and fall, the flight, the turn, the start hand-off and the reduced-motion stills. Findings 3, 12, 15, 16, 28. | Frame sequences and real-time samples against the gate's speed and duration limits. | The pick from step 2 |
| 4. The object | The cover rebuilt, the envelope's construction, the seal's material, the light. Findings 6, 8, 9, 27, 29, 30. | Close-ups at 1x and 3x. The founder sees the cover before it is merged into the baseline, since it is the founder's favourite surface. | Decision 4 if wanted |
| 5. The ends of the journey | The text message and its preview, the last frame inside the plan, the venue's square filling, the handover that stays sealed, the correction path and the folded print. Findings 7, 10, 17, 22, 25. | The whole journey read as one take, boundary by boundary. Test prints for the fold. | Decisions 5, 6, 8 |
| 6. The email | Finding 11 and the email minors. It stays switched off. | The four email forms, at phone size first. | Nothing |

**Order.** Step 0 first. Steps 1 and 2 can run together because step 2 works in its
own files. Steps 3 to 6 follow in order on the baseline.

**Panels.** A full blind panel of the same six seats, each finding met by a refuter,
at two points only: after step 4 and at the end. Between them I review alone against
the gate. Scores are published as the lowest seat, and they are allowed to fall.

**The artifact.** The hybrid's own artifact is republished to the same address after
each verified step, never before I have checked the render.

**Endings.** Either a unanimous 9.5, or the distance itemised again. There is no
third.

## 9. The founder's answers, recorded as they arrive

| Decision | Answer, in the founder's words | What it sets | Recorded |
|---|---|---|---|
| 1. May the couple open the envelope themselves? | "Yes, they open it" | The couple open it. The arrival no longer plays by itself. | 3 December 2026, `lock.md` quote 19 (`0a0fbc28`) |
| 2 to 8 | "So we can go with your recommendations on everything." | Each as recommended in section 7. | 3 December 2026, `lock.md` quote 20 (`a7c6f8db`) |
| The go-ahead to build round two | "Now I want you to proceed and execute this at a world-class level from start to finish and report back only when you need me or once it's complete. Ideally, you shouldn't need me. You can act on your best recommendations." | Round two is built to `gift/plan-r2/PLAN.md` without stopping at the packs. Each pack item is settled on the orchestrator's recommendation and recorded as a delegated decision in `gift/plan-r2/DELEGATED.md`. The final lock stays the founder's. | 7 December 2026 |
| The scope cut to desktop | "Let's cut the phone stuff out of this. We don't need to do any of this at phone size. This is purely going to be desktop view." and "We don't need the 3 opening explorations side by side. Like we've locked in on what we want with the hybrid. We just need to optimize what we've locked in." | Round two is cut to four build passes and one panel at desktop sizes, in `gift/plan-r2/LEAN.md`. Phone and tablet work, the explorations and the packs are parked. The choices the packs held are delegated decisions in `gift/plan-r2/DELEGATED.md`. 7 December 2026 |
| The review before the panel | "I really don't like the email", "the seal, I think it looked better when we had the and in there", "there's a bunch of squares coming out of it, I don't like that at all", "the start page ... it's very basic. I don't like it", "I like the venue kind of experience a lot", "I click a button and it just plays through the whole sequence. For both the venue and the couple." | The seal carries the ampersand again (FD2 reversed). The cover loses its field of squares. The start page and the email are redesigned, the email in light mode with the founder's own footer. A playthrough of each side is added. In full in `../GIFT-BRIEF.md` section 17. | 7 December 2026 |
| The go-ahead for the blind panel | "Run the panel" | The panel may run. It runs after the notes above are built, so it scores the build the founder asked for. That order is a delegated decision. | 7 December 2026 |

What the recommendations leave with the founder, because they said so:

- one sentence on cost, which the founder writes or approves. Until then the build shows none;
- whether the printed card may carry the length line. Until then paper carries none;
- the sentence a venue pastes into a text. It is built as a proposal and waits for the founder's approval.

Still the founder's by the standing gates, and shown to the founder rendered before lock: the
pick between versions of the couple's opening, and the rebuilt cover before
it joins the baseline.

The founder then asked for a technical plan for Opus 5.5 to execute. It is in
`gift/plan-r2/`.
