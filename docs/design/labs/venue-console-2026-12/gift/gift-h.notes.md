# Gift H: the hybrid, A's card in C's envelope

`gift-h.html` · measured gate `audit-h/` · shots `shots/h-*`

## Thesis

The plan is a white keepsake card sealed in an envelope with one square from the venue's year. The venue makes it at the desk: the card writes itself as Dara types, the envelope rises around it, the flap swings shut, and the year's next square flies off the shelf and presses the envelope shut as an indigo seal. The couple break that seal, the card slides out, and when they turn it over its back is the Signal Studio indigo cover, where their code lives.

This follows the founder's hybrid request, recorded as lock quote 17: A's card and its turn, C's envelope and seal, with the turn landing on the indigo cover. A's corner seal on the card face is dropped. There is one seal, and it lives on the envelope.

## The object

There is one component, built natively at three sizes. Every size keeps the A-series proportion of 1.41.

| Size | Card | Envelope | Flap depth | Seal | Painted edge (rest / turning) |
|---|---|---|---|---|---|
| XL | 352 × 496 | 384 × 542 | 222 | 64 | 4 / 6 |
| M | 296 × 418 | 320 × 452 | 186 | 56 | 3 / 5 |
| S | 200 × 282 | 216 × 305 | 126 | 40 | 2 / 3 |

- **Card front** (A): white stock with a blind plate. "With warm wishes from Glenmara House", the monogram, the names, the date and the foot.
- **Card edges** (A): painted indigo. A sliver shows at rest under the card, so it reads as having a back. Face up, the cover's sliver is lit from below (#6366f1 into #4f46e5) under a 1 px dark line, so the thickness reads on both sides. The turning edge is deeper than the resting sliver so it reads edge-on.
- **Card back** is the indigo cover:
  - Ground: #4f46e5 to #4338ca at 158°, lit from the top left like the white face, with a lit top edge.
  - Top: the wordmark as the cover's title, then the front's own grammar: the label For over their names (the value), and "From Glenmara House" under them. With `?names=0` it reads From over Glenmara House.
  - Middle: an emblem, centred on the card's axis: the seal's blind impression (144, 104, 56), with no inner frame and the seal's break line carried across it. It is the mark the broken seal left.
  - Bottom: the label Your code with Copy code as a quiet text control on the same row, the code in mono on one line, exact and never regrouped, then the Settings sentence. Start your plan is the page's one solid action; nothing solid is printed on the cover.
- **Envelope**: white stock. A V flap printed GLENMARA HOUSE in mono, a body reading "For Orla & Conor · A private wedding plan" and the wordmark. The flap is lit a step brighter than the body and casts one soft strip of shadow along each edge, so the overlap reads by value. The liner is the year itself: the shelf's 80 squares in a 10 × 8 grid, tone on tone, with square 24 in white. Seen through the open flap the liner is upside down, so the first row sits at the hinge.
- **Seal** (C's scale): the shelf's square with a white ampersand, an inner hairline and a pressed rim, sitting in the paper on a tight contact shadow. It is drawn whole for the press and as two halves along a zigzag for the break, with a dark hairline on the break so the split reads at phone size.

The envelope parts are built in two layers. The outer part rises and falls; an inner hinge turns. The liner is the flap's inside, so its angle is always the flap's angle minus 180°.

## Moments

### Give

- The card writes itself live as the names are typed.
- A changed initial settles over 140 ms on the settle curve. Everything else updates instantly.
- The caption promises the envelope and the ringed square. Ringed squares appear on the shelf only; captions carry a short indigo dash.

### Mint

Everything on the mint and handover screens comes from what Dara typed: the headline, the live sentence, the register line ("No wedding date yet" when the date is empty), the envelope, the handover heading, the show view and the print kicker. The shoot checks this by typing "Clodagh & Marcus" with no date.

On the desk the moment is still by 1400 ms.

| ms | What happens |
|---|---|
| 0 | The words arrive (220). The envelope rises behind the card (560, travel), clipped at the object's foot, with its flap open at 115°. |
| 80 | The liner fades in (140). |
| 140 | A copy of square 24 lifts off the shelf, 1.15× and 6 px up (140), on its own wrapper so nothing masks the lift. |
| 220 | The flap swings shut, 115° to 0° (560, travel). Because it opens less and shuts while the envelope is still low, the liner's apex stays inside the panel in every frame. The flap's shadow strips arrive as it lands. |
| 280 | The seat lets go of its ring (140). |
| 420 | The square flies 560 on the travel curve along one parabola (a quadratic path sampled into keyframes, one curve for both axes), growing to 1.08× seal size, its shadow wide: it is above the paper. |
| 920 | The seal takes over at 1.08, still moving, and presses: 1.08 → 0.94 over 80 on travel (contact), then 0.94 → 1 over 140 on settle. The shadow drops to contact at the bottom of the press. |
| 1000 | Contact drives everything: the envelope gives (0.985, 80 in, 360 back), one ripple (400), the light warms, the ring closes on square 25 (360), 57 rolls to 56 and 23 to 24 (a full line under the mask, 220 travel), the legend and rail figures roll, and the register writes its line (360). |

On a phone the moment is still by 900 ms: rise 360, flap from 80 for 360, the flight only when its seat is on screen, hand-over at 460, contact at 540.

"Show the link and code" on mint is the press itself: it writes the record entry, turns the card and focuses Copy code. The sentence under it states the consequence first ("Showing them is noted in the plan's history"). Print is not offered on mint, so the code is never shown without the press.

### Handover

- The heading is "Hand it to Orla & Conor." at every size, under the kicker "Their plan · Not started". The crumb is "Plans / Orla & Conor" however it is reached.
- One press writes the record entry and paints the kit. The card turns over onto its cover (900, travel). The link and code land at 80, with a 360 fade staggered by 40. Copy is live at once.
- The notes are three plain lines. The last reads "Shown by Dara Flynn just now", and print carries the same line.
- "Show to the couple" opens C's view over the whole App: no rail, no counts, no other couple. Everything behind it is inert and hidden from assistive technology while it is open. It holds the sealed envelope beside a true QR code ("Scan this with your phone's camera to start it.") and the code. It is opaque from its first frame; only its contents arrive (400, travel). It closes in 220, and Escape returns focus to the button that opened it.

### Redeem

The arrival is still by 2400 ms. "Start your plan" and "Turn it over" are present and live from the first frame; only the words arrive over them. The page is never hidden while the type loads.

| ms | What happens |
|---|---|
| 0 | The envelope fades in (140) and rises 24 → 0 (560). The camera is held at 0.8, framing the open liner and the risen card so neither reaches the words. The words land by 400. |
| 400 | The seal lifts, as if a thumb is under it (220), and holds a beat. |
| 760 | It breaks. The flap springs open on the settle curve (560), so the break visibly releases it. The top half rides the flap and is gone as it passes upright, onto the paper's far side. The bottom half drops back onto the pocket (220). |
| 900 | The card slides up out of the pocket (560, travel). |
| 1320 | The envelope's words clear (140). |
| 1460 | The envelope falls away, opaque, below the stage's foot (360, travel): it leaves by geometry, so nothing ghosts. The camera comes in to 1 as the card returns to centre (560, travel). The light and glow come up. |
| 1800 | The card's edge lifts to −32° with a little depth (220, settle) and eases home (360, travel), showing the painted edge. The hint arrives (220). |

On a phone the purpose line leads: "One place for the two of you to plan the whole day, together." The 18-month line joins the privacy sentence, and the page fits 390 × 844 without a scroll.

### Flipped

- A real rotateY turn (900, travel). The angle is redistributed with keyframes (76° at 0.28, 104° at 0.72), so the card holds near edge-on for about 80 ms and the painted edges show. The card rises 12 px and grows 3% at the half. Its light narrows and its glow pinches as it goes edge-on.
- A press answers at once: the card gives to 0.985 in 80 on pointer down, so the slow start of the turn reads as weight.
- A second press mid-turn reverses from where it is.
- The hint changes at the edge-on crossing with a 140 cross-fade, so the words never disagree with the face. The live region still speaks at the press. On a fine pointer the front hint says "Turn the card over to see it"; on touch, "Tap the card".
- The control is a button with `aria-pressed` and a constant label, "Turn it over". The card itself is also pressable.
- The hidden face is `inert` and `aria-hidden`. The live region says which side shows.
- Copy code: the label becomes Copied at its kept width while a green check draws (220); the code is selected by a white wash drawn from the left (220). Both revert at 1400 with a 140 fade. Live region: "Code copied."

### Start

- C's card-becomes-the-page. At the press the words fade (140) and the card's face clears (140 at 80). A sheet of its paper grows to the whole page (560 travel from 140). The sign-up stand-in arrives at 700 (140).
- The stand-in's object is the seal resting on the foot of the card's paper, its painted edge under it, rather than a seal floating free.
- "Your plan is there when you are in. Add your partner from inside it."

### Gone

C's empty envelope, open, with nothing inside, at the M size everywhere. The flap lies back behind the pocket, foreshortened; the pocket's four folds meet where the seal was, and the mouth sits in a soft shadow. It arrives in 560 (opacity 140), and the words follow (360, from 80).
- **Withdrawn:** unsealed, with a plain grey liner.
- **Started:** the broken bottom half of the seal at the point where the folds meet, under the indigo liner.

## Verdicts

| Moment | Verdict | Why |
|---|---|---|
| Give | Restrained | The card answering each keystroke is the delight. |
| Mint | Animate | The venue's act visibly changes the object: card into envelope, square into seal. |
| Handover | Animate, once | The turn reveals the code. |
| Redeem | Animate | The opening is the couple's moment. |
| Flipped | Animate | The colour change is the point. |
| Start | Animate | Continuity into the App. |
| Gone | Restrained | A kind dead end does not perform. |
| Email | One press | |
| Print | One slide out of the slot | |

## Reduced forms

With reduced motion or `?motion=off`, every moment becomes an opacity fade of at most 220 ms, and the settled frames are identical.

- The turn is a WAAPI cross-fade between the faces in place (220). The hint swaps at its half.
- Any key except Tab, any press and any wheel lands the current moment. A turn reverses instead.
- Nothing loops.

## Motion engineering

Every animation goes through `A()` or `fade()`, which refuse a duration off the ladder. Where a moment needs two curves (a press that contacts on travel and rebounds on settle, an edge that lifts into a hold and eases home), it runs as two chained animations, the second with a forwards fill, so no backwards fill can mask an earlier beat. The email seal's press uses the same rule, so its first frame equals its last.

## Email

- Subject: "Glenmara House has given you a wedding plan" (43 characters).
- Preheader: "A private plan for your wedding, from Glenmara House. Start it whenever you are ready."
- No code appears in the subject, the preheader, the image or the first 120 characters of the plain text.
- The message opens on the image; the separate wordmark row is gone, which brings Start your plan inside the first screen at 390.
- The image is the flat sealed envelope M on an ink cell, with "From Glenmara House" set on the envelope at 17/24 so the venue survives the phone's 0.65 scale. The light behind it is four stepped rings wholly inside the cell, banded by design for a GIF.
  - Its first frame is complete.
  - The seal lifts (140), presses (580) and rings once (800). The last frame equals the first.
  - It is served as `cid:plan-envelope`, with no names or code in any URL.
- Dark, images-off (alt in white on ink) and plain-text variants are drawn.
- The button is "Start your plan", with `href` exactly the link, followed by "It opens app.signalstudio.ie." and one privacy sentence.
- On the venue side, email stays designed but disabled: "Email isn't switched on for Glenmara House."

## Print

- A's A4 fold spread at 352 × 496 per panel, with crop and fold marks.
- The back prints white, with an indigo 2 px frame, the wordmark, For over the names and From under them, a 132 px true QR code (34.9 mm, measured under print media) with the scan line under it, the Settings line and the code.
- The scene carries "Shown by Dara Flynn just now. The plan's history notes each time."
- The indigo cover is never printed solid. No solid ink area comes near 25%, and everything is at least 5 mm clear of the edges.
- It reads in black and white.

## Proposals

- **Names are a proposal.** `?names=0` gives "For the two of you" on the front, From Glenmara House on the cover, an empty monogram ampersand, and no names on the envelope body.
- **Titles never carry names or codes.** For example "Your wedding plan · Signal Studio" and "Print · Glenmara House".
- **The press on the given screen (P4).** Mint's primary action is the press.

## Departures, argued

1. **White envelope, not C's #1d1d20.** The judges found C's dark sealed envelope read as phishing art. A white envelope on ink keeps one lit object, matches the card's stock, and lets the indigo seal and liner be the only colour until the cover. The seal keeps C's scale and loses its gloss and bloom: it sits in the paper.
2. **The cover's middle is the seal's impression,** centred, frameless and crossed by the break line, so it reads as the mark the broken seal left and never as a chip or keycap.
3. **Start uses C's card-becomes-the-page.** The paper of the card the couple are holding becomes the App's page.
4. **Every register line reads "By hand".** This keeps it consistent with link-only.
5. **Handover keeps the bare card** (the critics' option b): the envelope stays the couple's to open, so the venue's copy of the card is shown without a seal, captioned "Their card. The code is on the back."
6. **Tablet couple pages use two columns with the M card,** so the arrival happens above the fold at 768 × 1024.

## Least sure

- **The flight's middle is fast.** The path is now one parabola on one curve, but the travel curve still peaks near 2400 px/s across the desk. A longer flight would break the 1400 budget.
- **The edge-on hold** is about 80 ms at 900. It reads in the sequence; at real speed a person should judge whether it wants more.
- **The email image ships as a GIF.** The Geist rendering in that GIF, and `cid:` handling in real clients, are untested.
- **Copy-code feedback is visual, plus the live region.** The selection wash is decoration only; it does not change the real text selection.
