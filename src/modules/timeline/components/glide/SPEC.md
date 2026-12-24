# The wedding's timeline

What a wedding (`m4VariantOf(dto) === "wedding"`) sees, the couple and their guests. `M4Timeline` is the switch: every other plan keeps the page in `../m4/SPEC.md`. Same props, same model (`buildM4Model`), same date card, share sheet, first question, suggestions, news offer and All dates. Nothing here calls a server or stores anything.

## Files

- `glide-view.tsx`: the page. `glide-line.tsx`: the wide line. `glide-down.tsx`: the phone's column. Both are in the page and a container query hides one.
- `glide-layout.ts`: which dates stand as photos and which as words, and every size. `glide-words.ts`: what is said. No DOM in either.
- `line-engine.ts`, `reel.ts`, `motion.ts`: what moves. `glide-shots.tsx`: a date's photos.
- `glide-large.tsx`, `large-engine.ts`: the large view.
- In `../m4`: `m4-photo-set.tsx` is the photos on a date's card, `m4-skeleton.tsx` the loading page.

## The wide page (content over 960px)

- The couple's line, their names and the count; then one row of tiles with the line under it; then the day, its time, place and calendar; then what is still to say, beside the owner's or the guest's column.
- One photo date is open and the others are slim. Going onto a tile opens it. Going across the open one glides through its photos. A press opens the large view.
- A closed date shows the middle of three photos, else its first. A photo is cropped 22% down, where faces are, and never stretched.
- A date with no photo is words. One past date is a quiet tile. Several share a list. The dates to come share the violet panel. The wedding day is a violet card until it has a photo. No invented picture, ever.
- A list holds 6 rows and the rest are in All dates. A date just added is never folded, for as long as the page is open (`keptOf`), not only while it pops in.
- A list stops growing at 420px, or 560px on a plan without photos. The open photo and then the wedding day have the rest.
- With more than 10 dates, only the next ones keep a list. Other runs of dates without photos fold into one narrow tile that opens All dates.
- The only date with photos shows all of them side by side.
- A tile is never under 66px. When there are too many the line runs on past the edge and follows the open date. The wedding day, and up to two dates after it, is held at the far edge (`Line.pin`) and the rest fades as it goes under. When the page opens, the next date's list is in sight too.
- For the couple, the words under a tile, a row and the day's card open the date card. A guest can open photos and nothing else. On an archived plan the same buttons say what the date is, never Edit.
- "Play all" is there when two dates have photos.

## Before and after

- No date yet: one violet panel where the photos will be. A guest reads "We're getting married", or the couple's own words, and can sign up in it. The couple set the day in it, or add a date. Add a date is there at every width.
- After the wedding: "Thank you for being part of it" for guests and "Married on" the day for the couple, with "Play it from the start" when two dates have photos. The couple's own note after the day always stays. No count of dates done or passed.

## The phone

- The latest photos lead, then every date from the beginning down one line, with today on it. A thumb goes through a date's photos.
- On the last days the plan of the day, the way there and the calendar come first.
- Everything pressed is 44px.

## The large view

- A native modal `dialog`, dark in both themes. The whole photo, never cropped. Under it: the date, how many photos, and the line with this date spread out on it.
- It goes through every photo of every date in order. A press goes on (the left 30% goes back on a phone), and so do the arrows, a swipe, a pull with the mouse and the wheel. Home and End go to the ends.
- Escape, Close, a press outside or a pull of 90px up or down puts it away. It goes back to where that photo lies on the page, even when it is another date than it came from, and the keyboard goes there too. From All dates it goes back to the list.
- Play stays 2.9s on a date's first photo, 2.3s on the next ones and 4.2s on the very last. It waits for a photo that has not loaded. At the end it offers to play again.
- The keyboard starts on Close, or on Pause when it opened with Play all, so one press stops what moves.
- For the couple a private date has its lock, and Edit date puts the photo away and opens that date's card.

## A date's photos on its card

- The page holds up to `perDate` photos a date, set by the server. At 1 the card is the one-photo card, word for word: Add a photo, Replace, Remove photo. Plans that are not weddings are always at 1.
- Above 1: the picked photo is large, all of them are under it in order, and the bar is about the picked one. Replace keeps its place. The arrows move it. Deleting asks first.
- A photo shows as soon as it is chosen. If it does not save, what was there comes back and a line says so.

## Movement

- Every move is a spring on one clock (`motion.ts`). It never swings past, and it can be turned round halfway. Transform, clip and opacity only; the styles come off at rest.
- The edge between two photos goes with the hand. The pictures drift behind it at 0.3 of the way.
- A new date or photo grows out of where it belongs (`startsOf`), and the row changes height with it (520ms). The count runs to its new number (640ms). When it starts to count something else, the words change over instead.
- Small files first. A photo is decoded before it is shown. The large file is only fetched for the open tile when that needs it, and for the large view once it has landed.
- Reduced motion: nothing travels. The same things happen at once.

## The first paint

- Every size is written once in `glide-layout.ts` over `Ops` and read twice: as CSS against `100cqw` and `100vh`, so the server sends the settled page at any width, and as numbers for the movement. A test holds the two together. Measure the container, never the window's width.
- The loading page has the same frame and heights. With scripts off, a `noscript` rule in it shows the page the server sent. That rule sits in the first cascade layer because Tailwind hides `[hidden]` with an important rule in a later one.

## Kept from the page before

- The couple's own words are always drawn: the line above the names, their name for the day, the notes for the day and after it, the way there, each date's note.
- After the wedding the count is the days married, unless they wrote their own words.
- Guests never get a private date, its photos, a count or bar of what is done, the owner's notes, controls or locks. `glide-contract.test.mjs` holds this on the page the server sends.
- Another member sees the dates without photos. An archived plan can be read and not changed.
- Keys: each date is one Tab stop. Left and right go through its photos and on to the next date. Home and End go to the ends. N adds a date.

## Review

`?say=` on the owner's page and the shared page: `day-wedding`, `day-after`, `day-year-later`, `photos-sparse`, `photos-past`, `photos-none`, and on the shared page `dates-one`, `dates-many`. On the owner's page `photo-one` allows one photo a date, and `photo-slow`, `photo-failed`, `photo-large` ask for how the next one goes.
