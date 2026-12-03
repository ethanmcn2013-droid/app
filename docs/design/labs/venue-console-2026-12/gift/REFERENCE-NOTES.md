# Gift · reference notes

Research notes for the gift study on `design/venue-console-gift`, 3 December 2026. Part 1 sets out what an email
can carry, as rules a designer can build to. Part 2 covers what the founder's reference screenshot can teach the
console. These notes change nothing in the App. Invented names only (`fixture.js`).

**Email is designed but switched off.** On 3 December 2026 the founder said "Yes, link only for now." Until he
settles the legal basis for emailing couples, a plan reaches its couple by link only. The handover must work
beautifully with no email at all. Everything in Part 1 applies to the day email is switched on.

---

## Part 1 · The email medium

### 1.0 Five rules first

1. **The email shows the gift and holds one real link.** Turning the card over, copying and every other
   interaction happen on the redeem page, a web page we control. Inside an email, a tap-to-turn card works in
   Apple Mail and almost nowhere else.
2. **The first frame is the message.** Any animation plays once and starts and ends on a frame that says
   everything. Classic Outlook on Windows shows only that frame.
3. **The words work without the pictures.** The greeting with the couple's names, who it is from, what it is
   and the button are all live text.
4. **No couple's name, initial, code or plan id appears in any hosted address.** Names go in live text, or in a
   per-couple image attached inside the message.
5. **The code never appears as text in the email.** It travels only inside the redeem link (code custody).

### 1.1 What moves, and where

From caniemail.com's published data (tested 2020 to 2023; dates in Sources). "First frame" means the image
shows but does not animate.

| Client | Animated GIF | APNG | CSS `@keyframes` | `prefers-reduced-motion` | `prefers-color-scheme` | `@font-face` (Geist) |
|---|---|---|---|---|---|---|
| Apple Mail, Mac and iPhone | plays | plays | yes | yes | yes | yes |
| Gmail, web | plays | first frame | no | no | no | no |
| Gmail, iPhone app | plays | plays | no | no | no | no |
| Gmail, Android app | plays | first frame | no | no | no | no |
| Outlook on Windows, classic 2007 to 2016 | **first frame** | first frame | no | no | no | partial: hosted fonts ignored |
| Outlook 2019 on Windows with a Microsoft 365 account | plays 3 times, then a play button | first frame | no | no | no | partial: hosted fonts ignored |
| Windows Mail | plays | first frame | no | no | no | no |
| Outlook for Mac | plays | plays | yes in 2016, no in 16.80 | yes | yes | yes in 2016, no in 16.80 |
| Outlook.com | plays | plays | no | yes | yes | no |
| Outlook, iPhone app | plays | plays | no | yes | yes | no in 3.29 |
| Outlook, Android app | plays | first frame | no | yes | yes (2023) | no |
| Yahoo, web | plays | plays | yes (2021) | no | no | no |
| Yahoo, apps | plays | plays | no | no | no | no |
| Samsung Email | plays | plays | yes | yes | yes | yes, except Microsoft addresses |

What this means for the build:

- **An animated GIF is the only motion that reaches nearly everyone.** An APNG has real alpha, but Gmail on the
  web and on Android shows only its first frame. Use a GIF for motion and a static PNG for anything that needs
  clean edges.
- **CSS animation is an enhancement for Apple Mail, Outlook for Mac, Samsung and Yahoo on the web, and nothing
  more.** Never put meaning in it. The same goes for `:hover`, `:checked` and other "kinetic" tricks.
- **Reduced motion cannot be honoured everywhere.** Gmail and Yahoo ignore the media query, so their users see
  the GIF play whatever they have asked for. The GIF itself must therefore suit someone who asked for less motion:
  it plays once, lasts no more than 1.4 s, never flashes (WCAG 2.3.1), and has no full-frame zoom or spin. Where
  the query works, swap in the still PNG by showing one image and hiding the other.
- **Geist renders only in Apple Mail, Outlook for Mac 2016 and Samsung Email.** Everywhere else, live text falls
  back. Stacks: `Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` and
  `'Geist Mono', ui-monospace, Menlo, Consolas, monospace`. Classic Outlook can fall back to Times New Roman when
  it meets `@font-face`, so put the declaration where Outlook ignores it (inside `@media screen`) or set
  `mso-font-alt`. Anything whose look depends on Geist (the monogram, the mono from line) belongs in the image.
  Live text must look right in Arial and Segoe UI too.

### 1.2 Building the animated card

- **Frame 1 is complete, and so is the last frame.** It shows the card face, the line saying who it is from, "A
  private wedding plan" and the wordmark. This rules out an *arrival* animation: a card that builds from nothing
  shows nothing in Outlook. Only a flourish on a finished object works. Examples: the card lifts and settles; the
  indigo ampersand draws once; the card turns all the way round, front to back to front. A turn that stops on the
  back leaves the clients that stop on the last frame without the message.
- **It plays once.** Set no loop, and check Apple Mail and Gmail on the web (unsure how each treats a GIF with no
  loop count). The lock's rule is that nothing loops.
- **Timing.** GIF delays count in hundredths of a second, and most renderers treat 0 or 1 as 10 (100 ms). Use 2
  or more; 4 (25 fps) is safe. Keep the total at 1.4 s or less, the console's longest beat, and bake the lock's
  two curves into the frame positions.
- **Colour.** A GIF has 256 colours and on/off transparency. Use flat fills of lock colours only: ink `#111111`,
  white and indigo `#4f46e5`. No gradient, glow, blur or soft shadow: in a GIF they band and dither, and the lock
  bans them on screen anyway. Edges are antialiased against one ground, so the GIF carries its own ink mat round
  the card. Never leave a transparent edge.
- **Size.** The card is shown at 296 wide inside a 600 container. Export it at 2x (592 × 836) and state `width`
  and `height` in the markup. Aim for at most about 500 KB for the GIF and about 1 MB of images in all. These are
  conventions for load time, not hard limits. Flat colour compresses well, so measure the real file.
- **Not a bank card.** It is portrait paper: no chip, no card-network marks, no 16-digit layout, no "valid thru",
  and no metallic sheen sweeping across. That sweep is the stock gift-card GIF, and it reads as a payment card and
  as phishing.

**Build basics.** A 600 px container that also works without media queries (fluid hybrid). Gmail drops the whole
`<style>` block for non-Gmail accounts in its apps, and on any CSS error. Layout tables carry
`role="presentation"`. Also set `lang`, a `<title>`, the greeting as the one heading, body text at 16 px or more,
a button at least 44 px tall, and a hidden preheader sentence. Classic Outlook ignores `rgba()`, so give every
alpha colour a solid fallback from the lock: on ink, `#d4d4d8` for fg2, `#a1a1aa` for fg3 (7.3:1 on `#111111`)
and `#3f3f46` for rules.

### 1.3 Dark mode

Litmus (February 2025) sorts clients into three behaviours. Sources disagree on Gmail on the web, Yahoo and
Outlook on Windows, so treat the lists as a starting point.

| Behaviour | What it does | Clients |
|---|---|---|
| No change | Shows the email as coded | Apple Mail (when the email sets its own colours), Gmail on the web, Yahoo, AOL |
| Partial inversion | Makes light grounds dark and leaves dark grounds alone | Outlook.com, the Outlook iPhone and Android apps, the Gmail Android app, Outlook for Mac (Microsoft 365) |
| Full inversion | Adjusts light and dark grounds and text alike | the Gmail iPhone app, Outlook 2021 and Microsoft 365 on Windows, Windows Mail |

How an ink object survives each one:

- **Ground the email in ink** (`#111111`, white words), like the console. No-change clients show it as designed.
  Partial inverters leave dark grounds alone, so it survives there too. Declare
  `<meta name="color-scheme" content="light dark">`, `<meta name="supported-color-schemes" content="light dark">`
  and `:root { color-scheme: light dark; }`, then test, because Apple Mail treats the meta tags differently
  depending on whether dark styles exist.
- **Put the paper card in an image.** Built as live HTML (a white table cell), the card is darkened by partial and
  full inverters, and the one paper object turns grey. These clients generally leave images alone, so an image
  keeps the card white. Check classic Outlook on Windows with real renders.
- **Full inverters can lighten the ink and darken white type.** Outlook.com and the Outlook apps accept repair
  rules (`[data-ogsc]` for text, `[data-ogsb]` for grounds). Gmail on iPhone and classic Outlook on Windows
  accept none, so the design must still read there. The image carries its own ink mat, so the card reads as an
  object on a dark mount even if the ground around it shifts. Do not rely on the mat matching the ground exactly.
  Live text stays plain sentences that read in either polarity.
- **The button.** Use an indigo `#4f46e5` fill with a white label (6.3:1). Saturated mid-tones are usually left
  alone, but I am not sure every inverter does so. Test it.

### 1.4 Images off

**Who blocks images.** Classic Outlook on Windows, often by default for senders outside a person's contacts and
in many organisations; some corporate gateways; and people who switch images off. Gmail and Apple Mail load
images by default through their own proxies, and Apple Mail Privacy Protection fetches every image in advance.

**What must survive with no image.** The subject, the preheader, the greeting with the names, the sentence saying
Glenmara House has given them a private wedding plan, who sent it, the button, the line saying where the button
goes, and the footer.

**The card image.** Give it:

- `width` and `height`, so the layout holds;
- an ink `background-color` on its cell, so a blocked image leaves a dark mount, not a white hole;
- alt text that describes the card ("A wedding plan card, with the compliments of Glenmara House").

Alt text lives in the HTML, not in an address, so it may carry names, but keep it short. No meaning may live only
in the image.

### 1.5 Size, clipping and spam

- **Gmail clips any message whose HTML is over 102 KB** and hides the rest behind "View entire message", so the
  button and footer can vanish. Keep the HTML under about 60 KB. No base64 images: they count towards the limit,
  and Gmail and Outlook block them anyway.
- **Mostly words.** An email that is all image, or mostly image, is a spam signal and a Promotions-tab signal.
  Keep real sentences round the card. This is a heuristic; I do not know the weights.
- **One domain.** The From address, every link and every image sit on Signal Studio's domain or a subdomain of it.
  No link shorteners. Visible link text names the same domain as its `href`.
- **Authentication.** Since February 2024 Gmail and Yahoo have required senders to pass SPF or DKIM, and bulk
  senders to align them with DMARC. Align all three on the sending domain. Their bulk rules also require one-click
  unsubscribe for marketing mail. This message goes to one couple, but I am unsure how a provider classes it.
- **Words that look like gift-card fraud.** Keep "redeem", "claim", "gift card", "voucher", "code" and urgency out
  of the subject and preheader. Keep the current subject: "Your wedding plan, with the compliments of Glenmara
  House". The card must not look like a payment card, for the same reason.
- **Who it is from** is still open (question 5). What the medium says: the From address must be on a Signal
  Studio domain that passes DMARC. A display name of the venue alone, on a Signal Studio address, looks like
  impersonation to filters and to people. "Sent by Signal Studio for Glenmara House" keeps both names visible.
  That is the recommendation, not a decision.

### 1.6 Keeping names and codes out of addresses

**Why.** Gmail's image proxy, Apple's privacy proxy, Outlook and corporate scanners all fetch, cache and log image
addresses, and so does our own host. Click trackers and link scanners log link addresses.

- **An image address carries nothing about a couple:** no names, initials, plan id, code or email address, and no
  hash of any of them.
- **The default:** one generic card image with no names. The venue's line is either live text or part of a
  per-venue image; a venue's name is not private. The couple's names sit in live text under the card.
- **If the card must show their monogram:** render a per-couple image and attach it inside the message
  (`multipart/related`, referenced as `cid:`). Nothing is hosted. Check that it shows inline in Gmail on the web
  and in its apps, and in Yahoo, and that it is not also listed as an attachment (unsure).
- **Not an unguessable address per couple.** The image still holds the names, proxies cache it, and anyone with
  the address can fetch it.
- **Open tracking off** for this message. It is a pixel per couple, and Apple's proxy makes opens meaningless.
- **Click tracking off.** It routes the redeem link through a tracking host and logs the code there. The App sends
  with Resend, which sets both on the sending domain. Check whether either can be set per message.
- **The code is never shown as text** in the HTML or the plain text. It rides only inside the redeem link.

### 1.7 The plain-text part

**Always send one.** Use `multipart/alternative` with a `text/plain` part. Some clients, watches, screen readers
and filters read it, and a missing or mismatched text part is a spam signal.

**What it says.** The same words in the same order: the greeting with the names, the sentence, who sent it, then
"Start your plan:" with the full redeem link alone on its line, never wrapped, then the footer. Leave out an ASCII
card, the code on its own line and any tracking. Keep lines under 78 characters except the link.

The words follow the truths that bind: "plan", 18 months from the day they start it, never "for the next 18
months", no price.

### 1.8 Why the button is a real link

- **Nothing else can respond to a press.** Email has no JavaScript, and most clients strip `<form>` and
  `<button>` or make them inert.
- **Build it bulletproof.** An `<a href>` with padding sits inside a table cell with the indigo fill. For classic
  Outlook, either draw it as a VML `roundrect` or accept square corners there; it keeps radius 8 elsewhere. Never
  use an image, which vanishes when images are off.
- **Why it matters.** A real link survives images off, dark mode, the plain-text part, a keyboard and a screen
  reader. Its true address shows on a long press or hover, which is how a careful couple checks it is not
  phishing. Under the button, say in words where it goes ("It opens app.signalstudio.ie."). Do not print the full
  address, which would show the code.
- **Link scanners open links first.** Microsoft Safe Links, corporate gateways and some webmail open links before
  the person does, so opening the redeem link must never start a plan by itself: the couple presses to start on
  the page. Today a visitor who is not signed in is sent to sign-up, so a scanner starts nothing. A signed-in
  visit redeems as the page loads (`src/app/redeem/[code]/page.tsx`). Keep this rule in view if that page changes.
  This study does not change it.
- **Interaction lives on the redeem page.** Turning the card, copying and the rest happen there, where CSS, the Web
  Animations API, the keyboard and screen readers all work.

### 1.9 Two conflicts with code custody in the App today

Observed while reading. Nothing has been changed. Both are for the founder to schedule as App work with its own
review:

1. **`/redeem` is not excluded from analytics.** `src/lib/public-analytics-boundary.ts` excludes `/p`, `/s`,
   `/share` and `/embed` only. GA4's default page view sends the full page address, path and query. In
   production, `/redeem/<code>`, and the sign-up address it redirects to
   (`/sign-up?redirect_url=%2Fredeem%2F<code>`), would therefore reach Google Analytics. That breaks "analytics are
   off on the redeem page" and "never in an analytics event".
2. **The code is a path segment**, so it lands in request logs and browser history, against "never anywhere
   logged". A URL fragment never reaches a server, but using one would change how the page redeems, and this study
   leaves redemption as it is.

### 1.10 Where I am unsure, and how to settle it

**Open points:**

- caniemail's data was tested between 2020 and 2023, and clients have changed since.
- Which row the new Outlook for Windows follows (likely Outlook.com).
- Dark-mode classes for Gmail on the web, Yahoo and classic Outlook on Windows.
- Whether full inverters leave every image alone.
- How Gmail and Yahoo show `cid:` images.
- How each client treats a GIF with no loop count.
- The weight budgets, which are conventions.
- Whether Resend's tracking can be set per message.

**How to settle them:** render on real clients. A paid render service (Litmus, Email on Acid) is a purchase, so it
is the founder's call. The free route is test inboxes on Gmail, Outlook.com, iCloud and Yahoo, opened on real
phones and sent from an isolated test environment. That route needs email switched on in that environment, which
is also his call while email is off.

---

## Part 2 · The reference screenshot

A dark payments dashboard from another product, sent by the founder on 3 December 2026 as "a tiny little bit of
inspiration". It stays out of this repository, and nothing in it is copied: no layout, colours, icons, names or
figures. What it does well, as principles, mapped to Ink:

| Principle | Where in the console | What Ink already gives | Take | Avoid copying |
|---|---|---|---|---|
| **Status is a glyph beside a word**, so a column scans without reading | Plans register ("Where it stands"), Home's waiting lines, Needs you | The shelf's grammar: a solid seat for started, a 1.5 px outline for given, the outline plus a red ring for undelivered, a rule seat for withdrawn. The season ruler already uses it as 10 px marks; the register uses only the red dot | A 10 px seat in shelf grammar before every standing word, so the register, the shelf and the season ruler share one alphabet | Tinted pill fills behind words, a hue per state, green for success, an icon set. In Ink, status is a mark beside words, and started is fg, never green |
| **An applied filter is a chip you can remove** | Plans, whenever the register is narrowed from elsewhere: a shelf count pressed on Home, the season window, a search | Filter buttons (All, Waiting, Started, Withdrawn), the season caption with "Show all", the close icon (SPEC 5.16) | One quiet chip per active narrowing above the sheet: a mono key, a Geist value and a close mark with a 44 px hit, such as `WEDDINGS` 3 May to 30 May. Closing it says what shows in the live region | A "+ Filter" query builder (a coordinator who visits weekly does not build queries); filled chips |
| **The sidebar ends in who you are** | Rail foot | The person (initials ring, name, role) and `AS OF`; the amber dot on Account while a payment is due | Keep the foot as the one fixed place for who is looking and as of when. If a person can belong to more than one venue, a switcher goes here (not known, so not invented) | A balance-style summary card. LANGUAGE forbids echoing the numeral in the rail, and a card on a card. No trend pill |
| **Selected rows are lit; quiet rows rest** | The open line in Plans; Team | The open line takes `--fill` and a 2 px fg bar on its left edge; names fg, cells fg2 | On the open line the cells step from fg2 to fg as well, so the line being read is the brightest thing on the sheet | Dimming quiet rows below fg2 (the reference's quiet text looks below AA; Ink holds AA on every text node); checkboxes and bulk selection (no bulk action exists, and withdrawing is one plan at a time) |
| **A bright figure with a quiet tail** | The numeral, row figures | "57." with its square full stop; row figure in fg, unit in fg2 | Nothing to add. It confirms Ink's grammar | Currency, decimals, a trend arrow or a percentage pill (no price; rates only on large enough bases) |
| **Density and rhythm**: rows of about 56 px, one hairline, one left edge, quiet chrome, the work in an inset rounded panel on a darker canvas | Register, rail | Lines of 60 (compact 44), `--rule` hairlines, a panel inset 8 with radius 12 and a white .10 ring on `#0f0f10`. The same rhythm already | Evidence that a dense sheet on ink can feel premium. Keep the register calm and let the headline, the ruler and the card carry the scale | An icon on every navigation item (Ink uses mono indices), photo avatars (a couple's only mark is the card's monogram), a raised block for the current place (Ink uses a white bar), a search icon |

The reference teaches the working views. It has nothing to offer the gift itself, whose delight comes from the
card as an object and from its motion (SPEC 9.3 and 9.5).

---

## Sources

- caniemail.com feature data, read from its public repository on 3 December 2026: [`@keyframes`](https://www.caniemail.com/features/css-at-keyframes/)
  (tested 25 May 2021), [APNG](https://www.caniemail.com/features/image-apng/) (6 February 2020),
  [GIF](https://www.caniemail.com/features/image-gif/) (6 February 2020),
  [`prefers-reduced-motion`](https://www.caniemail.com/features/css-at-media-prefers-reduced-motion/) (20 February 2021),
  [`prefers-color-scheme`](https://www.caniemail.com/features/css-at-media-prefers-color-scheme/) (8 March 2023),
  [`@font-face`](https://www.caniemail.com/features/css-at-font-face/) (19 December 2023).
- Litmus, [The ultimate guide to dark mode for email marketers](https://www.litmus.com/blog/the-ultimate-guide-to-dark-mode-for-email-marketers),
  February 2025: the three dark-mode behaviours, the client lists, and image techniques.
- The App's own source, read only: `src/app/redeem/[code]/page.tsx`, `src/lib/public-analytics-boundary.ts`,
  `src/components/analytics/google-tag.tsx`, and `package.json` (Resend).
- From memory and not re-checked today: Gmail's 102 KB clip, the GIF delay clamp, the February 2024 Gmail and
  Yahoo sender rules, and the absence of `rgba()` in classic Outlook.
