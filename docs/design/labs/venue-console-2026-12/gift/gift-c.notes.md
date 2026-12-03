# Gift, direction C: the sealed envelope

The direction briefed as "the invitation". `gift-c.html`. Open it with `?nav=1` for the scene bar and Replay. Every scene takes `?scene=` or `?state=` as in the
brief, and `window.__gift` exposes `scenes`, `scene`, `replay()`, `settle()` and `at(ms)` (plus `turn()`).

## Thesis

A wedding plan arrives the way a wedding does: in an envelope. The venue seals it, and the seal is the year's next
square pressed shut; the couple break it, the card slides out, and when they turn it over the back gives them the
code.

## The object and why

One object in three parts, all in the square root of two (1.41), the proportion of a sheet of A-series paper and of
the printed card. Nothing in it falls between 1.50 and 1.70, so it never reads as a payment card.

- **The envelope.** A `#1d1d20` body on the ink ground with a hairline edge and a top light. The V flap carries a
  hairline polyline on its edge and the venue in mono caps ("GLENMARA HOUSE"), the way a house prints its name on
  its own stationery. On the body: the couple's names at 38/40 (28/36 at the smaller sizes), "A PRIVATE WEDDING
  PLAN" in 11 px mono, and the wordmark at the foot. No stamp, no address block, no wax texture, no ribbon, no
  script face.
- **The seal.** An indigo square (`#4f46e5`, a 145 degree gradient from `#6f68ee` to `#4338ca`) with a white "&"
  and an inner hairline. It is the shelf's square at plan size: on the desk the next square lifts out of the year's
  shelf, flies and becomes the seal. The ampersand is the couple without needing their names, so the seal holds when
  the names are not known (`?names=0`, P3).
- **The liner.** The inside of the flap, indigo, patterned with the shelf's squares at 10% white. It is seen only
  when the flap opens, so the colour is a reveal rather than a decoration.
- **The card.** White paper (`#ffffff` to `#fafafa`), radius 4. Front: GLENMARA HOUSE / "has given", the monogram at
  128 px with the indigo ampersand, the names, "a private wedding plan.", and a foot with the wedding date and the
  wordmark. Back: the venue and "For Orla & Conor", the indigo "&" mark, YOUR CODE, the code in Geist Mono with Copy
  code, the one line on how to use it, and the wordmark alone in the foot.

What it is not, checked: no chip, contactless mark, network mark, hologram, stripe or signature panel, no 4-4-4-4
digits, no MM/YY, no cardholder line, and no moving sheen. The code is three groups of five, shown exactly.

Sizes: XL 384 by 542 envelope and 352 by 497 card (couple, desk); L 320 by 452 (venue, desk); M 288 by 407 (couple,
phone; email); S 200 by 283 (venue, phone; handover side).

The emotional move is the one a printed wedding invitation makes, done in the console's own materials: the seal is
not decoration, it is the plan being used up from the year's shelf, and breaking it is the couple's first act.

## Moments: motion script, verdict, reduced form

All motion is opacity and transform (3D for the flap and the turn) through the Web Animations API, on `--ease`
`cubic-bezier(0.23, 1, 0.32, 1)` or `--travel` `cubic-bezier(0.77, 0, 0.175, 1)`. Nothing loops. Any key except
Tab, any press and any wheel lands the moment in its settled frame, which is the DOM as rendered. Radii never
animate.

### `give`: the card writes itself. Restrained.

The card stands alone, out of its envelope, so Dara sees exactly what the couple will hold. As she types, the names
and date write onto the card live, and a changed initial fades up 0.06 em over 140 ease. Nothing else moves: Dara is
at a front desk and the form is work. The "How it reaches them" control is a two-way switch with Hand it over chosen
and Email visible but disabled (P6), with one plain sentence: "Emailing couples is not switched on yet."

### `mint`: sealed. Animate. 1380 at 1440, 880 at 390.

The press of "Seal their plan" is the moment of giving, so it gets the biggest motion on the venue side, and it is
still over before a coordinator could read the headline twice. The headline, Show the link and code, and Give
another are live from the first frame.

Desk (1440):

| ms | What moves | From, to | Curve |
|---|---|---|---|
| 0 to 560 | The open envelope (body, flap, liner) rises behind the still card, clipped at the object's foot, so the pocket covers the card from the bottom up; the liner shows from 140, once its hinge is behind the card | translateY(envelope height) to 0 | travel |
| 140 to 280 | The flyer, a copy of square 24, appears over the shelf | opacity 0 to 1 | ease |
| 280 to 420 | Square 24's ring goes; the flyer lifts | ring opacity 1 to 0; translateY(-8) scale 1.12 | ease |
| 360 to 920 | The flap swings shut over the card | rotateX(100deg) to 0, perspective 1100 | travel |
| 420 to 640 | Square 24 on the shelf fills as given | opacity 0 to 1 | ease |
| 420 to 980 | The flyer travels from the shelf to the flap's tip on an arc (x on travel, y on ease) and grows from 26 px to 56 px | translate and scale | travel and ease |
| 980 to 1200 | The seal takes the flyer's place and presses down | translateY(-8) scale 1.12 to none | ease |
| 980 to 1380 | One ping ring leaves the seal; the glow behind the object warms | ring scale 1 to 2.4, opacity 0.9 to 0; glow 0.55 to 1 | ease |
| 980 to 1200 | The numeral rolls one digit, 57 to 56 | old digit up and out, new up and in, 0.25 em | ease |
| 980 to 1340 | The ring moves to square 25 | scale 1.4 to 1, opacity 0 to 1 | ease |
| 980 | The rail's Plans count turns from 23 to 24 | cut | none |
| 1000 to 1360 | The register's new line drops in, marked New | translateY(-12) to 0, opacity 0 to 1 | ease |

Phone (390): no flight, because the shelf sits below the object. The envelope rises in 360, the flap shuts from 140
to 500 in 360, and at 500 the seal presses (220), the ping goes (360), the square and the digit change; the
register line lands by 880.

Reduced: the seal, square 24, the new ring, the digit and the register line fade in over 220. No travel, no flap.

### `handover`: the press. Animate, small. 360.

Before the press, one sentence and "Show the link and code". The press (scale 0.98, 80) reveals the kit: the link
with Copy link beside it, the code at 38 px mono with Copy code, Show to the couple, Print the card, and the plain
sentence on email. The kit rises 12 px and fades in over 360 ease, all at once; staggering it would make Dara wait to
copy. Copy is live at once. The record line ("Shown 10:41 by Dara · kept in the plan's history") sits above the kit.
Reduced: a 220 fade.

### Copy. Animate, small.

The label crosses to "Copied" over 140 at the button's kept width, and a 12 px `#10b981` check draws over 220 (a
cover wipes off it, scaleX 1 to 0). It reverts at 1400. The clipboard gets exactly the code, or exactly the link.

### Show to the couple. Animate. Opens 400, closes 220.

A full view on ink that Dara turns towards the couple: the sealed envelope at L beside "From Glenmara House" / "Orla &
Conor, this plan is yours.", one line, the QR (the link only) at 287 px on the desk and 246 px on the phone, and the
code. It rises 24 px and fades in over 400 ease; it closes over 220 with a 12 px drop. Escape closes it and focus
returns to Show to the couple. Reduced: 220 fade each way.

### `print`: the card leaves the printer. Animate on screen. 900; nothing in print.

The A4 sheet rises 64 px over 900 travel and fades in over 140, like paper feeding out. Reduced: 220 fade. In print,
no motion at all.

### `email`: the image. Animate once, 1200. The first frame is the whole message.

The image is the sealed envelope in flat lock fills on its own ink mat, with a `#161618` disc behind it. Its first
frame already says everything: GLENMARA HOUSE on the flap, Orla & Conor on the body, A PRIVATE WEDDING PLAN, and the
indigo seal. Then the seal lifts 6 px and grows to 1.06 (140 to 360, ease), presses back (580 to 800, ease), and one
ring leaves it (800 to 1200, ease). The last frame equals the first. No flashing, no zoom, no spin. In live HTML the
lab plays this with the Web Animations API; the shipped email carries it as a GIF.

### `redeem`: the arrival. Animate, once per arrival. 2300.

The couple's moment, so it is the longest. "Start your plan" is in place and live from the first frame, and the
headline naming Glenmara House and the line are static text, so all of it is legible at once. The names are legible
on the envelope by 140.

| ms | What moves | From, to | Curve |
|---|---|---|---|
| 0 to 140 | The envelope appears, held at 0.72 by the camera so the risen card will fit | opacity 0 to 1 | ease |
| 0 to 560 | It settles up | translateY(24) to 0 | ease |
| 640 to 860 | The seal lifts, as if a thumb is under it | translateY(-6) scale 1.06 | ease |
| 860 to 1420 | The flap swings up and over; the indigo liner unfolds from behind it; the seal goes with the flap past 90 degrees | flap rotateX 0 to 180; liner rotateX -180 to 0 | travel |
| 1180 to 1740 | The card slides up out of the pocket | translateY(0) to -42% of the card | travel |
| 1740 to 2100 | The envelope falls away, clearing in its first 220 so nothing ghosts over the card | translateY(+50%) on travel; opacity 1 to 0 over 220 | travel, ease |
| 1740 to 2300 | The camera comes in from 0.72 to 1 while the card comes back to centre, so the card ends alone, full size, on its glow | scale and translate | travel |
| 1740 to 2300 | The indigo glow rises behind the card | opacity 0 to 1 | ease |

Reduced: the card is already out; only its glow fades in over 220.

### The turn (`flipped`). Animate. 900 on travel; a second press reverses.

"Turn it over" (a button, `aria-pressed`) or a tap on the card turns it about the vertical axis: rotateY 0 to 180
over 900 on travel, with scale 1.04 at the midpoint so it lifts as it turns. A press while it turns reverses it from
where it is (`Animation.reverse()`). The hidden face is `inert` and `aria-hidden`; a polite live region says "The
back of the card is showing. Your code is on it."; focus stays on the control. Enter and Space work, because it is a
button. Reduced: the faces cross-fade over 220 in place.

### `start`: the card becomes the page. Animate, never holds. 840.

The press (scale 0.98, 80); the card's front words fade (80 to 220); a white cover the size of the card scales from
the card to the whole viewport (140 to 700, travel); the stand-in page fades in on it (700 to 840). The link
navigates at once in the build; the motion covers the load. The stand-in is the App's sign-up page, drawn as a box,
with the indigo seal at its head as the one object that came through. Reduced: a 140 fade.

### `gone`. Restrained. 560.

An empty, open envelope: plain, no venue, no names, no seal, no card, the liner in ink not indigo. It rises 16 px and
fades in (140 opacity, 560 transform, ease); the words fade in over 360 from 80. Two cases: taken back ("This plan was
taken back.") and already started on another account. Nothing about blame and nothing about the venue's numbers.
Reduced: 220 fade.

## Reduced motion, in one place

`prefers-reduced-motion: reduce` and `?motion=off` drop `html.anim`. Every moment then becomes an opacity change of
at most 220, nothing moves in space, and the settled frames are identical. The flap is shown shut on the venue side
and the card shown out on the couple's.

## The email

- **From** Signal Studio, `hello@signalstudio.ie`. **Subject** "Glenmara House has given you a wedding plan".
  **Preheader** "A private plan for your wedding, from Glenmara House. Start it whenever you are ready." The venue is
  in the first line a couple reads: the subject.
- **Body**, live text on a paper letter (`#ffffff` on `#f4f4f5`): "Orla & Conor," / one 28 px heading "Glenmara
  House has given you a private wedding plan." / one sentence / the button "Start your plan" (indigo `#4f46e5`, white
  17/24 label, 52 px tall, `href` exactly the bare redeem link) / "It opens app.signalstudio.ie." / the code once, in
  mono, after a rule, with how to use it / one sentence on what the venue sees / the footer. No length, no sender
  line, no price. Layout tables with `role="presentation"`; no flex, grid or positioning outside the image; body text
  16 or more; `lang="en-IE"`; under 60 KB with no base64.
- **How the image ships.** It carries the couple's names, so it is rendered per couple and sent as an **inline
  attachment** (`multipart/related`, `cid:`), never hosted and never at an address. A GIF of the 1200 ms seal press,
  plus the same first frame as a still, in flat lock fills (no gradients to band), on its own `#111111` mat, with
  width and height set and alt text "A sealed envelope for Orla & Conor, from Glenmara House." If the build rules out
  a per-couple image, the fallback is one generic envelope with the venue on the flap and no names, and the names
  stay in the live greeting.
- **First frame.** `?frame=first` shows the still. It is complete: venue, names, what it is, the seal. Classic
  Outlook on Windows shows only this.
- **Images off.** `?images=off`: the image's cell keeps its ink ground at full height with the alt text set in white
  inside it, and the subject, preheader, greeting, heading, button, where it goes, the code and the footer all still
  read.
- **Dark mode.** `?mode=dark` is this direction's own dark render: the letter goes to `#111111` with white heading,
  `#d4d4d8` sentences and `#a1a1aa` labels, and the image's ink mat then sits on the same ink, so the envelope floats
  on the page.
- **Full inversion** (Gmail on iPhone, Outlook 2021 and Microsoft 365 on Windows). These clients darken the paper
  letter and lighten its text themselves, and leave images alone. The result is close to the dark render above: the
  live text is plain sentences that read in either polarity, the indigo button is a saturated mid-tone that inverters
  usually leave, and the envelope keeps its own ink mat, so whatever ground the client chooses, the object reads as a
  dark envelope on a dark mount with a white-on-ink name. The one paper element, the card, is never live HTML in the
  email; it stays inside the envelope in the image. Unverified on real clients (Q10).
- **Plain text** (`?text=1`): the same words in order, the bare link on its own line and the code on its own line.

## Print

One side of A4 in black and white: a 264 by 373 card pair (back and front, the same 1.41) with crop marks and a fold
mark, cut and folded down the middle so the names face out. Front: GLENMARA HOUSE / has given / the O&C monogram /
Orla & Conor / a private wedding plan / Wedding 10 June 2028 and the wordmark. Back: the venue, the "&" mark, the QR
(a true encoding of the link only: version 4, error correction M, pure black on white) at 36 mm for the symbol and
44 mm with its four-module quiet zone, one line on how to start, the code in mono, and the wordmark. The card itself
prints at 95 by 134 mm. The QR in the shots decodes to the exact link (OpenCV, on the show view at both sizes and
on the print sheet). No solid ink or indigo area covers more than a
quarter of a face; the indigo is the ampersand and the 28 px mark only, so it reads on a mono laser. `@page` is A4
with no margin; only the sheet prints; no motion in print.

## Proposals relied on

- **P1 · A page the couple meets before starting.** `redeem`, `flipped` and `start` all depend on it: the envelope
  opens on a page that has not started anything, and "Start your plan" is the press that starts it.
- **P2 · The venue's name on the couple's pages.** The flap, the card and the headline all name Glenmara House.
- **P3 · The couple's names on the couple's pages.** Used on the envelope and the card; `?names=0` drops them, and
  the object holds: the seal's "&" stands for the couple, the card reads "Glenmara House has given you a private
  wedding plan."
- **P4 · Showing the code from the given screen.** "Show the link and code" on `mint` goes to the handover press.
  Still a press, never on arrival.
- **P5 · Print and QR in the App.** The print sheet and the QR encoder are in the page; no QR service.
- **P6 · The email option shown disabled.** On `give`, Email sits in the switch, disabled, with the one sentence.

## Departures, argued

1. **The founder asked for something like a credit card. This direction is an envelope.** The brief rules out a
   payment card, and an envelope is what a wedding already arrives in, so it carries the emotion without borrowing
   from a bank. What the founder asked for survives: the object is generated as the venue gives, the couple open it
   from the email or the link, it turns over to show the code, and the code copies.
2. **The give button says "Seal their plan".** It is in plan words and names the moment the press causes. "Give a
   plan" stays as the page's kicker and headline context.
3. **The email is a paper letter with an ink photograph**, not an ink email as REFERENCE-NOTES 1.3 suggests. The
   envelope is the ink object; set on an ink email it would lose its edge in every client that leaves dark grounds
   alone. On paper it reads as a photograph of the thing they are being sent, and live text on white is the most
   robust in Arial and Segoe UI. The dark render and full inversion both still work because the image carries its
   own mat.
4. **The sign-up stand-in is paper.** The card grows into the page, so the page is the card's paper. The couple's
   own pages before it are ink (Q8), so the change of ground is the change from gift to tool.
5. **The seal carries "&" rather than initials**, so the email image would need no names to carry the seal, and the
   seal still means "the two of you" under `?names=0`.

## What I am least sure of

- **The flap at phone size.** The 3D flap uses perspective 1100 on a 288 px envelope; on very small or low-power
  phones the opening may look flatter than at desk size, and I have not seen it on a real device.
- **The envelope as an email image.** The sealed envelope says "something for you" instantly, but envelopes are
  also the shape of phishing art. The venue in the subject, the first line and on the flap is the defence; real
  inbox tests are needed (Q10).
- **`cid:` images.** Whether Gmail's apps and Yahoo show the inline GIF inline and not also as an attachment is
  unverified (REFERENCE-NOTES 1.6).
- **Whether "sealed" is plain enough** for a coordinator on day one. "Seal their plan" may need the word "give"
  beside it if first-contact testing shows hesitation.
- **The flight on the desk.** It crosses the page from the shelf to the object; at widths between 1024 and 1439
  the path is shorter and I have checked it only at 1440.
