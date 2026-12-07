# Gift · the shared brief

Written 3 December 2026 on `design/venue-console-gift`, a task worktree cut from `design/venue-console-directions`
at `c44f4918` (the founder's Ink lock). Four designers each build one direction from this file. It is a design
study on invented data: no merge, no deploy, no real venue or couple, nothing sent.

Round two builds one file to this brief: the hybrid, `gift/gift-h.html`, whose object is a card inside a sealed
envelope. Where a rule below names the envelope, the card or the seal, it means the hybrid's. The round two
amendments are made in place, and section 15 lists each one with where it sits.

Read before building, in this order: `../lock.md` (the pick, the founder's words 1 to 14, the Ink lock);
`../visual/SPEC.md` (2 lock and roles, 3 type, 5.3 the plan card, 5.4 the shelf of 80, 5.10 the give form, 9
motion, 12 the truths); `../visual/LANGUAGE.md` (the technique learned from the founder's decks);
`../visual/k8.html` (the Ink treatment the founder picked, with the card and the gift moment this study replaces);
`../fixture.js`; and `REFERENCE-NOTES.md` in this folder (what an email can carry, and the reference screenshot).
Where any of them differs from this brief on the gift, this brief wins. Section 3 names every such difference.

---

## 1. The founder's words

3 December 2026, verbatim. The founder sent a screenshot of a dark payments dashboard with it (section 11).

> "I've sent a screenshot here as well, something like that we can, just like a little bit of quick inspiration for
> this console and how things could look or whatever. Obviously, no need to take stuff if we don't want it or need
> it. You don't have to do direct copies or anything, just a tiny little bit of inspiration. Additionally,
> something that I was thinking that we could do is for the gifting a plan or something to someone, maybe having
> something like some sort of maybe a Signal Studio invitation card. Maybe it looks like a kind of a credit card is
> generated or whatever, and is redeemed by the user. Or I'm just thinking that we could do a pretty cool animation
> with something like that, or maybe a ticket or something, some sort of an animation, really cool world-class
> design. So we're going to generate a code, or here's your invite, and it's like a Signal Studio kind of credit
> card looking thing, and they're able to click redeem or whatever, and it flips around the card, maybe copies the
> code, or they're able to just click and open it from the email, things like that. I don't know, I'm just looking
> to make the user experience for this really visually impressive and delightful. I love the whole, your plans this
> year, 57 or whatever, and where we have to see the boxes on the right. I like that, but the actual kind of
> graphic asset itself for the with compliments of Glenmara House or whatever it is, I think we can do better.
> Let's delight with some animation and user experience. Think about the user experience overall, when the venue
> actually create or give a plan or gift a plan or generate whatever. How does it look and feel for the venue to do
> it? Is it cool, visually impressive, whatever? And then that it feeds into an email that's sent from Signal
> Studio to them, and inside in the email they get their card animation being you've been invited, or compliments
> of whatever hotel, blah blah blah, you have been gifted Signal Studio membership for the next 18 months, whatever.
> Maybe an animated card in the email that they can click and redeem, or maybe click a link to begin signing up or
> whatever, something like that. Yeah. I just think it's a good opportunity right now to delight and impress on the
> venue side and user experience side and world-class design side. Remember, the kind of aesthetic that we're going
> for. I've given you the 3 decks. I like the ink version that you've done. Well, I just think that we can get this
> up to truly world-class in terms of motion, animation, design, user experience, delight."

Earlier the same day, asked about emailing couples: "Yes, link only for now."

---

## 2. What the founder is asking for

- **An object worth receiving.** The plan card is reopened. The founder wants a Signal Studio object the couple receives: made
  in front of the venue, carried by link, print and later email, opened by the couple, turned over to show its code,
  and started. A card, a ticket or another object. It may borrow a card's feel. It must never read as a payment
  card, because a couple who thinks they are being charged or phished will not open it (T3).
- **The venue's moment.** Giving a plan should feel like making something, at a busy desk, without waiting.
  "Your plans this year", the numeral and the shelf of 80 stay; the square that leaves the shelf becomes part of the
  gift.
- **The couple's moment.** The email, the page the link opens, the turn, the start. The original brief kept the
  couple's side out of scope; the founder's message brings the couple's email and redeem page into this study. The App's
  redemption behaviour does not change, only how it looks and feels (section 5).
- **The bar.** World class in motion, design and experience, inside the Ink look the founder picked and the decks' grammar:
  one idea, one object at a scale you cannot miss, counts drawn as things you can count, one curve, and every moment
  lands.

**What stays settled:** the pick (`lock.md`), the Ink lock, the counter and the register, the shelf of 80 and the
numeral, the privacy boundary, the App's behaviour, and every truth in section 7.

**The winning object replaces the plan card everywhere the master draws it**: the counter, the given moment, the
plan panel (about 200 wide), and print. It must hold at those sizes too (T9).

Objects worth trying, not binding: stationery (A6, square or landscape); a ticket whose stub holds the code; an
envelope that opens to the card; a folded card that opens; a tag or a seal. Choose one object and carry it through
every scene.

---

## 3. Conflicts, named and settled for this study

| # | The sources say | This study does | Can change it |
|---|---|---|---|
| C1 | SPEC 5.3, LANGUAGE 5.6 and 8: the card is portrait white stationery; never landscape, a tilt, a dark or indigo ground, a gradient, sheen, or a code on its face; "credit-card plans" are on the list of what not to do | The founder reopens the object. Any form, orientation, ground and finish on the lock; a code may sit on its back. What stays is T3 (not a payment card), plus one rule from REFERENCE-NOTES 1.2: no moving sheen or glint across the face, because the stock gift-card sweep reads as a payment card and as phishing | Founder |
| C2 | SPEC 2.2: no gradient, glow, blur or drop shadow on screen. SPEC 2.3: indigo is never a large area | For the object and the light around it only: gradients between lock colours, light drawn as lock colours at an alpha (gradients and box shadows), and indigo as the object's ground or light, since the object is the plan being given (indigo's one meaning). The console chrome around it keeps SPEC 2 to 5 exactly. One light, from the top left. A still floor and a contact shadow are part of the object. No highlight moves with the turn | Founder |
| C3 | `lock.md` and the lab draw "Sent by Signal Studio for Glenmara House"; REFERENCE-NOTES 1.5 recommends it. The App's build design forbids a sender line: decision 37 in `docs/projects/venue-console/DESIGN.md` "governs over any lab or lock text", and the planned email test refuses `/Sent by/i` | No "Sent by" line in the email. The inbox above it shows From **Signal Studio** (the build design's recommendation for question F11), and the venue is named in the subject and in the first line | Founder (Q1) |
| C4 | The founder: "membership for the next 18 months". REFERENCE-NOTES 1.7 lets the email say "18 months from the day they start it". The App's planned email test: "names no sender and promises no term" (DESIGN.md 5.3, 9.1) | The email states no length. The redeem and flipped scenes may say, once, "It runs 18 months from the day you start it." Never "for the next 18 months", a countdown or an end date before a start | Founder (Q5) |
| C5 | REFERENCE-NOTES rules 5 and 1.7: the code never appears as text in the email. The task's custody list allows the email only inside the link. The scene list asks for "the code in text as a fallback". The App's email puts "the link and the code" after the first 120 characters of its text (DESIGN.md 5.3, step 4) | The code appears once as text, below the button, with how to use it (in Settings, under Access code). Never in the subject, the preheader, the image, or the first 120 characters of the plain-text part. A delegated reading; removing it leaves the code only inside the link | Founder or build owner (Q6) |
| C6 | DESIGN.md decision 39 hides the email option while `PLAN_EMAIL_ALLOWED` is false; SPEC's `noemail` draws it disabled | Shown, disabled, and said plainly to be unavailable (the scene list asks for it) | Build owner (P6) |
| C7 | DESIGN.md decisions 15 and 33: the given page never shows a code on arrival. Showing it is a press that writes a record entry first, and the press lives on the one-plan page | `mint` never shows a character of the code: the code is set sealed. `handover` is the moment after the press. A direction may also put the press on the given screen | Build owner (P4) |
| C8 | The scene list draws `redeem`, `flipped` and `start` as a page the couple meets before starting, with their names. The App has no such page (section 4), and the redeem page may never read the console's tables, where the names live (DESIGN.md invariant I7) | Drawn as asked, as a proposal (P1, P3). Every couple scene also renders `?names=0`, the reading the App could build, and must hold there | Founder and build owner (Q7) |
| C9 | `lock.md`: the venue console is dark; the rest of the App stays light | The couple's pages may take either Ink ground. A dark couple page departs from "the rest of the App stays light"; the direction argues it in its notes | Founder (Q8) |
| C10 | LANGUAGE 6 and SPEC 9: the given moment is done by 1400 | Venue moments keep 1400. The envelope arrives sealed and waits, and the couple open it. The couple's opening may run to 2400, once per arrival, counted from their press. The email's image keeps 1400 (REFERENCE-NOTES 1.2). Section 9 | Founder |

---

## 4. The real journey today

From the App worktree `feat/venue-console` at `babb9aef`, read 3 December 2026. **Built** means in the App's source
at that commit. **Designed** means specified in `docs/projects/venue-console/DESIGN.md` and not built yet. The
console's screens are not built (they wait on the look); its server design is complete.

### 4.1 The venue

| Step | Where | What happens | State |
|---|---|---|---|
| 1 Home | `/app/venue` | The counter ("Who is it for?", the field, Give a plan), the shelf and the register | designed (SPEC 6) |
| 2 Give | `/app/venue/give?key=<request key>` | Names, wedding date, how it reaches them. The server makes the key; a retry with the same key makes nothing new (I8). While `PLAN_EMAIL_ALLOWED` is false the email option is hidden (decision 39). Review mode shows the held email look at `?state=email-held` | designed |
| 3 The give | `givePlansAction` | One transaction makes the plan, takes one of the 80 and writes the record (I4). No result carries a code | designed |
| 4 Given | `/app/venue/given/<request key>` | The lines of that give, in order. No code or link on this page; each line links to its plan (D47, decision 33) | designed |
| 5 Hand it over | `/app/venue/plans/<plan id>` | A press runs `revealHandoverAction`: it writes `plan_handover_read` first, allows 120 an hour, and refuses a plan that has started or been withdrawn, or a cancelled venue. The link is shown as text and never as something to open, because opening it while signed in would start the plan (5.4). Copy link, Copy code. Held in the page's memory only | designed |
| 6 Print and QR | none | "Print the card" exists only in the lab (`master.html`, A6). No QR anywhere | lab only, and new |
| 7 The email | `buildPlanEmail`, `send.ts` | Built and held: `PLAN_EMAIL_ALLOWED = false` everywhere until question F18 is answered. Sent from the App's one sender (`RESEND_FROM`, default "Signal Tasks"). Its test: the link and code after the first 120 characters of the text, no sender named, no length, nothing on the shared ban list (T2) | designed, held |

### 4.2 The couple

| Step | Where | What happens | State |
|---|---|---|---|
| 1 The link | `https://app.signalstudio.ie/redeem/<code>` | Carried by a text message, a QR, print or email | designed (`redeemLink`) |
| 2 Hand-off | the proxy | Before sign-in runs, the code goes into a cookie (httpOnly, Secure, path `/redeem`, about 30 minutes) and the answer is 303 to `/redeem/continue` with no referrer, so no later address holds the code (decision 38) | designed. At `babb9aef` the page sends a signed-out visitor to `/sign-up?redirect_url=/redeem/<code>`, with the code inside the address |
| 3 Sign up | `/sign-up?redirect_url=%2Fredeem%2Fcontinue` | Clerk's sign-up, or sign-in. It cannot see the code | built page, designed address |
| 4 Continue | `/redeem/continue` | Signed in: reads and clears the cookie, then 303 back to `/redeem/<code>` once | designed |
| 5 Redeem | `/redeem/<code>` | A signed-in visit starts the plan at once (`redeemCompCodeAction`), 548 days from that moment. The result card: "Redeemed", "You're on Wedding suite until <date>.", the code in mono, "Open the workspace". Page title "Redeem, Tasks" | built |
| 6 Their plan | `/app/tasks?welcome=venue&v=<venue slug>` | The wedding template applied; a welcome card names the venue | built |
| 7 Dead ends | `/redeem/<code>`, after signing in | Withdrawn by the venue: "This access is no longer available." Started on another account: "All redemptions on this code are used up." Mistyped: "We don't recognize that code." The same account again: success | built |
| 8 Typing the code | Settings, under Access code | "Redeem an access code you received from Signal Studio or your venue." | built |
| 9 Analytics | `/redeem`, `/invite` | To be outside analytics with no referrer (decision 38). At `babb9aef` `/redeem` still loads the analytics tag (REFERENCE-NOTES 1.9) | designed |

A venue code starts one plan for one account (its quantity is one). The second person joins through the plan's own
project invitation, never through the code. Studio's site also has `signalstudio.ie/redeem/<code>`, a page that
looks a code up before sign-in (seen on Studio's main checkout); the console's link does not use it.

### 4.3 The scenes against the real journey

| Scene | Real counterpart | What this study changes |
|---|---|---|
| `give` | 4.1 steps 1 and 2 | look and feel |
| `mint` | 4.1 step 3 into step 4 | look and feel; still no code on arrival |
| `handover` | 4.1 step 5 | look and feel; showing the code stays a press (P4 puts it on Given too) |
| `print` | 4.1 step 6 | new (P5) |
| `message` | 4.2 step 1, the link carried by a text message | new: a stand-in for the thread on the couple's phone; the link's preview is a proposal (P10) |
| `email` | 4.1 step 7 | look and feel; still held |
| `redeem` | none: the couple meets sign-up first (4.2 steps 2, 3) | proposal (P1, P3) |
| `flipped` | none | proposal (P1) |
| `start` | the hand-off into sign-up (4.2 steps 2 to 4) | look and feel of the hand-off (P1) |
| `home` | 4.2 step 6 | new: a stand-in for what arrives with the gift; the kept card is a proposal (P11) |
| `gone` | 4.2 step 7 | look, feel and words |

---

## 5. What this study may change, and may not

**May change:** the look, the motion, the words (within T2), the object, the composition of give, given and
handover, the email's design (subject, preheader, body, image, plain text), the printed card, the result and
dead-end cards, and the moment between a press and the next page.

**May not change:** when and how a plan is made (one request key, one transaction); showing the code as a press
with its record entry and its limit; that a started plan shows no code and cannot be withdrawn; what any page reads;
the link's shape; the hand-off and its cookie; when a plan starts (a signed-in visit to `/redeem/<code>`); the
length (548 days from the start); the attempt limits; analytics off on `/redeem` and `/invite`; the routes; the
sender; the email switch; the shelf's arithmetic.

**Proposals** a direction may draw. Each is named in its notes as needing a build decision:

- **P1 · A page the couple meets before starting** (`redeem`, `flipped`, `start`). It needs a route that shows
  something before a plan starts and a press to start, in place of starting on a signed-in visit. In its favour:
  link scanners open links before people do, so a press to start is safer (REFERENCE-NOTES 1.8). Where it lives,
  and what it may read before sign-in, are build decisions. The App deliberately offers no lookup before the attempt
  limits run (`src/server/actions/comp.ts`, lines 225 to 228).
- **P2 · The venue's name on the couple's pages.** Each venue code's own record carries the venue's name
  (`sponsor_name` in the code's notes), so redemption can read it without console code. The page needs one more
  field.
- **P3 · The couple's names on the couple's pages.** They live only in the console's own table, which redemption may
  never read (I7). Not buildable as the App stands, hence `?names=0`.
- **P4 · Showing the code from the given screen** as well as from the plan page. Still a press, never on arrival.
- **P5 · Print and QR in the App**: a print view and a QR encoder in the bundle. Never a QR service.
- **P6 · The email option shown disabled** rather than hidden while email is off.
- **P7 · Changing a couple's names or wedding date after a give,** while their plan is not started. Their link and
  code stay the same.
- **P8 · A "marked handed over" flag on a plan,** set by the venue and shown in its register.
- **P9 · A check for a couple who already have a plan,** when the venue types their names again.
- **P10 · The link preview's tags,** on the page the link opens: a title, the site's name and one generic image, the
  same for every plan, with no couple's name, initial or code in any of them. A title that names the venue rests on
  P2.
- **P11 · The card kept inside the plan,** on the first screen the couple meet after starting. With their names and
  date on it, it rests on P3.

P7 to P11 were added for round two. Each is a proposal for the App with work behind it, and the study draws it only
as a proposal.

---

## 6. The scenes

Exactly these eleven: the nine of round one, and `message` and `home`, added for round two. One object travels
through all of them. The sizes under each scene are the sizes its frames are shot at; the gate (section 13) also runs
every scene at each of the gate's nine sizes. Dara Flynn is at Glenmara House's front desk on Wednesday 14 April
2027 at 10:40, and the couple are Orla & Conor (section 8).

### `give` · the counter

- **For the venue:** Dara types two names and, in the same instant, sees the thing they will receive take shape. She
  chooses how it reaches them and makes it, in under a minute, unaided.
- **For the couple:** if they are at the desk, they watch their names become the object.
- **Must show:** the counter inside the App's shell (the rail at 1440; the top bar and the row of places at 390, SPEC
  4.1). "Who is it for?" (it may rewrite itself to name them, SPEC 5.10). The names field holding "Orla & Conor",
  and the wedding date "10 June 2028" in its optional field. The object taking the names as typed, on every input
  event, in the same frame; initials keep their accents; the object with nothing typed is designed, never blank. How
  it reaches them: **hand it over** chosen (a link and a code to copy, show, text or print), and email visible but
  unavailable, with one plain sentence that promises no date and blames nobody. The one indigo give action, in plan
  words, with its consequence in the venue's numbers ("This is plan 24 of 80. 56 will be left."). Bad input makes
  nothing: pressing with no names marks the field and says why (SPEC 5.13).
- **Motion:** typing is instant. A changed initial may settle over at most 140. The switch thumb travels 220.
  Nothing else moves.
- **Sizes:** 1440 x 900, 390 x 844.

### `mint` · the moment the plan is given

- **For the venue:** proof at a glance that a real plan was made, that it took one of this year's 80, and that it is
  in the register, with the next step already in hand. This is where "Is it cool, visually impressive?" is
  answered, and Dara must never wait on it.
- **For the couple:** the object made here is exactly the one they will receive.
- **Auto-plays on load.** Settled, it must show:
  - The object made: finished, named, from Glenmara House.
  - The code set but sealed: its place on the object made and closed, with no character of the code anywhere in the
    page (C7).
  - "Your plans this year": square 24 leaves "left" and is drawn as given and not started; the indigo ring moves to
    square 25; the numeral rolls 57 to 56, only the changed digit; the shelf still shows 80 squares. The square's
    journey is part of the moment: the square may travel into the object (the plan is made from the year), or the
    object may send a copy into the square (SPEC 9.3). Either way it ends as above.
  - The register's new line, marked as new: Orla & Conor · Wedding 10 Jun 2028 · Not started · Not handed over yet.
  - The next step, live from the first frame: the press that shows the link and code, and "Give another".
  - The live region says once: "Plan made for Orla & Conor. 56 plans left this year." Focus moves to the headline.
- **Motion:** at most 1400 to still at 1440, at most 900 at 390. Any key, press or wheel settles everything at once.
  Nothing is disabled while it plays.
- **Below 1200 wide:** the shelf is compact and still holds all 80 squares (T10). From 768 to 1199 the year sits in
  the left column, after the screen's actions and before the register, with tiles of 12 px. On a phone the order is:
  the kicker, the headline, the two actions and their note; then the envelope with the year beside it; the legend;
  the sentence on what was made; the register. A phone's tiles are 9 px, and 7 px under 390 wide. Under 360, the
  reflow case, the year stacks under the envelope with tiles of 12 px. The square's flight runs at every size.
- **Sizes:** 1440 x 900, 390 x 844.

### `handover` · at a busy desk, or on the phone

- **For the venue:** get the plan to the couple in one move, whichever way suits them: across the desk, by text
  message, read aloud on a call, or on paper.
- **Shows the moment after the press** that reveals the link and code. The replay shows the press itself. The
  sealed state before the press (`?press=0`) is a must-show still. The envelope stays sealed in both states.
- **Must show:**
  - The link as text (mono, breaking only after `/`), never as something to open, with Copy link.
  - The code, large enough to read across a desk and aloud on a call, exactly as it is (`VENUE-RCNW6-GFTH8`, its own
    dashes, never regrouped), with Copy code.
  - **Show to the couple:** a view Dara can turn towards them, holding the QR (the link only) large, the object and
    their names, and nothing about any other couple. It opens with `?show=1`; Escape closes it and returns focus.
  - Print the card.
  - **Copy a message:** one sentence and the link, ready to paste into a text message. The sentence is a proposal
    until the founder approves its words, and is marked as one.
  - A line to read out on a call.
  - **Done**, which marks the plan as handed over (P8), and **Give another**.
  - While the plan is not started: **Change their names or date** (P7) and **Take it back**.
  - Email unavailable, in one plain sentence, with no promise of when.
  - Copy: the label becomes "Copied" at the button's kept width, a 12 px `#10b981` check draws over 220, and it
    reverts at 1400. The live region says what was copied. The clipboard holds exactly the link
    (`https://app.signalstudio.ie/redeem/VENUE-RCNW6-GFTH8`), exactly the code, or exactly the message: one sentence,
    one space and the link.
- **Sizes:** 1440 x 900 and 390 x 844, each also with `?show=1` and with `?press=0`.

### `print` · the printable card

- **For the venue:** a card Dara prints on the desk's A4 office printer and hands across the desk, that looks as if
  it came from Glenmara House and Signal Studio, not from an office printer.
- **For the couple:** they can start from the card alone, months later.
- **Must show:** the object, their names, the venue, the QR (the link only), the code, and one line on how to start
  (scan it, or type the link). On screen at 1440 x 900, the sheet as it leaves the printer.
- **Print rules:** `@media print` shows only the card and sets `@page`. It fits one side of an A4 sheet (the card at
  A6 with crop marks, or a fold). No ink sits within 8 mm of the sheet's top or side edges or within 14 mm of its
  bottom edge, and where the sheet folds none sits within 8 mm of a fold, except the fold's own marks. Text under
  17 px is solid ink, never a tint. The paper carries no length line. It reads in greyscale, since most office
  printers are mono lasers: the QR and the code are pure ink on white, and no solid ink or indigo area covers more
  than a quarter of the card's face. No motion in print. The object here is in flat lock fills (T9).
- **Sizes:** 1440 x 900, plus the printed page.

### `message` · the text as it lands on their phone

- **For the couple:** the plan reaches them as one message from the venue, with a link that shows what it opens.
- **A stand-in, labelled as one,** for the thread on the couple's phone. It copies no real app.
- **Must show:**
  - The message exactly as `handover` copies it: one sentence, one space and the link, character for character. The
    sentence is a proposal until the founder approves its words, and is marked as one.
  - The link as text, in the bubble only (T4). It is not something to press there, and its address is in no
    attribute.
  - Under the bubble, the preview a messaging app would build for the link: an image of the sealed envelope with
    nothing printed on it, a title, and app.signalstudio.ie. No couple's name, no initial and no code is in the
    image, the title or any attribute. The preview is the App's to build and is drawn as a proposal (P10).
  - When it arrives: today, 10:42 (section 8).
- **Motion:** none. It opens settled. Pressing the preview opens `redeem` in its first, sealed frame.
- **Sizes:** 390 x 844, 1440 x 900.

### `email` · as it would arrive

- **For the couple:** they recognise the venue at once, see the object, and know what to do. Nothing looks like a
  charge or a scam.
- **Must show:**
  - Above the email, the inbox as it arrives: From **Signal Studio** (C3), the subject, the preheader.
  - The object as the email's image. Its first frame carries the whole message: the venue, what it is, and the
    names if the image carries them. The image is also a link, with the same `href` as the button.
  - One button, "Start your plan": live text, indigo fill, white label, at least 44 tall, its `href` exactly the
    redeem link. Under it, in words, where it goes ("It opens app.signalstudio.ie.").
  - The code once as text, below the button, with how to use it (C5).
  - At most one sentence on what the venue can and cannot see (T5). No sender line (C3). No length (C4).
  - The plain-text part, shown with `?text=1`.
- **Dark:** `?mode=dark` is the direction's own dark render. The notes say what a full-inversion client (Gmail on
  iPhone, Outlook on Windows) does to it and why it still reads (REFERENCE-NOTES 1.3).
- **Sizes:** 600 x 1100 and 390 x 844, each also `?mode=dark`; 600 x 1100 also `?frame=first` and `?images=off`.

### `redeem` · the link opens on a phone

- **For the couple:** the moment it becomes theirs. The envelope arrives sealed and waits, with the venue and their
  names, one line on what this is, and one primary action, "Start your plan". The couple open the envelope
  themselves, and the card comes out. Once the card is out, how to turn it over is obvious.
- **Must show:** the object, Glenmara House, Orla & Conor, the one line, the action, and, once the card is out, the
  way to turn it over. It may say once "It runs 18 months from the day you start it." (C4). It never shows the
  venue's numbers. `?names=0` holds without the names (P3).
- **On a phone:** where the card at its M size would not otherwise fit, the heading steps from 28/36 to 20/30, and
  the sub line and the privacy line may sit below the first screen. The length line stays on the page once. The way
  to turn the card is one compact labelled control under the card. The hint string written for coarse pointers is
  retired.
- **Motion:** the opening takes at most 2400 to still, counted from the couple's press. The action is present and
  live from the first frame throughout. The way to turn the card is shown once the card is out and is live at 2400.
  The venue, the names and the line are legible by 900 from load.
- **Sizes:** 390 x 844, 1440 x 900; 390 x 844 also `?names=0`.

### `flipped` · the object turned over

- **For the couple:** the back holds the code and the way in.
- **Must show:** the code exactly, in mono, with Copy code; Start your plan; one line on the code (keep it to type in
  later, in Settings under Access code; it starts one plan, and the other person joins from inside it); a way to
  turn back. Turned by tap, click or keyboard, and announced (T8).
- **On a phone:** the way to turn is the same compact labelled control under the card as on `redeem`.
- **Motion:** the turn takes 560 to 900 on the travel curve. A second press reverses from wherever it is.
- **Sizes:** 390 x 844, 1440 x 900; 390 x 844 also `?names=0`.

### `start` · after Start your plan

- **For the couple:** a clear, calm hand-over to making their account, with the object kept in view or in mind.
- **Must show:** the object settling (the direction's gesture), then one sentence ("Make your account, and your
  plan starts.", or better). It ends on a neutral stand-in for the App's sign-up page, labelled as such, with no
  input fields and no Clerk marks. The stand-in's object is the square that seals the envelope, alone and whole,
  with no ampersand and no names. That page shows no code and no names, because it cannot know them: the code sits
  in a cookie that only the `/redeem` paths read.
- **Motion:** navigation begins within 140 of the press. The moment takes at most 900 and covers the load; it never
  holds the next page.
- **Sizes:** 390 x 844, 1440 x 900.

### `home` · the first screen inside their plan

- **For the couple:** what they were given is still there once they are in: who it is from, that their plan has
  started, and one first thing to do.
- **A stand-in, labelled as one,** for the first screen inside their plan. It draws only what arrives with the gift
  and leaves the rest of the App's screen as a labelled blank. It designs nothing of the App's own first screen.
- **Must show:** Glenmara House named, with the square that sealed their envelope beside the name, alone and whole,
  and no second square on the page; a heading for their plan; that it has started; their wedding date, or with
  `?names=0` a line asking them to add it; the card they were given, kept inside the plan, which is a proposal (P11,
  and P3 for its names and date); one first step, adding their partner from inside the plan, drawn as a line and
  not as a control. No code, no link, no length and none of the venue's numbers.
- **Motion:** none. It opens settled.
- **Sizes:** 390 x 844, 1440 x 900; 390 x 844 also `?names=0`.

### `gone` · a link that no longer works

- **For the couple:** a kind, clear dead end that leaves them knowing what to do. They meet it after making an
  account (4.2 step 7), so it must not feel like a trap.
- **Must show:** `?why=withdrawn` (the default; the venue took the plan back) and `?why=started` (it was started on
  another account). What happened, in one sentence. One next step: for withdrawn, ask whoever gave it to you; for
  started, if it was your partner, ask them to add you from inside the plan. Signal Studio's help address
  (hello@signalstudio.ie, as the App shows today). No code, no names, no venue (P2 would allow the venue).
- **Order and object:** the words come first at every width, and the object second. Under 768 wide the envelope is
  at its S size. For a started plan the object is an opened, lined envelope with the seal's blind bed and no seal.
- **Motion:** arrival at most 560. No celebration and no drama.
- **Sizes:** 390 x 844 and 1440 x 900, each for both readings.

---

## 7. The truths, as testable rules

**T1 · Look: Ink, locked.**
- Colour: only these, at any alpha, in CSS and SVG (fill, stroke, `stop-color`): `#111111` `#4f46e5` `#ffffff`
  `#6f68ee` `#4338ca` `#6366f1` `#fafafa` `#f4f4f5` `#3f3f46` `#71717a` `#d4d4d8` `#a1a1aa` `#0f0f10` `#161618`
  `#1d1d20` `#10b981` `#f59e0b` `#ef4444`. Gradients only between them. System colour keywords are allowed inside
  `@media (forced-colors: active)` and nowhere else. No `filter`, `backdrop-filter`,
  `mix-blend-mode` or `color-mix()`, and no `opacity` used to dim text (the gate cannot see it).
- Type: Geist and Geist Mono from `../fonts/Geist.woff2` and `../fonts/GeistMono.woff2`, weights 400 and 600, sizes
  11, 12, 13, 15, 16, 17, 20, 28, 38, 64, 96, 128 and 288 only, an explicit line height on every text element. Mono
  never carries a sentence.
- Radii 0, 2, 4, 6, 8, 10, 12, 16, 24 or 999; a radius never animates (scale with transform).
- Durations and curves from section 9 only, in CSS transitions, keyframes and the Web Animations API alike.
- WCAG AA contrast for every text node on its real backdrop.
- CSS, inline SVG and the Web Animations API only: no libraries, no remote requests, no images from the web, no
  `position: fixed`.
- Boldness comes from scale, composition, type, the object, light drawn in lock colours at an alpha, and motion.
  Never from a new colour. The console chrome keeps SPEC 2 to 5; the object takes C1 and C2.
- *Test:* the elevate audit at every scene and size reports nothing; a scan of the file finds no colour literal off
  the list; `document.getAnimations()` during each replay lists only ladder durations and the two curves; no request
  leaves the file.

**T2 · Words.**
- "Plan" for what a couple receives. Never on screen, in the title or in the email: membership, member, licence,
  license, subscription, voucher, coupon, gift card, card number, credit, balance, seat, invitation or invite (the
  App's words for joining someone else's project), redeem, redemption, claim, unlock, activate, generate, mint,
  issue, expires, expiry, valid.
- Length only as C4 allows. Never "for the next 18 months", "three months after", a countdown or an end date before
  a couple starts.
- No price: no €, no sum of money, and no "free", "paid", "cost", "charge" or "reduced rate".
- In the email and the venue's sentences, nothing on the App's shared ban list: `/Signal Studio will|in touch|will
  reply|arrange/i`, `/Sent by/i`, `/€|discount|reduced rate/i`, `/\bVAT\b/`, `/licen[cs]e/i`, `/GDPR|complian/i`.
- Plain, active, sentence case. No exclamation marks, no em or en dashes as punctuation, nothing from the banned
  lists in `studio/BRAND.md` section 3.
- The venue is named in the first line a couple reads. "With the compliments of Glenmara House" may be bettered.
- A couple never sees the venue's numbers (plan 24 of 80, the allowance, plans left).
- Names appear exactly as typed, with their accents.
- *Test:* a word scan of each scene's visible text, its page title, and the email's subject, preheader, HTML and
  plain text.

**T3 · Not a payment card.**
- None of: a chip or its contacts, a contactless mark, a card-network mark or lookalike, a hologram, a 16-digit or
  4-4-4-4 number layout, "valid thru", any month and year date (MM/YY), a cardholder line in capitals at the foot,
  a magnetic stripe, a signature panel, a three-digit block.
- The object's proportion is not between 1.50 and 1.70 in either orientation (a bank card is 1.586).
- No moving sheen or glint across the object's face (C1).
- The code is shown exactly as it is, never regrouped.
- Nothing in the journey asks for money, a card or bank details. No urgency.
- *Test:* the object's box measured in every scene; a scan for the word list, for `\d{2}/\d{2}` and for groups of
  four digits; at the panel, every seat answers from the `email` and `redeem` frames at 390: "would a couple think
  this charges them?"

**T4 · Code custody.**
- The code (`VENUE-RCNW6-GFTH8`) and the link appear as text only in `handover` (after the press), `print`, `email`
  (once, below the button, C5), `redeem` (on the back face) and `flipped`. Never in `give`, `mint`, `start` or `gone`.
  The link may also appear as text in `message`, in the bubble only and never in the preview.
- On the couple's page the code enters the document at the first turn to the back, not from load.
- Never in the page title; in any element attribute (`aria-*`, `title`, `data-*`, `value`, `alt`, `id`, `class`)
  except the `href` of the email's button, of its text link and of the link around its image; in an image source;
  in the study's own address; in console output; or in storage.
- A QR carries exactly the link. It is drawn as inline SVG by an encoder in the file: a true encoding (byte mode,
  error correction M or higher, a four-module quiet zone), ink on white, at least 168 px across in the show view and
  25 mm in print, with nothing laid over it. A decorative pattern fails.
- The email's subject, preheader, image, and the first 120 characters of its plain text hold no code.
- Analytics are off: none anywhere in the study, and any proposal for the couple's pages keeps `/redeem` outside
  analytics.
- *Test:* per scene, search `document.title`, every attribute, every image source and `location.href` for the code
  and each of its parts (`RCNW6`, `GFTH8`); search the visible text per scene; read the clipboard after each Copy;
  decode the QR from the `handover` and `print` frames before the founder sees them.

**T5 · Privacy.**
- The venue's scenes show only what the venue entered (the names, the wedding date) and the plan's state and day. A
  hand-over needs no couple's address, so none is shown on the venue side.
- Nothing inside a couple's plan appears anywhere.
- The show view and every couple scene hold no other couple's name, date or code, in text or in attributes.
- A privacy sentence to the couple says only what is true: the venue sees the names and date it typed, that they
  started, and on which day, and nothing they plan inside it. It never mentions sharing with the venue (not built)
  and makes no compliance claim.
- A "Started" line shows a day and never a time, and no venue page changes while it is open.
- *Test:* a scan for every other fixture label in `handover?show=1` and in each couple scene; the privacy sentence
  read against this rule; a "Started" line read for a time of day, and a settled venue page watched for any change.

**T6 · Email designed, switched off.**
- Give and handover work completely with no email: handing over is the default and the whole of the venue's flow.
- On the venue side, email appears only as unavailable, in one plain sentence, with no promise of when and no blame.
- The `email` scene is designed for the day it is switched on (Q1, Q2). The `?nav=1` bar says "Designed for when
  email is switched on. Plans go by link only today."
- *Test:* `give` settles with hand-over chosen and email not choosable; `handover` has no email action that can be
  pressed.

**T7 · Email medium.** REFERENCE-NOTES Part 1 is the research; these are the rules.
- No script in the email. Nothing means anything only through CSS animation, `:hover` or `:checked`.
- The image: the object in flat lock fills (a GIF holds 256 colours, and gradients band). The first and the last
  frames each carry the whole message. It plays once, in at most 1400, with no flashing and no full-frame zoom or
  spin. It carries its own mat (no transparent edge), sets width and height, and its alt text carries the message.
- `?frame=first` shows the still: what Outlook on Windows shows, and what readers who asked for less motion get
  where the client allows it.
- `?images=off`: the subject, the preheader, the greeting with the names, the sentence naming the venue and the
  plan, the button, where it goes, the code and the footer still read, and the image's cell keeps its ground.
- No image address carries a name, an initial, a code or a plan id. A per-couple image goes as an inline attachment
  (`cid:`); otherwise one generic image with the names in live text. The notes say which.
- Open and click tracking off. The button's `href` is the bare link, with no redirect and no query.
- Live text still looks right in Arial and Segoe UI; anything that needs Geist sits in the image.
- Body text 16 or more, one heading, `lang` set, layout tables with `role="presentation"`.
- Outside the image, the message uses only what email renders: block and table layout, no flex, grid or
  positioning. Every alpha colour has a solid lock fallback (on ink, `#d4d4d8` for sentences, `#a1a1aa` for labels,
  `#3f3f46` for rules).
- The email's own markup stays under 60 KB, with no base64 images.
- Subject and preheader name the venue and say "plan", hold no "redeem", "claim", "gift card", "voucher" or "code",
  and no urgency. The subject stays under about 60 characters.
- *Test:* computed `display` and `position` inside `[data-email-body]` outside `[data-email-image]`; the
  `?images=off` and `?frame=first` frames read complete; the byte length of `[data-email-body]`; the first 120
  characters of `[data-email-text]` hold no code and no link; the word scans of T2.

**T8 · Accessibility.**
- Turning over: a real button (or the object made a button) with an accessible name and `aria-pressed` or
  `aria-expanded`. Enter and Space turn it. The hidden face is `inert` and `aria-hidden`. A polite live region says
  which face now shows, in a sentence. Focus stays on the control.
- Opening the envelope: a real button, named by its visible caption. Enter and Space open it. Its target is at
  least 44 px, its focus ring is visible, and a polite live region says a sentence when the opening starts and when
  it ends.
- The card is under a 3D transform only while a turn runs or is held. At rest both faces are flat and on whole
  pixels.
- Focus is visible on both grounds (a 2 px ring, ink on paper, white on ink), never animated, never removed.
- Every control's hit area is at least 44 px at every size, grown with an absolutely placed `::after` where the drawn
  box is smaller.
- Every scene can be completed by keyboard alone. Escape closes the show view.
- The QR has a text alternative, and the link is there as text too.
- Reduced motion as section 10.
- *Test:* a keyboard script per scene; the audit's target and contrast checks; the live region's sentences read back.

**T9 · One object.**
- One object, one proportion and one identity across `give`, `mint`, `handover`, `print`, `email`, `redeem`,
  `flipped` and `start`.
- It works at three sizes: the hero (the counter and the couple's scenes), about 200 wide (the master's plan panel;
  shown once in `mint` or `handover`), and print.
- It holds in flat lock fills (email and print) as well as with light on screen, so its identity never rests on
  its finish.
- It holds "Clodagh & Marcus" and the stress label "Siobhán-Áine & Maximilian" without overflow, ellipsis or a size
  off the ramp, and it holds with nothing typed.
- It carries no plan number and no venue count.
- The hybrid's native sizes (XL, M and S) and its object tokens are kept in the size table of its notes. For round
  two that table changes: the S envelope is 216 by 306, the envelope's radius is 2 on all four corners, and the new
  object tokens are listed there.
- *Test:* measure the object in each scene; type each stress label into `give`.

**T10 · The shelf.**
- Always 80 squares, in order: started, given and not started (undelivered first), left. A gift fills the first empty
  square and nothing else moves. Read as: nothing else changes place or state. Three neighbouring squares may give
  by 2 px and return within 220.
- Before `mint`: 16 started, 7 given and not started (Clodagh & Marcus undelivered, drawn with the red ring), 57
  left, square 24 ringed in indigo. After: 8 given and not started, 56 left, square 25 ringed.
- A second give in the same sitting: 25 given, 9 given and not started, 55 left, square 26 ringed. A plan taken back
  before it starts: its square returns to the shelf as left and carries the ring. Once Orla & Conor have started, as
  the venue finds it on its next visit: 17 started, 7 given and not started, 56 left.
- On screen a square is "a square" or "a plan", never "a seat".
- *Test:* count the squares and their states before and after `mint`, after a second give, after a take-back and in
  the started state; read the numeral.

---

## 8. Invented names and numbers

From `fixture.js`, except where marked. The App repository is public: nothing real, ever.

- **Venue:** Glenmara House. Joined 1 March 2027; 80 plans a year, renewing 1 March 2028.
- **At the desk:** Dara Flynn, coordinator. The owner is Róisín Kehoe.
- **Clock:** Wednesday 14 April 2027, 10:40, Europe/Dublin. The message arrives at 10:42. The couple start on
  Thursday 15 April 2027. The venue's next visit is Friday 16 April 2027 at 09:15.
- **The couple:** Orla & Conor (the fixture's `draft`), initials O and C, wedding Saturday 10 June 2028,
  `orla@example.com` (shown only in the `email` scene's To line).
- **Their plan, invented for this study** (the fixture has none for the draft; typed by hand, never minted, unlocks
  nothing, in the code alphabet that leaves out 0, O, 1, I and L): code `VENUE-RCNW6-GFTH8`, link
  `https://app.signalstudio.ie/redeem/VENUE-RCNW6-GFTH8`. Plan id `p-25` if one is needed; never on screen.
- **The year:** given 23 of 80, becoming 24. Started 16. Given and not started 7, becoming 8. Left 57, becoming 56.
  The ringed square is 24, then 25. The register holds 24 plans, including Kate & Daniel, withdrawn and back on the
  shelf.
- **The new register line:** Orla & Conor · Wedding 10 Jun 2028 · Not started · Not handed over yet. The last label
  says where the hand-over stands: "Not handed over yet" when the plan is made, "Shown today, 10:40" once the link
  and code have been shown, and "Marked handed over · Today" once the venue marks it.
- **Dead ends:** withdrawn, the plan for Kate & Daniel (withdrawn 26 March 2027 by Róisín Kehoe); started on another
  account, the plan for Áine & Stephen (started 9 April 2027). Neither name appears in `gone`.
- **Stress labels:** "Clodagh & Marcus" (the longest in the fixture), "Áine & Stephen" (an accented initial),
  "Siobhán-Áine & Maximilian" (invented here, for length and accents).
- **Help address:** hello@signalstudio.ie, as the App's redeem card shows today. **Domain:** app.signalstudio.ie.

---

## 9. Motion budget

**Two curves, each with one job.**
- `--ease: cubic-bezier(0.23, 1, 0.32, 1)`, the decks' settle: anything that arrives, answers or changes state.
- `--travel: cubic-bezier(0.77, 0, 0.175, 1)`: anything that travels and stays: the square's journey, the object's
  flight, the turn, a switch thumb, a view sliding in.
- A path sampled into keyframes is not a third curve. It is allowed for seven named paths and for nothing else:
  `turn` and `turn-back` (the card's turn and its reversal), `flight` (the square's journey to the flap in `mint`),
  `seal-home` (the seal's way to where it comes to rest when the couple open the envelope), `seal-start` (the seal's
  travel in the hand-off at Start), `seal-in` (the square arriving in `home`; `home` opens settled, so the name is
  held in reserve) and `card-home` (the card's return when Start is pressed during the opening). A sampled path
  reports `--travel` and a ladder duration, and is linear only between its own samples. This is a delegated reading
  of the rule above, shown to the founder as work once the motion passes have landed. If the founder objects, the
  list is cut to `turn` and `turn-back`.

**The ladder, in milliseconds:** 0; 80 a press; 140 hover, exits, cross-fades; 220 a choice, a value swap, a digit
roll, a check drawing; 360 a landing; 400 a view over the page; 500 a ping; 560 one object moving; 900 a turn or a
large object travelling; 1200 and 1400 only as the total of a whole moment. Delays are not durations; staggers step
in 16, 40 and 80. A GIF counts frame delays in hundredths of a second; its beats follow the same ladder.

**Speed and smoothness,** added for round two. These limits bound speed and step, never duration: no ladder step,
no curve and no budget in this section changes. A moment is sampled every 10 ms.

| # | Limit |
|---|---|
| L1 | A travelling object whose shorter side is 160 px or more never moves faster than six of its own lengths a second, and never faster than 3200 px a second |
| L2 | A smaller object never moves faster than 1200 px a second, and never further in 16.7 ms than 0.6 of its own width |
| L3 | A hinged part, such as a flap, never turns faster than 1050 degrees a second. The card's turn never faster than 300, and a reversal of the turn never faster than 320 |
| L4 | A sheet that grows to become the page keeps its proportion within 0.5 per cent and never grows more than 15 per cent in 16.7 ms. L1 does not apply to its edges; its centre obeys L1 |
| L5 | A story move takes at least 160 between 10 and 90 per cent of its change. A strike of 80 or less is exempt when the striking object is within a tenth of its path from the surface for the 80 before it |
| L6 | Within a story move, the speed changes by no more than 20 per cent of that move's peak between two neighbouring samples, and never reverses. For the turn the step is at most 20 degrees a second. A reversal of the turn is the one move that may change sign, and its step is at most 110 degrees a second |

Story moves, for L5 and L6: the envelope's rise, the flap, the square's flight, the turn, the hand-off sheet, the
seal's travels, the print sheet, the card rising and the envelope leaving. Not story moves: a press, a give, and any
lift, arrival or nudge on `--ease` that moves its object 24 px or less.

**Rules,** from SPEC 9.1, binding:
- The settled frame is designed first and says everything. Motion lives under `html.anim`.
- Opacity and transform only; a 3D transform is allowed for the turn, with the back faces hidden. Never transition a
  colour between two hexes: change one hex's alpha, or cross-fade two layers. The rule covers CSS transitions and
  hover and focus states as well as scripted motion, with no exceptions: a colour that changes on hover or focus
  changes at once, or by a cross-fade of two layers.
- On the venue's scenes and on `email` (`give`, `mint`, `handover`, `print` and `email`), any key except Tab, any
  press and any wheel settles everything at once (`still()`), and a moment interrupted by input lands in its settled
  frame.
- On the couple's scenes (`message`, `redeem`, `flipped`, `start`, `home` and `gone`) no input lands a moment. A
  press on a control does that control's job. If "Start your plan" is pressed while the opening is under way, the
  opening is ended by a short tail at normal rate, of at most 360, inside the hand-off's 900, which runs from the
  press. Nothing is cut and no playback rate changes.
- A resize is not an input. It settles nothing, and it repaints only when the width class changes.
- Nothing loops. Nothing waits: every control is live from the first frame, and no navigation is held for motion.
  One control arrives late by design: on `redeem` the way to turn the card is shown once the card is out, and is live
  at 2400 from the couple's press. "Start your plan" is live from the first frame throughout.
- A venue at a busy desk never waits on an animation. The venue's moments can be skipped, and carry on while Dara
  works.

| Moment | Scene | Total to still | Ready when |
|---|---|---|---|
| The object writes itself | `give` | the same frame as the key; a changed initial may settle in 140 | always |
| How it reaches them | `give` | the thumb travels 220 | always |
| The gift: made, sealed, the square, the line, the numeral (see the note under this table) | `mint` | 1400 at 1440; 900 at 390 | headline, next step and Give another live from the first frame |
| The link and code land after the press | `handover` | 360 | Copy is live at once |
| Copy | `handover`, `flipped` | check 220; reverts at 1400 with a 140 fade | always |
| Show to the couple | `handover` | opens in 400; closes in 220 | Escape works at once |
| The card leaves the printer | `print` | on screen 900; none in print | always |
| The email's image | `email` | 1400, played once | the first frame is complete |
| The opening | `redeem` | 2400 from the couple's press, once per arrival; the envelope arrives sealed and waits | the action is live from the first frame throughout; the way to turn the card is shown once the card is out and is live at 2400; venue, names and the line legible by 900 from load |
| The turn (see the note under this table) | `flipped` | 560 to 900 on `--travel`; a second press reverses from where it is | the new face's controls are live as it faces front |
| The hand-off | `start` | 900; navigation begins within 140 of the press | never holds the next page |
| The dead end | `gone` | 560 | always |

Recorded against two rows of this table for round two. Neither changes a rule, and both are shown to the founder as
work once the motion passes have landed.

- **The gift.** On a phone the contact is at 500, inside the same 900. The 1400 form is used from 768 wide.
- **The turn.** A reversal is a new path of 360, 560 or 900, from the angle and speed at the press.

Each direction's notes give every moment a verdict, animate or restrained, with the reason and its reduced form, as
the App's contract requires for delightful moments.

---

## 10. Reduced motion

- Under `prefers-reduced-motion: reduce`, followed live by a media listener, or with `?motion=off`, there is no
  `html.anim`. Nothing travels, scales, turns in 3D, ripples or rolls.
- The delight that remains is the settled frame itself (composition, type, the object and its light) and opacity
  cross-fades of at most 220 on `--ease`.
- `give`: the same, since typing is instant. `mint`: the settled frame (square 24 drawn as given, the ring on 25,
  "56.", the new line marked new), its new parts fading in, each over at most 220, in the order of the wave that
  follows the contact, the last starting at 120. The turn: the two faces exchange in place by a 220 cross-fade, still
  a button and still announced. `redeem`: three stills (sealed, opened, the card), each exchange an opacity
  cross-fade of at most 220, started by the couple's press. `start`: a 140 fade, then the next page. `email`: the
  still image where the client honours the query, and a GIF that already suits reduced motion where it does not (at
  most 1400, played once).
- *Test:* with reduced motion emulated, `html` has no `anim` class, and every entry in `document.getAnimations()`
  changes only opacity and lasts at most 220.

---

## 11. The reference screenshot

A dark payments dashboard from another product. It stays out of this repository, and nothing in it is copied: no
layout, colours, icons, names, figures or words. REFERENCE-NOTES Part 2 maps what it can teach the working views.
For the gift, take three things only:

- **Its finish.** Every line sits on one hairline and one left edge, and the dense sheet still feels expensive. The
  chrome around the gift should feel that finished.
- **A bright figure with a quiet tail.** One figure in full white with its tail dimmer. Ink already does this
  ("56." over its unit).
- **One lit object at rest in a dark room.** That is the gift's composition on ink.

Leave its subject. It is a payments product, and the founder's credit-card idea also points at money. A couple who
thinks they are being charged will not open the plan (T3). Take the finish, never the subject: no balances,
currency, payouts, transaction rows, tinted status pills behind words, or photos.

---

## 12. What each direction delivers

**`gift/gift-<key>.html`**, one self-contained file. Fonts by `@font-face` from `../fonts/`. The invented data it
needs is inlined from `fixture.js`, plus section 8.

| Parameter | Values | What it does |
|---|---|---|
| `scene` | `give` `mint` `handover` `print` `message` `email` `redeem` `flipped` `start` `home` `gone` | the scene; default `give` |
| `state` | the same eleven, plus `email-dark`, `email-first`, `email-images-off`, `email-text`, `handover-show`, `gone-started`, `redeem-nonames`, `flipped-nonames`, and for round two `handover-sealed`, `handover-confirm`, `give-second`, `give-edit`, `message-generic`, `home-nonames` | an alias for the measured gate, which only sets `?state=` |
| `nav` | `1` | a small lab bar: the scene switcher, Replay, and the T6 line. Without it, no replay control is in the page |
| `mode` | `dark` | `email` in a dark-mode client |
| `frame` | `first` | `email`: the image's first frame, still |
| `images` | `off` | `email` with images blocked |
| `text` | `1` | `email`: the plain-text part, in `[data-email-text]` |
| `show` | `1` | `handover`: the view turned to the couple |
| `press` | `0` | `handover`: the sealed state, before the press |
| `names` | `0` | couple scenes without the couple's names (P3) |
| `why` | `withdrawn` `started` | `gone` |
| `motion` | `off` | reduced motion |
| `at` | milliseconds | every animation paused at that time, for storyboard frames |

The round two aliases: `handover-sealed` is `handover` before the press; `handover-confirm` is `handover` with the
question that confirms a take-back open; `give-second` is the give form for a second plan in the same sitting;
`give-edit` is the give form changing a given plan's names or date; `message-generic` is `message` with a preview
title that does not name the venue; `home-nonames` is `home` without the couple's names.

- `window.__gift = { scenes, scene, replay(), settle(), at(ms) }` for the shooting and checking scripts. `replay()`
  plays the scene's moment from its start, including the typing in `give` and the press in `handover`.
- `mint` plays on load. `redeem` plays its sealed arrival on load, and the opening only on the couple's press. Every
  other scene opens settled.
- The email lives in `[data-email-body]`, its image in `[data-email-image]`, its plain text in `[data-email-text]`.
- The object carries `data-object` in every scene, so T3 and T9 can measure it.

**`gift/gift-<key>.notes.md`**, beside it, like `../visual/k8.notes.md`: the object and why; the verdict for each
moment (section 9); how the email's image ships (GIF and still, inline attachment or generic) and what a
full-inversion client does to the email; which proposals (P1 to P11) the direction relies on; and any departure from
this brief, argued.

**Frames**, from the final file: `gift/shots/gift-<key>-<scene>[-<variant>]--<W>x<H>.png` at 1x, every size in
section 6. Recordings of `mint`, the email's image, `redeem`'s opening and the turn, watched before scoring.

---

## 13. How a direction is checked, and how to work

**Checks.**
- **The measured gate.** Per direction, `gift/audit-<key>/elevate.config.json`, copied from
  `../visual/audit-k8/elevate.config.json` with `"master": "../gift-<key>.html"`, the scenes and the `state`
  aliases as its states, and each scene's sizes. Run `audit.mjs --lab=<that folder> --viewport=<W>x<H>
  --states=<the states at that size>`. Zero findings at every scene and size.
- **The gate.** `gift/check-gift.mjs` is a check of the hybrid, and its report is part of every pass. It runs at
  nine sizes: 1440 x 900, 1280 x 800, 1024 x 768, 768 x 1024 and 390 x 844; the gated phone sizes 390 x 664,
  360 x 640 and 375 x 553, added for round two; and 320 x 640 for reflow.
- **The rules.** Every *Test* line in section 7.
- **The rendered check.** Every frame shot from the final file, with no console error, no failed or remote request,
  and no sideways scroll.
- Then the blind panel, scored against the founder's words and this brief.

**Working rules.**
- Every browser run (Playwright, the audit, any screenshot script) goes through the shared queue, one at a time:
  `powershell -NoProfile -ExecutionPolicy Bypass -File
  <session scratchpad>/heavy.ps1
  -Cwd <absolute dir> -Cmd "<command>"`. The machine has 16 GB shared with other agents.
- Scripts import `@playwright/test` bare, as `../visual/shoot-visual.mjs` does; it resolves from
  the user profile's `node_modules`.
- Never start a development server. Open files by `file://`. Use absolute paths.
- Write only your own `gift-<key>.*` files, your shots and your audit folder. Do not commit: one committer does that
  at the end, and adds `gift/shots/*.png` to Git LFS in `.gitattributes`, as the lab's other shots are.
- The App repository is public. Invented names only. The founder's screenshot stays out of it, and no deck words,
  figures, names or images come into it.

---

## 14. Open questions this study does not decide

| # | Question | Running default |
|---|---|---|
| Q1 | Who the couple's email comes from (F11; HQ question 5). The build design recommends Signal Studio, from a Signal-owned address, with the venue in the subject and the first line. The lab's "Sent by Signal Studio for Glenmara House" is refused by the App's email test (C3) | From "Signal Studio"; no sender line |
| Q2 | The legal basis for emailing a couple at an address the venue typed (F18) | Link only. `PLAN_EMAIL_ALLOWED` stays false |
| Q3 | Any price, including for more plans, and any statement of what a plan is worth | None anywhere, and no "free" |
| Q4 | A phone wallet pass (Apple Wallet or Google Wallet). Apple's needs a paid developer account to sign passes: a purchase, so the founder's call | Not drawn. No add-to-wallet control in any scene |
| Q5 | Whether the email may say how long a plan runs (C4) | No length in the email |
| Q6 | Whether the code appears as text in the email (C5) | Once, below the button |
| Q7 | A page the couple meets before starting (P1), and whether it may show the venue's name (P2) and their names (P3) | Drawn as a proposal; `?names=0` holds |
| Q8 | Whether the couple's pages go dark with the console (C9) | Each direction argues its ground |
| Q9 | Smaller build decisions: showing the code from the given screen (P4), print and QR in the App (P5), the email option shown or hidden while off (P6) | Drawn as proposals |
| Q10 | Rendering the email on real clients needs a paid render service (a purchase) or email switched on in a test environment (REFERENCE-NOTES 1.10). Both are the founder's call | Designed to the rules in T7, unrendered on real clients |

---

## 15. Round two amendments (step 3)

Round two builds the hybrid to a plan, `gift/plan-r2/PLAN.md`. Section 9 of that plan merges every amendment this
brief needs and numbers them. This table follows that section's order and carries the unconditional ones. A row that
waits on the founder is written into this brief only once the founder has answered; a pack is one of the plan's four
rendered pages put to the founder. No row changes a ladder step, a curve or an existing budget.

| # | What it is about | Where it sits in this brief |
|---|---|---|
| 1a | The envelope arrives sealed and waits; the couple open it; the 2400 runs from their press | C10; section 6 `redeem`; section 9, the opening's row |
| 1b | The opening's remaining times | Not in this commit. Waits on pack 1 |
| 2 | Input on the couple's scenes lands no moment | Section 9, rules |
| 3 | `redeem` under reduced motion, as three stills | Section 10. Its total waits on pack 1 |
| 4, 18 | The way to turn the card is shown once the card is out; Start is live throughout | Section 6 `redeem`; section 9, rules and the opening's row |
| 5 | Opening is a real button | T8 |
| 17 | What plays on load | Section 12. Any words on the envelope opening unprompted wait on pack 1 |
| 6 | Sampled paths, a closed list of seven | Section 9, the two curves |
| 7 | The speed and smoothness limits L1 to L6 | Section 9 |
| 8 | "Nothing else moves", as read | T10 |
| 9 | `mint` under reduced motion | Section 10 |
| 10 | The turn's reversal | Recorded in the note under section 9's table. No rule changed |
| 11 | The gift on a phone | Recorded in the note under section 9's table. No rule changed |
| 19 | The show view's rise | No amendment. Built on `--travel`, as section 9 has it |
| 12 | The handover's row in section 9's table | No change |
| 13a | A proposed row in section 9's table, for the venue's side | Not in this commit. Waits on pack 2, and on a yes |
| 13b | A proposed row in section 9's table, for the couple's side | Not in this commit. Waits on pack 4, and on a yes |
| 14 | A resize is not an input | Section 9, rules |
| 15 | Opacity and transform only, in transitions, hover and focus too | Section 9, rules |
| 16 | The gate, and its sizes | Section 13; section 6, the opening paragraph |
| 24 | System colour keywords under forced colours | T1 |
| 20 | The phone heading, and what may sit below the first screen | Section 6 `redeem` |
| 21 | One compact turn control on a phone | Section 6 `redeem` and `flipped` |
| 22, 33 | The dead end: words first, and the started plan's envelope | Section 6 `gone` |
| 23 | The compact shelf, the phone order and the flight | Section 6 `mint` |
| 25, 31 | The S envelope, the envelope's radius and the object tokens | T9, which points to the size table in the notes |
| 26 | When the code enters the couple's page | T4 |
| 29 | 3D only while a turn runs | T8 |
| 34 | One light | C2 |
| 32 | Where the seal rests once the envelope is open | Not in this commit. Waits on pack 1 |
| 27, 28, 30 | The cover | Not in this commit. Waits on pack 3 |
| 35 | The scenes `message` and `home` | Section 6; section 4.3; section 12 |
| 36 | A stand-in for the venue's register | Not in this commit. Waits on pack 2 |
| 37 | The register line's words | Section 6 `mint`; section 8 |
| 38, 39 | `handover`: the sealed state, and the new must-shows | Section 6 `handover`; section 12, `press` |
| 40 | Copy may hold the message | Section 6 `handover` |
| 41 | The message's sentence, word for word | Not in this commit. Waits on pack 4 |
| 42 | Print: margins, solid ink, no length line | Section 6 `print`. A fold only, with fold marks, waits on the test prints with pack 4 |
| 43, 47 | The email's image is also a link | Section 6 `email`; T4 |
| 44 | The email button's label | Not in this commit. Waits on pack 4 |
| 45 | The sign-up stand-in's object | Section 6 `start` |
| 46 | The link as text in `message` | T4 |
| 48 | "Started" shows a day, never a time | T5 |
| 49, 50 | The counts and the clock | T10; section 8 |
| 51 | The new state aliases | Section 12. The aliases for the register, the folded print and the email's button follow rows 36, 42 and 44 |
| 52, 53 | Proposals P7 to P11 | Section 5 |

Two rows of the plan's table carry no number and change nothing here: the heading on the couple's page is not quoted
in this brief, and C4 and T2 on length and cost stand as written.

---

## 16. Scope: desktop only (7 December 2026)

The founder's words, 7 December 2026, verbatim:

> "Let's cut the phone stuff out of this. We don't need to do any of this at phone size. This is purely going to
> be desktop view."

> "We don't need the 3 opening explorations side by side. Like we've locked in on what we want with the hybrid. We
> just need to optimize what we've locked in."

> "Just get us what we need, which is the venue kind of gift experience. The hybrid venue gift experience with
> like perfect motion and design. Again, we're just focusing on front end right now."

What this means for the study, and it wins over every earlier section where they differ:

- **Desktop only.** The gift is built, measured and judged at 1440 by 900 and 1280 by 800, with 1280 by 720 as
  the short case. Every rule in this brief that names a phone, a tablet, a width under 1024, a thumb, a tap, a
  touch or the small-viewport unit is parked. Parked means not built, not measured and not judged in round two.
  It is not a ruling that a phone never matters, and the page may still load on one as it does today.
- **One build, improved in place.** No exploration files, no side-by-side versions and no packs. Where the round
  two plan held a choice for the founder to see first, the choice is made as a delegated decision, recorded in
  `plan-r2/DELEGATED.md` with what it was chosen over, and the founder can overturn it.
- **Motion and design first.** A pass spends its time on what a person at a desk sees and feels: the opening, the
  mint, the turn, the hand-off, the object, the venue's flow.
- **Front end only**, as before. Sentences the founder has not seen stay marked `data-proposal`.
- Where a parked rule and a desktop rule share a sentence, the desktop half stands.

The order of work is in `plan-r2/LEAN.md`, which replaces the plan's sections 5, 10, 11 and 12.

---

## 17. The founder's review of the desktop build (7 December 2026, evening)

The founder reviewed the build by eye before the blind panel and gave these notes. Verbatim:

> "I really don't like the email. With the rest of the email doesn't look great. I think we can do better. I'm
> going to send you a screenshot of like what my actual Signal Studio emails look like. Like I have a footer
> built and signature or whatever."

> "Obviously, this email is in light mode, and let's just optimize that email in general."

> "Additionally, the seal, I think it looked better when we had the and in there."

> "And then once it's opened and you click the button, the way that there's a bunch of squares coming out of it,
> I don't like that at all. It takes away from it."

> "And additionally, the start page where it says start, make your account and start your plans, it's very
> basic. I don't like it."

> "But other than that, I like the venue kind of experience a lot. Just the seal that's at the end logo in
> there."

> "And also, I want for this to kind of play as a fully animated kind of interaction motion graphic from start
> to finish. So like I click a button and it just plays through the whole sequence. For both the venue and the
> couple. So like the venue experience and the couple experience. Like it's a full playthrough. Animated from
> start to finish."

What this sets. It wins over every earlier section and over `plan-r2/` where they differ:

- **N1 · The seal carries the ampersand again, everywhere.** On the venue's envelope, the couple's envelope, the
  email's envelope, the print, and where the seal rests on the card. This reverses FD2 and the plain seal of
  `plan-r2/DELEGATED.md` row 4. FD1 stands: the seal lifts whole and is never torn.
- **N2 · The cover loses its field of squares.** The back of the card is a calm indigo cover again, as the
  baseline's was. This is the orchestrator's reading of "a bunch of squares coming out of it" after "you click
  the button": the button is Turn it over and the squares are the pressed field pass C added. The names as the
  title and the code as a spare key stay.
- **N3 · The start page is designed, not a placeholder.** The page after Start your plan is rebuilt as a
  considered page.
- **N4 · The email is redesigned in light mode** and ends with the footer the founder's own Signal Studio emails
  carry. The footer, described from the founder's screenshot (the screenshot itself is never copied or
  committed, and the personal signature above it is not used: this email is not from a person):
  - a row with the Signal Studio mark (an indigo ring around a dot) and "Signal Studio" in 600, then a hairline
    rule running to four small grey marks for LinkedIn, TikTok, Instagram and X;
  - a row with "Project management in plain English." on the left and "signalstudio.ie →" in indigo on the right;
  - two small grey lines: "Signal Studio Limited · Limerick" and "Registered in Ireland No. 823488".
  The four marks carry no invented addresses: the founder supplies them.
- **N5 · A playthrough.** One press plays the venue's side from start to finish, and one press plays the
  couple's side, as a continuous animated sequence on the real file.
- **N6 · The venue's experience is liked** and is not redesigned. Only its seal changes (N1).

- **N7 · The mail header is rebuilt to look like a real opened message, in a light and a dark version.** Said
  later the same evening, after the first light rebuild of the email:

  > "The email rebuild is looking much better. But the top part ... looks awful. Like that's not the Signal
  > Studio mark, and like it isn't realistic to what like it would look like on Gmail when I open up an email
  > from someone ... and we need to have a light version and a dark version. I'm only talking about the header
  > kind of part of it. I like the rest of the email that I've got going there, but like the header part, where
  > it's like Signal Studio, your wedding planning, like the subject line, the kind of profile avatar thing,
  > whatever, that all needs to be optimized."

  What it sets: the header reads as an opened message in a mail client (subject first, then the sender row
  with the true ring-and-dot mark as the avatar, the recipient line and the time), in light and in dark. The
  body of the email below the header is liked and stays. The header is drawn as a generic mail client and
  carries no mail provider's name or logo. The founder's phone screenshot is private and is never copied.

**Later the same evening, after seeing notes N1 to N7 built.** The founder, verbatim, with a screenshot of the
cover:

> "This is really good. I like this a lot, except for when we get to just after the cover, when we get to the
> start place, make your account and your plan starts. Let's add some SSO options there, like to sign in with
> Google or Apple or whatever."

> "I like the card at the minute, that purple card that's in the cover ... I like the Orla Connor from
> [Glenmara] House and the [ampersand] or whatever. But the place where it says your code, I don't like that. It
> doesn't look good. I think we need to fix that."

> "And additionally, all of the Signal Studio word marks are incorrect. They're the old word mark. We've changed
> over now to just Signal Studio with our [favicon] kind of mark. So make sure that's present throughout. Do this
> before you run the blind panel."

What this sets:

- **N8 · The start page offers sign-in with other accounts.** Above or beside the email and password form, the
  page offers Continue with Google and Continue with Apple, as the App's own sign-up does. They are inert here,
  like the rest of the form.
- **N9 · The code on the cover is redesigned.** The cover itself is liked: the names, the From line and the seal
  pressed into it stay as they are. The block that holds "Your code", the code, Copy code and the spare key
  note "doesn't look good" and is remade. What it says and does is unchanged: the code is still the couple's
  spare key and can still be copied.
- **N10 · Every Signal Studio wordmark is the current one.** The lowercase "signal studio" with a dot after it
  is the old wordmark and goes everywhere it appears: the venue's rail, the couple's page, the envelope, the
  card, the cover, the print, the screen shown to the couple, the start page and the dead end. The current
  lockup is the ring-and-dot mark (the App's tab icon) followed by "Signal Studio", as the App's own sidebar
  and the founder's email footer carry it.
The blind panel runs after these are built, on the result.

### The founder's note on sound, 7 December 2026

> "Also use these sound effects from this folder."

> "No, this is a free license. Open source. Don't worry about it. You can use it."

> "There is a full comprehensive SFX pack on my desktop new called SFX. Hundreds in there, use it for typing,
> motion clicks etc. Take your best pick for each, we want Apple style sound design. Don't stop until complete." (Written in capitals; set in sentence case here.)

What this sets:

- **N11 · The gift has sound, in an Apple manner.** The founder's full pack (Botanica v3.1) is the source, and the
  founder states it may be used here. The builder picks one sound per moment: typing, button presses and the
  object moments of the motion (the seal, the square, the envelope, the card, the turn, the start). Apple style
  is read as sparse, short, soft and tonal, synced to the moment of contact, one family throughout, never
  louder than the picture. The sounds the playthrough makes for hands (typing, presses) belong to the film; a
  real visitor hears only the object moments. Sound can always be turned off.
