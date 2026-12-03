# Gift · B · The ticket

## Thesis

A plan is an admission for two: Glenmara House presents, the couple's names are the bill, and a stub says ADMIT
Two with a sealed serial beside it. The venue makes the ticket at the desk, the couple turn it over for the code and
the eighteen months set as a figure, and starting the plan tears the stub off at the perforation.

## The object

One ticket, built once at 300 x 600 (2:1, so never 1.50 to 1.70: it cannot be read as a bank card) and scaled with
`transform` for every size. A body of 450 and a stub of 150 meet at a perforation: two 12 px notches cut from the
edges and a row of half holes on a 12 px pitch. The notches and holes are real holes, cut with a CSS mask on the
paper, so the light behind the ticket shows through them. White paper, ink type, indigo only for the plan itself
(the ampersand and the seal).

| Part | Front | Back (couple only, and print) |
|---|---|---|
| Body head | `GLENMARA HOUSE` / `PRESENTS` (mono 11 caps), `A WEDDING PLAN` at the right | `YOUR PLAN` |
| Body bill | The names stacked, first name / indigo `&` / second name, at 64 (step down to 38, 28, 20 only when a line will not fit). One name: name and `&`. None typed: a 128 `&` and "Their names" (venue) or "For the two of you" (couple) | `18.` at 128/112, `MONTHS`, "From the day you start it, for the two of you." (the one length statement C4 allows) |
| Body foot | "A private place to plan your wedding day, in Signal Studio." Then `WEDDING` and the long date, only when it is known | `KEEP THE CODE` and how: Settings, under Access code; it starts one plan, the other of you joins from inside it |
| Stub | `ADMIT` / `Two` at 38; `CODE ON THE BACK` over a serial of ten bars (5 + 5) and an indigo seal; wordmark and `KEEP THIS STUB` | `YOUR CODE`, the code in mono 20, and Copy code |

- **The serial is not the code.** It is ten bars that stand for "a code exists". In `give` they are outlines and the
  seal is an empty ring ("Code, when made"); `mint` stamps them shut. No character of the code is ever on the front,
  so `mint` keeps C7.
- **Handover turns the stub, not the ticket.** On the venue's side the stub flips over like a split-flap (rotateX)
  to show "Their code". On the couple's side the whole ticket turns (rotateY) to its back. Two different hinges for
  two different people.
- **Sizes:** hero 300 (320 on the couple's desk page, 272 on their phone); about 200 in the phone hand-over (the
  master's plan-panel size, shown once); 150 beside the fields on a phone; 74 x 148 mm in print; 200 in the email.
- **No plan number, no venue count** on the object. Nothing on it is a chip, a network mark, a stripe, a 4-4-4-4
  group or a month/year date.
- **Light:** a radial pool of indigo at 22% to 0 and a white core at 7%, behind the ticket only, on screen only.
  Email and print draw it flat. The ticket's identity is its perforation and its typography, never the light.

## Scenes

- **give** (venue). Words left, the ticket right, both from the first frame. The headline and the ticket write
  themselves as Dara types; names stay whole (never broken at a hyphen). Hand-over is chosen; Email sits beside it
  disabled, marked `OFF`, with one sentence: "Email is not switched on for plans." The indigo button carries its
  consequence beside it: "This is plan 24 of 80. 56 will be left." Empty names: the field rings red, a sentence says
  nothing was made, the live region reads it, nothing is made. Phone: the ticket at 150 beside a 194-wide column of
  fields, the button full width below.
- **mint** (venue). "Made for Orla & Conor." with Show the link and code (P4) and Give another, live from the first
  frame; then YOUR PLANS THIS YEAR, `56.` beside the 80-square shelf (16 started, 8 given and not started with
  Clodagh & Marcus ringed red, ring on square 25), and the register with the new line marked NEW. The ticket stands
  where it stood in `give`, now sealed: "Sealed. The code shows when you ask for it."
- **handover** (venue, the moment after the press). The link (broken only after `redeem/`, the code never split),
  the code at 28, Copy link, Copy code, Show to the couple, Print the ticket, the email sentence, and "Shown by Dara
  Flynn at 10:41. That is noted in the plan's history." The ticket's stub is turned to show the code.
  `?show=1`: the view turned across the desk, ink, the ticket and a 264 px QR on white (210 on a phone), the link as
  text, Close. Escape closes it and focus returns to Show to the couple; the rest of the App is inert behind it.
- **print**. An A4 sheet that has just left the printer: front and back side by side, a cut line with the notches
  and the fold circle, a dashed fold, a dotted perforation, crop marks, and one sentence on how to cut and fold.
- **email**. A light letter with the ticket on its own ink mat, the greeting with the names, the sentence naming the
  venue, Start your plan, where it goes, then the code once with how to type it, the privacy sentence and the footer.
- **redeem / flipped** (couple, P1, P2, P3). Ink ground, "Glenmara House has given you a wedding plan." first, Start
  your plan (indigo) and Turn it over (a real button with `aria-pressed`), the ticket lit beside it. Pressing the
  ticket turns it too. `?names=0`: the 128 `&` and "For the two of you".
- **start**. The App's light sign-up page as a stand-in, reached through the tear.
- **gone**. A dashed outline of the ticket. Withdrawn: the whole ticket, empty. Started: the body, with the stub
  drawn apart from it and fainter, because someone else walked in with it.

## Motion script

Curves: E = `cubic-bezier(0.23, 1, 0.32, 1)` (arrive, answer); T = `cubic-bezier(0.77, 0, 0.175, 1)` (travel). Every
animation is WAAPI with `fill: backwards` (or `none` for paired legs), so the settled DOM is the designed still and
`at(ms)` can stop any frame. Opacity and transform only; 3D only for the two hinges, with backfaces hidden.

### mint, desk (done by 1340) · verdict: animate

The year gives up a square and the ticket is made from it.

| t (ms) | What moves | From → to | Duration, curve |
|---|---|---|---|
| 0 | the paragraph | 8 px below, transparent → rest | 360 E |
| 140 | square 24: its indigo ring leaves, the given outline arrives | ring 1 → 0; outline 0 → 1 | 140 E |
| 140 | an indigo square appears over square 24 and lifts | opacity 0, scale 1 → 1, 1.18 | 140 E |
| 280 | the square flies to the stub's seal: x on one track, y on an arc to an apex at 38% then down, size to the seal's, a quarter turn | seat 24 → seal | 560 T (arc: E up, T down) |
| 840 | the flying square goes | 1 → 0 | 80 E |
| 840 | the seal lands | scale 1.3, 0 → 1, 1 | 220 E |
| 840 | a ring pings off the seal | scale 1 → 3.2, 0.9 → 0 | 500 E |
| 840 + 16 n | the ten serial bars stamp shut, from the seal outwards | scaleY 0.25, 0 → 1, 1 | 220 E each |
| 840 | the ticket takes the stamp | y 3 px, scale 0.992 → rest | 220 E |
| 860 | the numeral rolls 7 → 6 | old up 0.25 em and out; new in from 0.25 em | 220 E |
| 860 | the ring closes on square 25 | scale 1.4, 0 → 1, 1 | 360 E |
| 980 | the register's new line | 12 px left, transparent → rest | 360 E |

Phone (done by 900): the square leaves seat 24 at 80, flies 560 T to the seal of the 150 ticket above, lands at 640;
the bars stamp together, no ping; ring 220; the line 540 to 900. Focus moves to the headline; the live region says
"Plan made for Orla & Conor. 56 plans left this year." The press, any key but Tab, and the wheel settle everything.

### handover (done by 700) · verdict: animate, small

| t | What | From → to | Duration |
|---|---|---|---|
| 0 | the press: Show the link and code | scale 1 → 0.98 | 80 E |
| 80 | the pressed button goes | 1 → 0 | 140 E |
| 140 + 40 n | the link row, the code row, the actions, the two sentences | 8 px, 0 → rest | 360 E |
| 140 | the stub turns on its own hinge to the code | rotateX 0 → −180 | 560 T |

Copy: the label becomes "Copied" at the button's kept width, a 12 px green check draws (dash offset 1 → 0, 220 E),
the live region says "Code copied." and the label returns at 1400 with a 140 fade. The clipboard holds exactly the
link or the code. Show view: opens 400 T (16 px rise and fade), closes 220 E.

### print (900) · verdict: animate once

The sheet slides out of the slot: `translateY(−100%)` → 0, 900 T. Reduced: a 220 fade.

### email image (1260, plays once) · verdict: animate, restrained

The stub drops 12 px and leans 1.5° at the perforation (560 T, from 140), then settles back (560 E, from 700). The
first and the last frames are the same whole ticket, so a client that shows only one frame shows the message.

### redeem arrival (2400, once per arrival) · verdict: animate

The ticket is handed across the table.

| t | What | From → to | Duration |
|---|---|---|---|
| 0 | Start your plan and Turn it over | live from the first frame | none |
| 40, 120, 200 | headline, paragraph, note | 12 px, 0 → rest | 360 E |
| 80 | the ticket appears | 0 → 1 | 220 E |
| 80 | the ticket rises from a tilt | y 72 px, rotateX 28°, scale 0.94 → rest | 900 E |
| 280 | the ampersand lands | scale 0.6, 0 → 1, 1 | 360 E |
| 400 | the indigo light comes up under it | scale 0.7, 0 → 1, 1 | 900 E |
| 700 | the white core | 0 → 1 | 560 E |
| 1480 | the stub nudges at its tear, once | y 9 px, 1.2° | 360 E |
| 1840 | and returns | → rest | 560 T |

The venue, the names and the line are legible by 600.

### the turn (900) · verdict: animate

`rotateY` 0 → 180, 900 T, on a 2600 px perspective. Through the same 900, the ticket lifts to 1.02 and back, and
the light under it narrows to 35% and dims to 55% at the edge-on moment, then returns (three-keyframe animations,
E per half). The hidden face is `inert` and `aria-hidden` from the start of the turn; the button's name becomes
Turn it back and `aria-pressed` true; the live region says "The back of the ticket is showing, with your code and
Copy code." A second press mid-turn reverses the running animations from where they are. Focus stays on the button.

### start (900) · verdict: animate

The stand-in is drawn at 0 under a layer that holds the ink ground and the ticket where it stood. The stub tears:
14 px across, 64 px down, 6°, 560 T from 80, and fades 140 at 500. The body rises 28 px and fades, 360 E from 360.
The ink lifts, 360 E from 400. The sign-up page's content arrives 8 px, 360 E from 540. The layer is removed (no
names remain). Navigation is within 140 of the press.

### gone (560) · verdict: restrained

The outline rises 12 px (360 E), then the kicker, headline and sentences at 80, 120, 160, 200.

### give · verdict: restrained

Nothing animates on its own. The ticket rewrites on every input with no transition (the venue never waits). Replay
types "Orla & Conor" at 80 ms a character so the writing can be seen.

## Reduced motion

`prefers-reduced-motion` or `?motion=off`: `html` loses `anim`; every moment's new parts fade in over 220 E and
nothing moves. The turn is a 220 cross-fade between faces with no rotation, still a button, still announced; the
handover stub simply shows the code; the print sheet and the start fade; the email image is the still. Checked:
every animation under reduced motion is opacity only and at most 220.

## The email

- **What ships:** the ticket image is per couple (it carries their names), so it goes as an inline attachment
  (`cid:`), a GIF of 1260 ms that plays once, with a PNG of its first frame for clients that want a still. Its first
  and last frames are identical and whole. In this study the image is drawn live inside `[data-email-image]` so it
  can be audited; nothing about it is a remote request.
- **Outlook on Windows** shows the GIF's first frame: the whole ticket (`?frame=first`).
- **Images off** (`?images=off`): the cell keeps its ink ground and height and shows the alt text, in white, as a
  sentence: "A ticket from Glenmara House: Glenmara House presents a private wedding plan for Orla and Conor. Admit
  two." Subject, preheader, greeting, the venue's sentence, the button, where it goes, the code and the footer all
  still read.
- **Dark mode** (`?mode=dark`): the image carries its own ink mat, so full-inversion clients leave it alone and the
  white ticket stays white; the letter goes to `#111111` with `#d4d4d8` sentences, `#a1a1aa` labels and `#3f3f46`
  rules (solid lock fallbacks, no alpha). The wordmark sits at 20 so its indigo dot passes on ink.
- **Medium:** tables with `role="presentation"`, one heading, `lang="en-IE"`, body text 16 or more, no flex, grid
  or positioning outside the image cell, 2.9 KB of markup, no base64. The button's `href` is the bare link. Live
  text is set in Geist with Arial and Segoe fallbacks and reads in both.
- **Subject (57):** "Your wedding plan, with the compliments of Glenmara House". **Preheader:** "Glenmara House has given
  you a private wedding plan. Start it whenever you are ready." From "Signal Studio". No code, no "redeem", no
  urgency, no length.
- **Plain text** (`?text=1`): greeting, the venue's sentence, "Start your plan:" and the link on its own line after
  the first 120 characters, the code line, privacy, footer.

## Print

A4 portrait, one side, `@page { margin: 0 }`. Front and back sit side by side at 74 x 148 mm each, so one fold puts
them back to back with the names out. The back carries `18.` at 96, the QR (34.1 mm with its quiet zone, a 27.4 mm
symbol: byte mode, error correction M, version 4, checked module for module against `qrcode` 1.5.4 for all eight
masks), the link broken after `redeem/`, and the code on the stub with "Or type it in Settings, under Access code."
In black and white the indigo prints as a mid grey; nothing depends on it.

## Proposals relied on

- **P1** the couple's page before starting (`redeem`, `flipped`, `start`).
- **P2** the venue's name on the couple's pages.
- **P3** the couple's names on the couple's pages; `?names=0` holds without them.
- **P4** Show the link and code on the given screen, as a press.
- **P5** print and a QR encoder in the App's bundle (the encoder here is about 120 lines, no service).
- **P6** the email option shown disabled.

## Departures, argued

- **"Admit Two" and "Presents".** The founder asked for a ticket; these two words are what make a ticket read as
  one, and neither is on the banned lists. The compliments line is bettered into the ticket's own grammar:
  GLENMARA HOUSE PRESENTS.
- **The couple's ground is ink (C9).** The ticket is the one lit object in a dark foyer, the way it sits on the
  venue's desk; starting is walking out of the foyer into the App's light sign-up page. The tear is that threshold.
- **"redeem" on screen, in the link only.** The route is the App's (`/redeem/<code>`) and the brief fixes the link,
  so it is shown exactly. No sentence, button or title uses the word. If the panel wants it gone, the route needs a
  new name in the build; the study does not invent one.
- **The register lines all read "By hand".** The fixture's sent plans would otherwise imply email works today (T6).

## What I am least sure of

- Whether the square's flight from the shelf into the stub reads at a glance at a busy desk, or is only seen on
  replay. It is fast (560) and the stamp is the moment that lands; it may want the ping on the phone too.
- The 150 px ticket beside the phone's fields is a picture of the object; its small print is not legible at that
  size (the names are, at 32). It is the object at its own small size, never a different drawing.
- The gone outlines. They carry the story (the stub went with someone else) but are the quietest frames here.
- Pressing the ticket itself to turn it, as well as the button. It is generous, but on a phone a swipe might be
  expected; the study does not do gestures.
- The start stand-in is a placeholder for the App's real sign-up page, which this study cannot draw.

## Checks run on the final file

- `audit.mjs --lab=gift/audit-b --viewport=1440x900`, `--viewport=390x844`, and the email states at `600x1100`:
  every total zero, exit 0.
- `shoot-gift.mjs --key=b`: every frame, the three sequences and the three videos, no console error, failed or
  remote request, or sideways scroll.
- A scratch truth script (T1 to T10): word scans per scene and title; code custody in text, attributes, title,
  address and storage; no other couple's name in the show view or the couple's scenes; the object's proportion in
  every scene (2.00); names never overflow and stay on the ramp; email display, position, size, headings, language
  and the first 120 characters of the plain text; QR sizes; ladder durations and the two curves during every
  replay; reduced motion; Enter and Space on the turn; Escape and focus return; exact clipboard after each Copy;
  the shelf before and after `mint` (80 squares, 16 started, 8 given, square 25 ringed, `56.`).
