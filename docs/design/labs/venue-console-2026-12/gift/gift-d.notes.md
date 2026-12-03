# Gift D · The key

Direction D of the venue console's gift: the free direction. The study is `gift-d.html`, the measured gate is
`audit-d/elevate.config.json`, and the frames are `shots/d-*`. Everything in it is invented (GIFT-BRIEF section 8).

## Thesis

A country house hands its guests a key at the desk, so Glenmara House hands each couple one too: a white key tag on
a split ring, the venue's name engraved at the top, the couple's monogram where a room number would be, and their
code cut into the back. The tag's eyelet is one square of the venue's shelf of eighty, so the year the venue gives
from and the thing the couple keeps are made of the same square.

## Why a key, and not a card, a ticket or an envelope

- **It belongs to the venue's world.** A wedding venue in Ireland is very often a hotel or a country house. Handing
  over a key is the most familiar gesture at its desk, so the coordinator is doing what she already does well. A
  card or a ticket is a gesture from another trade.
- **It cannot be mistaken for a payment card.** A capsule 216 x 518 (2.4 : 1), hung on a ring through a punched
  square. No chip, no number layout, no network mark, nothing to swipe (T3). The founder's credit-card idea is kept
  for what it wanted (a precious object that turns over to show a code) and dropped for what it risked (money).
- **It has motion of its own.** A tag hangs, so it can swing when it takes weight, spin on its ring to show its
  back, and turn a quarter like a key in a lock when the couple goes in. None of that is decoration added to a
  rectangle. Each movement is what the object physically does.
- **It answers "with compliments of" better than a slip does.** The founder liked the words less than the graphic
  around them. Here the words stop being a label on a screen and become an engraving at the head of a thing the couple
  holds, set in mono like a hotel's brass plate, and said once per surface. The couple's desk page names the venue in
  a plain kicker ("From Glenmara House") rather than repeating the engraving beside it.
- **It is one object at three sizes.** The hero (216 wide), the small tag (120 wide, the plan's own page and the
  phone), and the printed outline. It holds in flat fills (email, print) because its identity is its outline, ring
  and eyelet, never its finish.

## Anatomy

| Part | What it is | Notes |
|---|---|---|
| Capsule | 216 x 518 hero, 120 x 288 small, radius 999 | White face; on screen a vertical white to `#fafafa` to `#f4f4f5` gradient and an inner hairline. Flat white in the email, a 1 px ink outline in print |
| Thickness | Two slabs at z ±1 px in `#d4d4d8` and `#a1a1aa` | Seen only during the turn, as the tag's edge |
| Eyelet | 26 px square, radius 4 (14 px, radius 2, small), filled `#111111` | One square of the shelf. White grommet ring and a faint ink edge. In `give` it carries the shelf's indigo "next" ring; it lets go of it in `mint` |
| Split ring | SVG circle, radius 30 (17 small), through the eyelet | A lock-colour metal gradient (white, `#d4d4d8`, white, `#a1a1aa`) over a darker edge. Clipped so it passes in front of the face on one side, through the hole, and behind the face on the other |
| Thread | 1 px, white at .36 on ink (`#a1a1aa` in the email, ink in print) | The pivot. Every swing turns about its top |
| From line | "With the compliments of" (mono 11) over "Glenmara House" (mono 15) | The small tag keeps only the venue's name |
| Monogram | First initial 96/96, indigo ampersand 64/64, second initial 96/96, in a cascade | Initials keep their accents ("Á"). With no names, or with `names=0`, the ampersand alone at 128 |
| Foot | Names 20/30 semibold, the wedding date in mono caps, "A private wedding plan", the wordmark | Names wrap and balance; "Siobhán-Áine & Maximilian" takes two lines and holds |
| Back (couple) | Venue, "Your code", the code in mono 16 in a well, Copy code, two sentences, the wordmark | Only on `redeem` and `flipped`. "It runs 18 months from the day you start it." is said here, once |
| Back (venue) | Venue, a large ampersand, "A private wedding plan", wordmark | No code anywhere on the venue's side of the tag |
| Light | A radial gradient behind the tag: indigo `#6f68ee` at .3 to 0, plus a white core at .07 | Screen only (C2). Never in the email or print |

## The journey, scene by scene

- **give.** The counter in the console shell. Dara types two names and the tag on the right writes them in the same
  frame: the headline becomes "A plan for Orla & Conor.", the monogram and the names line change on every input
  event. The tag's eyelet wears the indigo ring of square 24, the plan about to be given. "Hand it over" is chosen;
  "By email" is shown, marked Off, with one sentence. The single indigo action says "Make their plan" with "This is
  plan 24 of 80. 56 will be left." At 390 the small tag sits beside the headline and the whole form, button
  included, fits the first screen.
- **mint.** Square 24 lifts off the shelf and flies into the tag, becoming its eyelet. The tag takes the weight and
  swings once; the numeral rolls 57 to 56; the ring moves to square 25; the register writes its new line. The code
  is never on this page: the caption under the actions says it is on the back of the tag, sealed until shown.
- **handover.** The moment after the press. The code at mono 38 (28 on the phone), the link breaking only after
  `/`, Copy for each, then Show to the couple and Print the card. The small tag and the plan's facts sit on the right.
  The replay shows the sealed state, the press, and the kit landing.
- **handover, show=1.** A full-screen view over the whole console (the rail is covered and made inert, so no
  venue number is visible): their tag hanging in its light, "Scan to start your plan.", the QR on a white plate at
  287 px (246 at 390), and where it goes. Escape or Done closes it and focus returns to the button.
- **print.** The A4 sheet rising out of a slot, with the A6 card on it between crop marks.
- **email.** The inbox row, then the message: the tag hanging on its own ink mat as the image, the greeting with
  their names, one sentence naming the venue and the plan, one indigo button, where it goes, then the code once
  below a rule with how to use it, then the privacy sentence and the footer.
- **redeem.** The couple's phone. The tag is let go and swings to rest on a thread from the top of the screen, the
  light gathers, one line names the venue, and "Start your plan" sits under it from the first frame. "Turn it over"
  is the second control.
- **flipped.** The back: the code, Copy code, the two sentences, and "Turn it back".
- **start.** The key turns a quarter in its lock and daylight comes up: the App's light sign-up page, labelled as a
  stand-in, with no fields, no code and no names. A small outline tag in its header is the object kept in mind.
- **gone.** The App's light ground, a thread with an empty ring and no tag on it. One sentence for what happened,
  one for what to do, and the help address. No names, no venue, no code.

## Motion, moment by moment

Curves: **ease** is `cubic-bezier(0.23, 1, 0.32, 1)`, **travel** is `cubic-bezier(0.77, 0, 0.175, 1)`. Every motion
is a Web Animation created at t = 0 with a delay, so any frame holds with `?at=ms`. All of it lives under
`html.anim`, uses opacity and transform only (with the individual `translate`, `rotate` and `scale` properties),
and is stilled at once by any key except Tab, any press or any wheel. The turn and the copy check are the user's own
answers and are not stilled by the press that starts them.

### give · the object writes itself · verdict: restrained

| t (ms) | What moves | From → to | Duration, curve |
|---|---|---|---|
| on input | Headline, monogram, names line, date line | rewritten in the same frame | 0 |
| on input | A changed initial | opacity .2 → 1, 6 px below → 0 | 140, ease |

Why restrained: Dara is typing. The object answering in the same frame is the delight; anything slower would lag
her hands. The replay types "Orla & Conor" at 80 ms a key from 260 and the date at 60 ms a key from 1480, ending at
2200. That is a demonstration of typing, not a moment.

### mint · the gift · verdict: animate

At 1440 (still at 1360):

| t (ms) | What moves | From → to | Duration, curve |
|---|---|---|---|
| 0 | Square 24's copy lifts | scale 1 → 1.18, rises 8 px | 140, ease |
| 0 | Square 24's indigo ring | opacity 1 → 0 | 140, ease |
| 60 | Square 24, now given | its outline fades in | 140, ease |
| 140 | The square travels to the eyelet | seat → eyelet, as a straight path | 560, travel |
| 140 | ...and rises on an arc | to 48 px above the higher of the two (a fifth of the distance, if more) | 220, ease |
| 340 | ...and drops into the hole | arc → 0, scale 1.18 → eyelet size | 360, travel |
| 700 | The square lands | opacity 1 → 0 | 80, ease |
| 700 | The eyelet's indigo ring lets go | opacity 1 → 0 | 140, ease |
| 700 | A ping from the eyelet | scale 1 → 3.2, opacity .9 → 0 | 500, ease |
| 580 | The light behind the tag | opacity .55 → 1 | 500, ease |
| 700 | The tag takes the weight | rotate 0 → 1.8° | 220, ease |
| 920 | ...swings back | 1.8 → -0.9° | 360, travel |
| 1280 | ...and rests | -0.9 → 0° | 80, ease |
| 700 | The ring closes on square 25 | scale 1.4 → 1, opacity 0 → 1 | 360, ease |
| 700 | The 7 rolls out, the 6 rolls in | ±0.25 em, opacity | 220, ease |
| 980 | The register's new line | 12 px above → 0, opacity 0 → 1 | 360, ease |

At 390 (still at 900): the square lifts (140), travels 60 → 620 (560, travel, the same arc), lands at 620; the ping,
the ring on 25 and the light each take 220; the tag swings 0 → 1.2° (140, ease) → 0 (140, travel); the line arrives
540 → 900.

Why animate: this is where "is it visually impressive for the venue" is answered, and the motion carries meaning
(the plan comes out of the year and into the object). Nothing waits: the headline, "Show the link and code" and
"Give another" are live from the first frame, focus moves to the headline, the live region says "Plan made for Orla
& Conor. 56 plans left this year." once, and Dara's first key or click lands it all.

### handover · the press, the copy, the show view · verdict: restrained

| t (ms) | What moves | From → to | Duration, curve |
|---|---|---|---|
| 0 → 400 | The sealed state (replay only) | held | |
| 400 | The press | scale 1 → .98 → 1 | 140, ease |
| 480 | The seal | opacity 1 → 0 | 140, ease |
| 520, 600, 680 | The code row, the link row, the sentence | 12 px below → 0, opacity | 360 each, ease |
| on Copy | The check | stroke draws | 220, ease |
| +1400 | "Copied" | opacity 1 → 0, then the label returns | 140, ease |
| on Show | The view over the console | 24 px below → 0, opacity | 400, travel |
| on Done or Escape | The view | opacity 1 → 0 | 220, ease |

Why restrained: this is a working screen at a busy desk or on a phone call. The code must be readable at once.

### print · the card leaves the printer · verdict: restrained

The sheet rises 760 px out of a slot at the bottom of the screen, 900 on travel. Nothing moves in print.

### email · the image · verdict: animate, once

The GIF's beat (1360): rotate 0 → 2.6° (360, ease) → -1.8° (500, travel) → 0.7° (360, travel) → 0 (140, ease).
The first frame and the last frame are the same complete frame: the tag at rest, the venue, the monogram, the names
and the date all legible. No flashing, no zoom, no spin.

### redeem · the arrival · verdict: animate

| t (ms) | What moves | From → to | Duration, curve |
|---|---|---|---|
| 0 | The tag appears | opacity 0 → 1 | 360, ease |
| 0 | The thread lowers | scaleY 0 → 1 from the top | 360, ease |
| 0 | The tag, let go | rotate 12° → -4° | 900, travel |
| 900 | ...swings back | -4 → 1.5° | 560, travel |
| 1460 | ...and again | 1.5 → -0.5° | 400, travel |
| 1860 | ...and rests | -0.5 → 0° | 360, ease |
| 200 | The light gathers | opacity 0 → 1 | 900, ease |
| 240 + 40 n | The words (kicker, heading, line, privacy) | 8 px below → 0, opacity | 360, ease |

Still at 2220. "Start your plan" and "Turn it over" are drawn and live from frame 1; the venue, the names and the
line are legible by about 600. Why animate: the couple's first sight of the plan should feel handed to them, and a
tag let go on a thread is exactly that gesture.

### flipped · the turn · verdict: animate

`.turn` rotateY 0 → 180°, 900 on travel; the icon in "Turn it over" turns 180° in 360 on travel. A second press
mid-turn calls `reverse()` so it goes back from wherever it is. The button keeps focus, `aria-pressed` flips, the
hidden face becomes `inert` and `aria-hidden`, and the polite live region says "Showing the back of your plan, with
its code." or "Showing the front of your plan." The tag itself is also a press target for touch.

### start · the key turns · verdict: animate, briefly

| t (ms) | What moves | From → to | Duration, curve |
|---|---|---|---|
| 0 | The press | scale 1 → .98 → 1 | 140, ease |
| 40 | The tag turns a quarter, like a key | rotateY 0 → 90° | 360, travel |
| 120 | Daylight (the next page) | opacity 0 → 1 | 400, ease |
| 360 | The sign-up card | 16 px below → 0, opacity | 360, ease |
| 500 | The small tag in its header | rotate -90° → 0, opacity | 360, travel |

The scene and the address change at the press, so navigation begins at once; the next page is visible from 120 and
the moment is still at 860. Focus moves to the heading at 140. The room under the daylight is drawn only for the
moment and then removed, so the settled page holds no names and no code.

### gone · verdict: restrained

The thread and the empty ring drop 8 px and fade in (560, ease); the words rise 8 px (360 from 80). No drama.

## Reduced motion

Under `prefers-reduced-motion: reduce` (followed live by a media listener) or `?motion=off`, there is no
`html.anim` class, and every animation left is an opacity fade of 220 or less on ease:

- `give`: unchanged, since typing is instant.
- `mint`: the settled frame (square 24 given, the ring on 25, "56.", the new line) with the new parts fading in over 220.
- `handover`: the seal fades out (140) and the kit fades in (220). The show view fades in over 220 and closes at once.
- `redeem`: the tag present at once, the light fading in over 220.
- the turn: the faces exchange in place with a 220 fade of the tag; still a button, still announced.
- `start`: a 140 fade, then the next page.
- `print` and `gone`: a 220 fade.
- `email`: `?frame=first` is the still; the GIF itself plays once in 1360 and suits reduced motion where a client
  ignores the preference.

## How the email carries the object

- **The image ships as a per-couple GIF**, sent as an inline attachment (`cid:`), because the names are on the tag.
  No image address carries a name, an initial, a code or a plan id. It is 600 x 560, sized in the markup, on its own
  ink mat, in flat lock fills only (white, ink, indigo, `#a1a1aa`, `#d4d4d8`), so 256 colours hold without banding.
  If per-couple rendering is refused at build, the fallback is one generic GIF of a nameless tag (the `names=0`
  face) with the names in live text below it, which the email already has.
- **The first frame** is the tag at rest: the venue, "A private wedding plan", the monogram, the names and the date.
  That is what Outlook on Windows shows and what `?frame=first` draws. The last frame is the same.
- **Dark mode.** `?mode=dark` is the direction's own dark render: ink body, `#ffffff` heading, `#d4d4d8` sentences,
  `#a1a1aa` labels and footer, `#3f3f46` rule, the indigo button unchanged. In a full-inversion client (Gmail on
  iPhone, Outlook on Windows dark) the light HTML is inverted around the image: the white body goes dark, the ink text
  goes light, and the image is left alone. Because the image already sits on its own ink mat with no transparent
  edge, it reads the same on both grounds, with no white halo. The button may be lightened by some clients; its label
  stays white on indigo in every case we drew.
- **No images.** `?images=off`: the image cell keeps its ink ground (in production a `bgcolor` on the cell) and shows
  the alt text, "A key tag on a ring, for Orla & Conor: a private wedding plan, with the compliments of Glenmara
  House." The subject, preheader, greeting, the sentence naming the venue and the plan, the button, where it goes,
  the code and the footer all still read.
- **The code** appears once as text, below the rule, after the button (C5). It is not in the subject, the preheader,
  the image, or the first 120 characters of the plain-text part (`?text=1`).
- **The medium.** Layout tables with `role="presentation"`, block and table layout only outside the image, one
  heading, body text 16 and 17, a real link for the button with the bare redeem address, solid lock colours with no
  alpha outside the image, under 60 KB of markup. Subject: "Your wedding plan, with the compliments of Glenmara House"
  (57 characters). From: Signal Studio, with no "Sent by" line (C3). No length is stated (C4).

## The print

- `@media print` shows only the sheet: `@page` A4 portrait with no margin, the sheet placed at the page origin,
  everything else hidden. On screen the sheet rises out of a slot (900, travel); in print nothing moves.
- The card is A6 (105 x 148 mm) placed 52.5 mm from each side and 20 mm from the top, with crop marks 6 mm long set
  2 mm off each corner, so everything is far more than 5 mm clear of the paper's edge.
- On it: the tag in ink outline on its thread (border, not fill), "With the compliments of Glenmara House", the
  names at 28, "A private plan for your wedding, made with Signal Studio.", the QR, then under a rule how to start
  ("scan the QR code with your phone's camera, or type this link"), the link without `https://`, "Your code" and the
  code in mono 17, the wordmark and the venue.
- The QR carries exactly the link: byte mode, error correction M, version 4 (33 modules), mask chosen by penalty, a
  four-module quiet zone, 41 modules at 3 px = 123 px = 32.5 mm. Ink on white, nothing laid over it.
- It reads in greyscale. The only colour is the tag's small indigo ampersand; no solid ink or indigo area comes near
  a quarter of the card. `print-color-adjust: exact` keeps the crop marks printing.

## Proposals relied on, and departures

- **P1 · a page before starting** (`redeem`, `flipped`, `start`). Relied on. A press to start is also safer against
  link scanners.
- **P2 · the venue's name on the couple's pages.** Relied on: the tag is engraved with it. Without P2 the tag reads
  "A private wedding plan" with the wordmark, which still holds.
- **P3 · the couple's names on the couple's pages.** Drawn as asked, and `names=0` holds: the monogram becomes the
  ampersand alone and the names line becomes "A private wedding plan".
- **P4 · showing the code from the given screen.** Relied on: "Show the link and code" on `mint` is the press; the
  code is still never shown on arrival (C7).
- **P5 · print and QR in the App.** Relied on: the QR encoder is in the file (verified module for module against a
  reference encoder), never a QR service.
- **P6 · the email option shown disabled.** Relied on.

Departures, argued:

1. **The couple's ground is ink (C9).** The tag is a lit object at rest in a dark room, the one composition the
   reference image and the decks agree on. The App stays light from sign-up on: the `start` scene is the step out of
   the room into daylight, and `gone` is already in the App's light.
2. **The switch thumb never travels.** Email cannot be chosen, so the choice never changes; the chosen option carries
   its own white fill (which also keeps the gate's contrast reading honest) and the arrow keys answer with the reason
   instead of moving. When email is switched on, the thumb travels 220 on travel.
3. **The couple's scenes at 1440 draw the tag at 1.25 times** with a CSS scale on the whole object, so the hero
   fills the height of a laptop screen. Its type is set on the ramp at native size; on screen it is displayed larger,
   like an image. If the panel reads that as off the ramp, the fallback is the native 216 wide tag, as on the phone.
4. **The email footer is 13 px** small print, while every sentence of the message is 16 or 17.

## What I am least sure of

- **The eyelet's indigo ring in `give`.** It is the shelf's "next" ring carried onto the object, and it pays off
  when square 24 flies into the hole in `mint`. Seen cold, it can read as a focus ring around a black button rather
  than as part of the tag.
- **The square's flight at 1440 crosses the numeral** on its way from the shelf to the tag. It is fast (560) and it
  leaves the count as the count drops, but it passes over large white type.
- **The 3D turn on low-end Android.** It is one element with `preserve-3d`, two faces with hidden backs and two thin
  slabs; it should hold, but it is the only 3D in the study.
- **The GIF's weight.** Not measured: a 600 x 560 per-couple GIF of about 34 frames in flat fills should be small, but
  it has to be rendered per couple at send time, which is a build cost.
- **Whether "a key" lands for every venue.** It lands perfectly for hotels and country houses. A marquee field or a
  barn venue does not hand out keys, though a key tag still reads as "yours, kept safe".
- **The desk scale** (departure 3).

## Checks run against this file

- The measured gate (`audit-d`), at 1440 x 900 and at 390 x 844, all 17 states each.
- `shoot-gift.mjs --key=d`: every scene and variant at its sizes, the three twelve-still sequences, and videos to the
  session scratchpad; it fails on any console error, page error, failed or remote request, or sideways scroll.
- A scratch behaviour script (not committed): code custody and word scans for every scene and size, object
  proportion, the keyboard turn and its announcement, reversal mid-turn, Start within 140, the show view (QR size,
  focus, Escape, inert console), clipboard contents after each Copy, the shelf before and after, the stress labels,
  reduced motion as opacity-only fades of 220 or less, every animation on the ladder and within its budget, and the
  email's medium rules.
- The QR, compared module for module with the `qrcode` package at the same version and mask, and decoded from the
  shot frames.
