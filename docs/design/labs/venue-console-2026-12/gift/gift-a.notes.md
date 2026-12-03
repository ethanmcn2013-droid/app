# Gift, direction A: the card

`gift-a.html`, cut from the Ink lock (c44f4918). Scenes by `?scene=`; `?nav=1` adds the lab bar and Replay.

## Thesis

The plan is a duplexed keepsake card: heavy white stock on the face, the plan's indigo on the back, its edges
painted indigo like fine stationery. It is made at the venue's desk out of one of the year's eighty squares, which
lifts off the shelf and lands on the card as its seal, and it turns over, with real weight, to show the way in.

## The object and why

A card is the one thing a venue already knows how to give: a place card, a menu, a thank-you card. Made precious
by stock, edge and seal rather than by finish, it reads as a keepsake at a wedding and never as something that
charges you. Its identity is five things, all of which survive flat fills, print and a 200 px miniature:

| Part | Front (paper) | Back (plan) |
|---|---|---|
| Stock | White, lit from top left by a gradient `#ffffff` to `#fafafa` to `#f4f4f5` (flat in email and print) | Indigo, `#4f46e5` to `#4338ca` |
| Edge | Painted indigo: four real 3D edge strips during the turn; at rest a `#4338ca` sliver shows below, as a thick card's edge does | the same edge |
| Plate | A blind impression inset 12 px from the edge (inset hairlines in ink and white at an alpha) | a white hairline at 22% |
| Seal | An indigo square at top right: the square that left the shelf. Ringed in the shelf's own "next" grammar before the plan is made, solid after | an outlined square in the same place, so the two faces register |
| Words | `WITH WARM WISHES FROM` / Glenmara House; the monogram (initials 128/112 with an indigo ampersand); their names; the wedding date in mono; "A private wedding plan" and the wordmark | For Orla & Conor / From Glenmara House; the code (couple and venue) or "Sealed" (before hand-over); app.signalstudio.ie and the wordmark |

- **Proportion.** Portrait 1.41, the A series (352 x 496, 296 x 418, 200 x 282; print 93 x 131 mm). Never 1.50 to
  1.70. No chip, no number layout, no network mark, no stripe, no sheen that moves.
- **Three sizes, built natively.** L at the desk counter, the couple's desk page and print; M on the couple's phone,
  the show view and the email; S on the venue's phone (the "about 200 wide" panel). Type steps down the ramp, never
  off it: the monogram falls 128, 96, 64, 38 when two wide initials will not fit; S says `FROM` where L says
  `WITH WARM WISHES FROM`.
- **Light.** One lit object in a dark room: a white pool at 10% behind it and an indigo bounce under it (C2, for the
  object only). The console chrome keeps SPEC 2 to 5.
- **The seal is the rhyme.** The square full stop of the wordmark, the shelf's squares and the card's seal are one
  shape, so the plan is visibly made from the venue's year.
- **The code lives on the back, and the back is sealed until hand-over.** In `give` and `mint` the back says
  "Sealed. It shows when you hand it over." The press in `handover` turns the card over to show it (C7, P4 not needed).

## Moments: motion script, verdict, reduced form

Curves: `ease` = cubic-bezier(0.23, 1, 0.32, 1); `travel` = cubic-bezier(0.77, 0, 0.175, 1). Every animation goes
through one helper that refuses a duration off the ladder. All moments are skippable: any key except Tab, any press,
any wheel lands them at once.

### `give`: the object writes itself. Restrained.
Typing writes the card in the same frame as the key (monogram, names, date, the back's "For ..."). A changed initial
settles 140 ease (opacity 0 to 1, 6 px up). Nothing else moves; the venue is typing and must not wait. The method
switch has hand-over chosen and email disabled with one sentence, so nothing travels.
Reduced: identical (typing is instant).

### `mint`: the gift. Animate. Still at 1340 (desk), 900 (phone).
| ms | What moves | From / to | Duration, curve |
|---|---|---|---|
| 0 | the words (kicker, "Made for Orla & Conor.", next steps) | 8 px down, transparent / in place | 220 ease |
| 140 | square 24 lifts out of the shelf as the plan's indigo | scale 0.6, transparent / 1.12, 6 px up | 140 ease |
| 280 | its flight to the card's seal: x leaves sideways first, y carries it up, so it arcs across the card's face and never crosses the numeral | the seat / the seal | 560 (x ease, y travel) |
| 280 | the seat it left: the ring lets go, the given outline draws | | 140 ease |
| 360 | the ring closes on square 25 (`::after`) | scale 1.4, transparent / 1 | 360 ease |
| 360 | the changed digit rolls, 57 to 56; legend 7 to 8, 57 to 56; rail count 23 to 24 (no motion) | old up 0.3 em out, new up from 0.3 em | 220 ease |
| 840 | the square lands as the seal: fill on, ring off | | 80 / 140 ease |
| 840 | the card takes the press (and its bounce light dips) | scale 1, 0.985, 1 | 360 ease |
| 840 | one ripple from the seal | scale 1 to 3.2, 0.8 to 0 | 500 ease |
| 900 | the register writes its new line, marked New | 12 px up, transparent / in place | 360 ease |

Phone: lift 0 (140), flight 40 to 400 (360), seat 80, ring 140, roll 140, land 400, ripple ends 900, line 400 to 760.
The headline takes focus (tabindex -1) and a polite live region says "Plan made for Orla & Conor. 56 plans left this
year." "Show the link and code", "Give another" and "Print the card" are live from the first frame.
Reduced: the settled frame (square 24 as given, the ring on 25, "56.", the line marked New), the words, the new line,
the new seat, the ring and the new digit each fading in over 220 ease. Nothing travels.

### `handover`: the press. Animate. Kit lands by 560; the card turns in 900 beside it.
The pre-press page holds no character of the code (checked: text and attributes). The press writes the record line
("Shown by Dara Flynn at 10:41"), then: the card turns over, 900 travel (rises 12 px and grows 3% at the half, its
light narrows to 55% and its glow to 40% as it goes edge-on, the painted edges show); the code row, link row, actions
and notes land from 12 px, 360 ease, staggered 40 from 80. Copy is live at once. The view stays put: no layout moves.
Reduced: the card shows its back at once (faces cross-fade 220); the kit fades in over 220.

### Copy. Animate, small.
The label becomes "Copied" at the button's kept width, a 12 px `#10b981` check draws (220 ease), the new label fades
in (140); it reverts at 1400 with a 140 fade. The clipboard holds the code or the link exactly (checked). A polite
live region says which. Reduced: the swap is instant.

### Show to the couple. Animate.
The view opens over the page, 400 travel (scale 0.98, transparent / in place), focus to its heading; Escape and Done
close it in 220 and return focus to the button. It holds their card (front) and a QR of 240 px (196 on a phone) on a
white tile, "Scan to start your plan." Reduced: a 220 fade both ways.

### `print`: the card leaves the printer. Animate on screen; nothing in print.
The A4 sheet slides down out of a slot, translateY(-100%) to 0, 900 travel, scaled to fit beside the words.
Reduced: a 220 fade.

### `email`: the image. Animate, once, 1400; the first frame is the whole message.
Frame one is the sealed card on its ink mat, names, venue and date legible. Over 1400 ease the card lifts 6 px and
settles (40% and 75%), the seal swells to 1.35 and back (35% to 60%), and one ring leaves it (60% to 100%). The
last frame equals the first. No flashing, no zoom, no spin. Reduced: `?frame=first` is the still.

### `redeem`: the arrival. Animate, once per arrival, 2300.
| ms | What moves | From / to | Duration, curve |
|---|---|---|---|
| 0 | the light pool comes up | transparent / 10% | 900 ease |
| 0 | the card is set down: rises out of a lean | translateY 64, rotateX 28 deg, scale 0.92 / at rest; opacity over 360 | 900 ease |
| 120 | the words, staggered 80 | 12 px down / in place | 360 ease |
| 360 | the indigo bounce light | transparent / on | 900 ease |
| 760 | the seal presses on | scale 1.6, transparent / 1 | 360 ease |
| 1000 | one ripple; the card takes the press | 1 to 3.2; scale 0.985 | 500 / 360 ease |
| 1400 | the card lifts at one edge and settles, showing its indigo edge: it has a back | rotateY 0, -18, 0 | 900 travel |
| 1400 | the hint "Your code is on the back. Tap the card to turn it over." | | 220 ease |

Venue, names and the first line are legible by 900. "Start your plan" is live from the first frame.
Reduced: the card is present at once; its light and bounce fade in over 220.

### The turn (`flipped`). Animate. 900 travel.
A real 3D turn on `rotateY`, back faces hidden, the four painted edge strips catching as it goes edge-on, the card
rising 12 px and growing 3% at the half, the light under it narrowing. A second press mid-turn reverses from where
it is (`Animation.reverse()`). The control is a real button ("Turn it over" / "Turn it back", `aria-pressed`,
`aria-controls`); the card itself also turns on a press. The hidden face is `inert` and `aria-hidden`; a polite live
region says "The back of the card is showing. It holds your code." Focus stays on the button.
Reduced: no 3D at all; the two faces exchange in place by a 220 cross-fade.

### `start`: the hand-off. Animate, never holds. 900.
The press begins navigation at once. The card is set aside (up 40 px, rotateX -14 deg, scale 0.86, fading) over 560
travel; the words fade in 140; the light goes down in 360; the App's light sign-up page fades up from 140 over 400
travel, its message rising from 12 px (400 to 760). The old page is gone by 900. The stand-in is labelled as such and
draws no fields; it shows a small generic card (ampersand and seal, no names, no code).
Reduced: a 140 fade, then the page.

### `gone`. Restrained. 380.
An empty card's outline (withdrawn: hairline, outlined seal) or a white card with a solid seal (started), rising 12 px
over 360; the words fade in 140, staggered 80. Two kind, clear dead ends with one next step each, and
hello@signalstudio.ie. Reduced: a 220 fade.

## The email

- **From** "Signal Studio", no sender line (C3). **Subject** "A wedding plan for you, from Glenmara House" (43
  characters). **Preheader** "Orla & Conor, it starts when you do. What you plan inside it stays yours." The
  first line names the venue. No length is stated (C4). The code appears once as text, below the button, with how
  to use it: Settings, under Access code (C5). The button's `href` is the bare link.
- **Ground.** Ink `#111111` with solid lock colours only (`#d4d4d8` sentences, `#a1a1aa` labels, `#3f3f46`
  rules). Layout tables with `role="presentation"`, one `h1`, `lang` set, every live sentence 16 px
  or more (the body sentence and button 17). No flex, grid or positioning outside the image (checked on computed
  styles). Markup well under 60 KB, no base64.
- **The image ships as a per-couple inline attachment** (`cid:plan-card`): a 400 x 500 GIF (drawn at 2x, 800 x
  1000, shown at 400 x 500 with width and height set), flat lock fills only, its own `#111111` mat, the monogram,
  names and venue drawn in Geist. The image address carries nothing about the couple. Its alt text carries the
  message: "A wedding plan card for Orla & Conor, with warm wishes from Glenmara House." The study draws it live in
  `[data-email-image]` and animates it as the GIF would play; `?frame=first` is the first frame and the still.
  If per-couple rendering is not built, the fallback is one generic image (the `names=0` front: ampersand and
  seal) with the names in live text; nothing else changes.
- **Dark mode.** No-change and partial-inversion clients leave the ink alone, so the email reads as designed
  (`?mode=dark` shows a dark client around it, unchanged). Full inverters (Gmail on iPhone, classic Outlook on
  Windows) may lighten the ink and darken the white type; every sentence is plain live text that reads in either
  polarity, the card stays white because it is an image, and its ink mat makes it an object on a mount even where
  the ground shifts. The indigo button keeps white text at 6.3:1.
- **Images off** (`?images=off`). The image cell keeps its ink ground and size and shows the alt text; subject,
  preheader, greeting with the names, the sentence naming the venue and the plan, the button, "It opens
  app.signalstudio.ie.", the code and the footer all read.
- **Plain text** (`?text=1`). The same words; the first 120 characters hold no code and no link.

## Print

One A4 sheet (`@page A4, margin 0`; only `[data-print-sheet]` prints, untransformed, one page, checked by printing
to PDF). A fold spread of two A-series panels, 93 x 131 mm each: the back (white, an indigo 2 px frame so it prints
in black and white too; QR 132 px = 35 mm, decoded from the PDF; the code in mono with the sentence in sans) and the
front (the flat card). Crop marks at the four corners, fold marks at the centre, one instruction line. The indigo
back is not printed as a solid: a home printer bands it and wastes ink.

## Proposals relied on

- **P1** (a page the couple meets before starting): `redeem`, `flipped`, `start` are drawn as asked.
- **P2** (the venue's name on the couple's pages) and **P3** (their names): relied on for the drawn pages; every
  couple scene also holds at `?names=0` (ampersand alone, "For the two of you", the venue kept, no date).
- **P4** (showing the code from the given screen): not relied on. `mint` shows no character of the code and offers
  "Show the link and code", which goes to the plan's hand-over, where the press lives.
- **P5** (print and QR in the App): relied on. The encoder is in the file (byte mode, EC level M, mask by penalty,
  four-module quiet zone); never a QR service.
- **P6** (email shown disabled): relied on. "Email it" is drawn, not choosable, with "Email isn't switched on for
  Glenmara House." No promise of when, no blame.

## Departures, argued

- **The couple's pages are dark (C9, Q8).** The gift is one lit object in a dark room (REFERENCE-NOTES 2, the
  screenshot's one lesson for the gift). On ink the white card is the brightest thing on the page and its light
  can be drawn; on paper it would be a white card on white. The email is ink too, so the email and the page it
  opens are one evening. `start` hands off to the App's light sign-up page with a light fade, so the App itself
  stays light.
- **The redeem desk page has no kicker.** "From Glenmara House" above "Glenmara House has given you a wedding plan."
  said the venue twice; the headline is the first line and names the venue (T2).
- **Handover's total is the turn's 900, not 360.** The kit lands by 560 with Copy live at once; the card turning
  over beside it is the object's own gesture for "here is the way in", and nothing waits on it.
- **The redeem arrival runs 2300**, inside the 2400 allowed, because the last beat is the lift that shows the card
  has a back.
- **A year is a group of four digits.** "10 JUNE 2028" and "1 March 2028" appear; no other four-digit group, no
  `dd/dd` and no three-digit block appears anywhere.

## What I am least sure of

- **The visible link contains "redeem".** The link's shape is the App's (`/redeem/<code>`); it shows as text in
  `handover`, the email's plain text and nowhere a couple reads first. The word scan excludes it on purpose.
- **The indigo back's empty middle.** It is the plan's colour at rest; a panel may want something there. Anything
  added must not read as a card number or a pattern of security print.
- **The flight on a phone** starts below the fold (the shelf sits under the card), so on a 390 screen the square
  rises into view rather than visibly leaving its seat.
- **Geist in the email image.** The GIF must be rendered from the same type; a system-font render would lose the
  monogram.
- **Real email clients are unrendered** (Q10): dark-mode and image behaviour follow REFERENCE-NOTES, not renders.
