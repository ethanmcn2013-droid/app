# Timeline, Master 4 in the app

Source: `design-refs/timeline-master-4` (M4-Core, M4-System, m4.css). Master 4 roles map onto v3 tokens in `.m4` and `.page`, so light and dark follow the app theme.

## Token departures

- `--m4-bg` uses `--v3-canvas`, not M4's paper white. The page sits inside the app shell and must match its surface.
- `--m4-accent` uses `--v3-accent` (app violet), not M4's blue. One accent across the app.
- `--m4-btn` uses `--v3-solid`. It is M4's near-black solid button in light mode, and it inverts in dark mode like every other app solid.
- `--m4-line`, `--m4-edge` and `--m4-edge-soft` use `--v3-border`, `--v3-control-border` and `--v3-border-strong`. They are the closest app hairlines, so M4's own greys are not added.
- No typed wordmark. M4's "timeline." and "Made with signal." are retired with the lowercase marks: the page carries the Signal Studio ring and dot instead. See The mark and the foot.
- Share opens a sheet instead of M4's popover, because sharing here makes a real link. See The share sheet.
- Header sits under the app top bar at 64px, not M4's 72px. Two stacked bars at 72px crowd 900px heights.

## Layout

- Stage at content widths over 960px: hero and panel (1fr / 380px, gap 72), rail, then the band the date calls for, with the owner or guest column beside it.
- Single column at 960px and under (container query), so the shell sidebar never squeezes the stage.
- Phone header: Preview and Share shorten to one word each and share one row.

## Motion

- Next pulse: 2.4s, two runs, then still. Off under reduced motion.
- Tips and menus appear without movement. Hover colour changes only.

## Shared page

- `/s/[token]` renders `M4Timeline` as the guest, through `SharedTimelineArtifact`: the same component as the owner's Preview, so the two cannot drift.
- Only the shared page adds: the Signal Studio mark and "Timeline" in the header, a guest Share (share sheet, else copy), the real Follow along signup (`TimelineFollow`, `variant="m4"`), the server calendar file, and the view counter. The owner's Preview keeps a stand-in form.
- The editor's "What guests see" phone frame renders the same component at phone width.

## The mark and the foot

- The mark is the Signal Studio ring and dot, drawn from the geometry the app's sidebar uses (`suiteMarkMetrics(24)`, `SIGNAL_INDIGO`), in `m4-brand.tsx`. It is never typed and has no full stop.
- Header of a guest's page (shared page, loading, follow and unsubscribe pages, the showcase): the mark at 22px, then "Timeline" at 600, the section's name as the app says it. Read aloud as "Signal Studio Timeline".
- Foot, right: the lockup, the mark at 16px and "Signal Studio" at 600, 14px. No "Made with". On the shared page it links to the product page; elsewhere it is not a link. A guest's "Updated 15 July" stands quietly before it.
- Foot, far left: "A gift from Beech Avenue House", only when the page's data names the venue that gave the timeline (`giftedBy`, optional, a name and nothing else; see `audience-timeline.ts`). The owner's own note follows it after a middle dot.
- Phone: the gift line, then the mark on the next line, with "Updated" at that line's end when Play all has its place beside "Dates".
- Where the name comes from (founder's call, 14 Dec 2026): on a published page, the server reads the Project's current venue grant (`readCurrentVenueGiftName` in `src/server/db/venue-welcome.ts`: a wedding comp on the Project that has started and not expired or been revoked, whose code carries venue-edition sponsor JSON) and sets `giftedBy` to its `sponsor_name`, trimmed.
- No grant, an ended one, a name that fails the `giftedBy` rule, or a failed read: no line, and the page renders as normal. Unpublished pages read nothing. Only the display name crosses; the two boundary tests hold that every other sponsor detail stays off. The Mara & Finn demo keeps its own invented venue.

## The first date

- Before the day is said, the owner's question leads the page: the name steps back to 28px and the question takes up to 64px, one line where the column allows. Phones keep the name at 40px and the question at 30px. In the single column the question stands alone; the owner's column and footer come back with the count.
- The question is drawn once, above the stage and the phone column, so there is one field and one label at every width.
- On a laptop, name, question and field fill the height of the name and count, so the line does not move when the count arrives. Suggested dates sit beside the owner's column for the same reason.
- The owner's eyebrow says "Your timeline" until the timeline is shared. Guests keep "A shared timeline".

## The date card (owner only)

- Every date opens where it stands: its mark and label are one button, and so is its row in Coming up, All dates and the phone list (rows carry a chevron). There is no separate editor.
- On the stage the card hangs from its mark at 376px: under it, above it when only that fits, else beside it. It follows the mark when the date moves. It is never taller than the screen has room for; what does not fit scrolls inside, so Done is always in sight. Opening one never scrolls or shifts the page. In the single column, or for a date with no mark, it is the app's bottom sheet.
- The card uses the page's own field, solid button and label sizes. Enter: 160ms, scale 0.97 and opacity. A moved date slides 320ms. Both are off under reduced motion.
- Every field saves as it is left. The calendar only fills the date in; the day is kept when the calendar or the field is left, and one Undo takes back the whole edit. In the sheet the latest message and its Undo sit in the foot.
- Hiding or removing the big day is asked once more in the foot (and under its switch in Share), with what guests will see instead (`bigDayLoss`). Escape and the first button keep it.
- A date just added comes into view with a light behind it that fades (1.9s, opacity only; off under reduced motion).
- A failed save keeps the typed words; a switch or button that failed goes back and says so.
- A lock marks a date that is just for the owner, once others have the link. Before sharing there are no locks.
- The first and last labels narrow and wrap where the next label's words would meet them.

## The big day

- "The wedding day", "opening day" and the rest are said only of the real one: the date flagged final, or the row on the plan's main date. With it hidden, taken off or never named, the page counts to the last date it has, under that date's own name, with no final reminders. The owner's column says so (`noBigDay`, `bigDayPrivate`).

## The line before it is measured

- The server writes every place on the line against the page's width (`railFluidPlaces`, `100cqw`); the browser then works in pixels (`railPlaces`). A test holds the two together at every width, so nothing jumps.

## The share sheet (owner only)

- `components/share`. A 460px dialog on a laptop, the same sheet from the bottom on a phone. One press of Share waits for any switch still saving, puts the page on, makes the link and copies it. It says "copied" only when the browser allowed it.
- Before: what guests will see, a switch for each date, and Share. After: the link, with the dates folded under one line.
- The link is never sent with the page. Until Copy link is pressed the field shows only that there is one.
- A new link and turning off are asked once more in the foot, where the first press was. The keyboard lands on the safe answer, and Escape is that answer too.
- On an archived project the link can be copied and turned off, and a date can be hidden. Nothing new goes out.
- The link's end date lives on Page details. The sheet only says it.
- Page details holds only what belongs to the whole page: a note for the day, getting there, a thank you, what a chat shows and the link's last day. Anything about one date is on its card. Writing a note turns the preview to the day it shows on and scrolls to it. Each field saves when it is left, and a save changes only that field.
- A page note reaches the guest page only while the page shows it (`withNotesDue`). Before then it is not in the page's source either.
- Review: `?say=share-…` opens each state (`REVIEW_SHARE_STATES`). `?share=open` opens the sheet anywhere.

## The news offer (owner only)

- When a date guests can see has moved, a quiet bar asks whether to tell the people following. Nothing is emailed without a press: the bar opens the email, and only the sheet's "Send to 42 people" sends it.
- The bar sits where messages sit (bottom right, or clear of the app's bar on a phone), 384px, on the page's surface. It waits for the open card and the save message, so one thing is said at a time, and hides in the guest preview. Enter: 220ms, opacity and 8px. Still under reduced motion.
- With no followers, on an archived project, or before the page is shared, there is no bar. One offer shows at a time, newest first.
- The sheet can be closed while emails go; the bar carries on with the progress and the result.
- The owner's column promises reminders only. News is the owner's choice.
- Review: `?say=news…` opens each state (`REVIEW_NEWS_STATES`). Moving a date guests can see makes an offer too. The followers and the sending are invented.

## Date details

- Time, place and a note for guests are optional per milestone, stored in the plan's existing presentation settings (`timeline_project_presentation.settings_json`, keyed by milestone id). No new column.
- The day panel takes the final milestone's time and place, else the plan-wide place from the older settings. Other milestones show "2pm · Place" on their row, before the note.
- Notes are guest-visible, as Master 4 shows them to guests ("For you"). Publishing copies details only for the selected, shown milestones.

## Photos

- Up to three per date, owner-added, in the owner's order. The first is the cover. None, one, two or three all look finished. A guest gets photos only for a date on the published page; addresses are made by `guestPhotos` from the page's own ids.
- The line, the lists and the folded row draw the cover alone (the picture held up over a mark is the one place the others are shown, below). There is no stack glyph and no count on a picture. Where a row already has words (the phone list, Coming up, the owner's card) it says "3 photos", and only past one (`photoCountWords`). A note that comes before it loses its one closing full stop, so the line reads "Keep an eye on your post · 3 photos" (`subLine`). A date's button says it aloud too ("Has 3 photos.", "Open the photos.").
- On the line the dot becomes a 44px round picture, and the words and months stand further off (`data-photos`). The ring is its state, 2px off: done and passed grey, next violet with the pulse, the final ink with a small flag. With a fine pointer the picture is held up over its mark; nothing depends on that.
- Held up, a date with two or three photos shows them once through and comes back to the cover, where it rests while the pointer stays: it never loops. The peek rises as it always has (up at 290ms). The cover is held 700ms, each of the others 1000ms, with a 360ms ease-in-out fade of opacity between; two photos end at 2.71s, three at 4.07s. The one coming in fades over the one before, which stays whole beneath it, so the picture never dims (as in Play all). The box is the cover's; the others fill it, cropped the same way. Under the photo a thin line has one part for each photo, and a part fills while its photo is up; back on the cover, the first part is the one left full. One photo: the peek exactly as it was, with no line.
- Leaving and coming back starts from the cover. The keyboard's focus ring holds the picture up and plays it the same way. A touch screen has no hover, so nothing changes there. Reduced motion: the cover alone, no other photo and no line.
- The other photos are asked for (the small files) the first time a peek opens, never with the page, and nothing starts until they are decoded. One that will not load is left out, and its part of the line with it.
- The timing is the stylesheet's alone: keyframes `peekIn` (a photo), `peekFill` and `peekClear` (the line), with fixed delays counted from the moment the peek opens. The page only says when that is, by setting `data-live` on the peek, so a script can pause the animations and step through them (`getAnimations`, `currentTime`). There is no timer.
- `data-peek` on a mark's `li` is the pointer resting there, for a script that has no pointer: the same rule as `:hover`, so it too needs a fine pointer and asks for the photos the same way.
- A guest's press on a mark opens the photo itself, so its peek stays where it is (`data-lifts`) and the photo is picked up from it, the largest copy in sight, and put back on it if it is still up. The owner's press opens the card, which has the photo in it, so that peek is taken away as before.
- On the phone the list keeps the state dot. A date to come has a 60px print on the right; one behind us is a 3:2 picture with "7 months ago". While folded, the earlier ones are one row of square prints; past four, three and a tile that opens the rest.
- `M4Photo.width` and `height` hold every space before a picture loads. A small one that will not load leaves the plain dot and row; in the folded row it leaves a quiet square.
- Small crops sit 22% down, where faces are. `FOCUS_Y` in `m4-photo-model.ts` and `.print` must agree, or the lift jumps.
- `PhotoViewer` is a native modal dialog, dark in both themes. It lifts from the largest copy in sight (380ms) and goes back to it (240ms). Close button, Escape, a press outside, or a drag up or down put it down; sideways or the arrows go through a date's own photos, then to the next date ("Photo 2 of 3" beside the day). Only the cover lies on the page, so only the cover is lifted from its place and put back on it; a second or third photo fades. Going along, the photo before stays whole beneath the one coming in (260ms) and goes only as that one arrives, so the room is never empty between two photos; the photos either side of the one on show are fetched and decoded ahead (`decode()`), so the next is there when it is asked for. If the page behind is drawn again while a photo is held, whatever lies in its place then is given back when it is put down. A photo is never cropped there, whatever its shape. The dialog itself can hold the keyboard (`tabIndex={-1}`), so after a press on the photo the arrows and Escape still work. Reduced motion: no movement at all.
- The owner's card leads with the photos. None: Add a photo. One: the picture, with Add a photo and Remove photo under it. Two or three: a strip of square prints in their order; the first carries a small dark "Cover" chip in its bottom left corner, on the photo itself; under each of the others is one quiet text button, "Make cover", which brings that photo to the front (the cover's space under it stays empty, so the row is level); a cross on each takes it away; and the place the next one goes while there is room. There are no arrow buttons: on a strip of photos they read as "next photo". Any order of three can be reached by making covers. Nothing is replaced. Deleting is always asked once more ("Delete this photo for good?"). One thing happens at a time; the other buttons wait in their places. A photo that does not save leaves alone, and a move that does not save goes back and says so. A photo that moves takes the keyboard with it: once it is the cover, to the photo itself. "Make cover" is 40px tall, 44px on a phone.
- The one picture on the card: On a wide screen at least 840px tall the whole 3:2 picture shows; 9:4 below that, 3:1 below 760px. A date that has passed shows "Already done" on the card itself, not under the fold. It shows as soon as it is chosen and goes back if it does not save; with the card closed, a message says so.
- Review: files from `public/demo/mara-finn`; changes stay on the screen. `?say=photo-slow`, `photo-failed`, `photo-large` ask for how the next one goes (an add, a delete or a move). `?say=day-planning`, `day-wedding`, `day-after`, `day-year-later` show the page on another day, and `photos-sparse` gives dates with none, one, two and three photos (`reviewDayOf`; they can be joined with a comma).
- The count of dates done is the owner's alone. Guests see neither the bar nor any count of what is behind.

## Play all

- "Play all 8 moments" plays every date that has a photo the viewer may see, in date order. A moment is such a date; the word is used for playing only, and the page still says "dates". Fewer than two moments: no control.
- A guest's control on the stage is in the header, immediately left of "Share this timeline": the same 40px outline pill, its words at 600. It is there in every state before the day has passed, the photos held up over the line never cover it, and nothing under the header moves. "Updated" is at the foot of the page. Looking back, it is the hero's own action under the names and is not said again in the header.
- On a phone it is a quiet outline pill (36px, a 44px target) beside "Dates" ("Updated" then goes to the foot of the page), and the header keeps the mark and Share.
- The owner's own stays at the end of the band's heading, because its line about private dates stands with it (below). Previewing as a guest shows the guest's place.
- Tried and not kept: under the calendar button in the day's panel. It made the panel taller, so the line moved down 28px, it sat where the held-up photos rise, and it had no place on the wedding day's panel beside Get directions or once the panel gives way to Looking back.
- It plays in the photo viewer's own dark dialog (`PlayAllViewer`), never on a white card. It opens dark first (160ms), and the photo, words and controls come only once the page behind is covered (220ms), so a photo is never seen through to the page. What plays, for how long and what each key does is `m4-play-model`, which has no clock and no DOM.
- What plays is fixed as it starts: a photo added, moved or taken away on the page behind is in the next playing, never this one. The model is safe all the same: a step that is not there is the end, never an error.
- At the top, a thin light line with one piece per moment; a piece fills across that moment's photos. There is no other counter.
- A photo is held 4s; the first of a moment 0.8s longer, or as long as its note takes to read (1.5s and 0.26s a word, 9s at most). Photos change by a 400ms fade of opacity, never a slide or a cut. A photo's time does not start until it has been decoded; one that will not load is passed over. One that is slow is waited for 8s, counted only while it is playing and the tab is in sight, so a pause or a hidden tab never moves it on; then the small one will do, or it is passed over.
- The name, the full day and the date's note stand directly under the photo, and the controls under them: one column, as wide as the photo, sharing its left and right edges (`--photo`, `--col`). The photo is as large as the room allows once the words and controls have their space, and is never cropped. The photo and its words are centred together; the controls keep the foot. The note fades in half a second after the name. The space for the words is fixed, so the photo keeps its place.
- The way forward is named after the next moment ("Venue booked"), and says "Finish" on the last. Space or a press on the photo pauses; the arrows go one photo; Escape closes. The keys go on working after a press on the photo: the dialog holds the keyboard itself then. It waits while the tab is out of sight. A polite status says each new moment once, not each photo.
- It ends on a card: the names, and the count's own words ("278 days until the wedding day", "Married at Beech Avenue House, 18 September 2027"), with Replay and Back to timeline. No loop, no sound, and nothing is remembered for next time. The keyboard goes back to the control that started it.
- Reduced motion: it opens paused, nothing fades, and it moves only once Play is pressed.
- The owner's own playing names private dates as usual. When one of them has a photo, a quiet line under the control says "1 private date included" with "Play guest view" beside it; on the stage "Updated" starts that line, and the list sits one small line lower. Nothing on either line is cut short or wraps. That version is built from the guests' page (`guestDto`) and nothing else, as the shared page's is.
- Phone: the photo has the whole width (a tall one, the whole height left), its words directly under it, and the controls at the bottom where a thumb is.

## Looking back

- A wedding whose day has passed, with a photo of the day the viewer may see: the count and the day's panel give way to the names in the largest type the column takes, "Married at Beech Avenue House" (the count's own after-words when there is no place), the day, and the day's cover large on the right, which opens as any date does. On a phone they stack.
- The names already stand over the day, so a guest's band under "Thank you for following" does not say it again: "The dates and photos are here to look back on." (`LOOKING_BACK_LINE`). The owner's band and a page note written for afterwards are as they were.
- Without that photo, or before the day, the page is exactly as it was. Launch, school and plain plans are unchanged (`lookingBack` in the model).

## The showcase

- `/showcase/timeline` is this page played by a script, for the marketing site to frame and for films: `M4Timeline` as the guest, on the invented Mara & Finn plan, with nothing redrawn. Public, signed out, never indexed, no analytics. It is given the guest's dates only, so the private date is not in its HTML or its props (`showcase-route.test.ts`).
- One table of cues on one clock (`showcase/showcase-script.ts`). A drawn pointer moves on eased arcs; photos are held up through `data-peek`; the real controls are clicked; and the day is turned by giving the same mounted page another day's dates. A laptop's script is about 25 seconds and loops: the page is left to be read for three seconds; the pointer passes over the first three dates (the cover only, about 0.7s each), settles on "Invitations sent" for its three photos, shows the next two dates' second photos, and rests on the wedding day while the day turns; it opens that photo, goes on one and back one, puts it down into Looking back, and after a second and a half of stillness presses "Share this timeline" (found by `data-m4-share`, since Play all stands beside it before the day). Under 700px there is no hover, so a touch starts Play all, touches on the player's own way forward take it through all seven moments (about 1.6s each), the wedding day is held, and a touch closes it into Looking back: about 18 seconds.
- Along the line one photo hands over to the next: the next is held up three fifths of the way through the pointer's hop, 110ms before the last is let down, so there is never a moment with neither.
- The pointer is a clean arrow, about 23px tall in a frame 1440 wide (ink, a 1.5px white edge, a soft shadow) and dips on a press. Its tip goes to the middle of a date's photo, never its flag, and beside a control's glyph or after its words, never over them. It fades with the veil at the loop. On a phone it is a touch mark, there only around a tap. It stands in the top layer, so it is over the photo viewer.
- A guest's page has an arrival only for a script (`entrance`): the count runs on the script's clock, the line draws, and each mark lands in turn (dot 0.6 to 1 and opacity, 220ms, 110ms apart; its words fade only). Off under reduced motion. The owner's own arrival is unchanged.
- What the script's pointer rests on shows it by the same rule a real pointer does: `data-hover` beside `:hover` on the outline button, a mark that opens, and the viewer's round buttons.
- The day turns from planning to the wedding day as time going by: the count runs down from 429 to 0 by the motion it arrived with (1s, on the script's clock through `entrance`) while the line is gone along to the day; then what differs fades through, opacity only. The old count, the panel's button, "Next" and the blocks under the line go fully (160ms) before the page is given the wedding day, and the new come in after (240ms, the blocks 80ms behind the count), so no frame has two states. The header, the line and the marks do not move.
- In the viewer the words say "Today" throughout. They and the controls fade (120ms) before the page behind becomes the day after, as a cut under the dark, and only then is the photo put down, into Looking back.
- The script's press on "Share this timeline" shows the product's own "Link copied" and sends nothing: no share sheet, nothing written to the clipboard (`GuestShare`'s `scripted`). Once a visitor has taken over, the button is the real one.
- The loop's seam is the page's own white: 400ms out, and 380ms in while the next arrival begins.
- Any real pointer press, key or touch stops the script at once and leaves the visitor in the page as it stands, with a small "Replay" in the corner. While the script plays, a real pointer cannot hover or press anything.
- It plays only while at least two fifths in sight and the tab is showing. Under reduced motion nothing plays: the day after is shown, still, with a small "Play" that starts Play all.
- `?t=<ms>` draws one moment and holds it, `?autoplay=0` waits at the start, `?script=off` is the page by itself. `window.__showcase` (`durationMs`, `seek`, `play`, `pause`, `ready`) is how a film steps it (`scripts/showcase/film-timeline.mjs`).
- Every photo the script shows is decoded before the first cue.

## Presets: Launch and School

- Picked by `m4VariantOf`: the plan's market setting first (`launch`, `school`, `wedding`, `event`), then the audience kind (`couple` is a wedding, `class` is a school year, `module` is plain). Weddings are unchanged.
- Launch (M4-Launch): "A shared opening timeline", counts to opening day, "Opening day · Saturday", "Doors open at 10am", people follow along, owner column "Updates".
- Launch open (M4-Launch-Open): after opening day the hero reads "Open now at [place]", the panel is "Opened · [weekday]" with the place and a solid Get directions, and no calendar.
- School (M4-School, M4-Phone-School): counts to the next date ("After that" band), "The school year", "Aug 2026 – Jun 2027", dates pass on their own ("3 of 13 dates passed", status "Passed"), parents follow, "Parent updates", no place under the phone hero. Add to calendar adds every date to come; on the shared page it subscribes to the page's own feed so changes reach guests. After the last date, guests see "Next year" when the owner set one; an owner "during" window (exams) holds its heading and hides it.
- Not built from the design: Launch open's "Stay in touch" opt-in to hear from the shop directly. It needs a consent model and sender the backend does not have, so the page keeps the timeline's closing note instead. Opening hours have no field yet.

## For you

- Each milestone has a For you switch in the editor, beside time, place and note. Stored as `forYou: true` in the same presentation `settings_json` item; off removes the key. No migration.

## Other surfaces on Master 4

- Current preview: `M4Timeline` as the guest with `privatePreview` (no calendar, no follow, no share).
- Audience studio: the owner view in the canvas (Edit opens the settings form below), plus the phone preview.
- `TimelinePhonePreview`: the guest view in a 390px frame.
- `/s/[token]` loading: `M4Skeleton`, blocks on the M4 grid. OG image: M4 type and layout; data-free unless the owner opted in.
- Follow confirm and unsubscribe: `M4ActionPage` frame with the follow action in M4's look.
