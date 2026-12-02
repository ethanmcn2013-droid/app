# Venue console · critique of the first build (k3)

Frames judged: `visual/shots/k3-*.png` (home, give, a plan open and insights at 1440×900, home and a plan at 390×844). Tokens read from `foundation.css` and `master.html`. Written for six designers. It says what fails and what a better version must do. It does not choose the look.

## 1. The verdict

The first build is a correct, tidy wireframe presented as a finished look: white, #f7f7f7, #141414, one stock indigo and 14px type, with nothing on any screen a stranger would call beautiful. The two things the founder asked to feel, the gift and the 80, are the palest things on Home: a blank 340px card cut off by its own band, and eighty 10×14px outlines that mostly vanish into the page. The thinking, the wording and the order are strong enough to keep, and the surface has to be rebuilt around them with real hierarchy, material, colour and feedback.

| Measure | Score | One line |
|---|---|---|
| Visual craft | 4 / 10 | Aligned, consistent and legible, but anonymous: default greys, one type voice, one flat material, no object anyone would remember. |
| Emotion and delight | 2 / 10 | One 0.32s card settle and one row fade. A product about giving that never once feels like a gift. |
| Utility | 6 / 10 | The right facts in the right order in honest words, held back by buried time left, checkbox-shaped marks, a filler column and phone actions below the fold. |

## 2. Screen by screen

### Home (1440×900)

- The card is 340px wide and 479px tall, and only 307px of it shows. The counter band clips it at y=364. The CSS says the cut is on purpose. On screen it reads as a layout bug.
- At rest the card is #fff on #f7f7f7, about 1.07:1, holding three lines of 12 and 13px grey type and an empty 220px underline. The hero object is a blank form.
- The second sheet behind the card is a 12px sliver turned 2.2 degrees. Too small to read as a stack, large enough to read as a misalignment.
- "Who is it for?" at 40px is the only large thing on the page, and it is a form label. The couple, the venue and the number 80 never get a display size.
- "23 of 80 given this year. 57 left." is 20px in #474747, half the size of the question above it. It is the founder's first ask.
- The shelf is 80 slots in a 556×34px strip. The 57 unused slots are 1px #d6d6d6 outlines on white, about 1.5:1, so "57 left" is drawn as almost nothing. The one failed slot is a 10px red outline nobody will find.
- Every row starts with the same 10×14px rectangle with a 1.5px ink border and 2px corners. It is an unchecked checkbox. People will try to tick it.
- "Runs until" says "18 months from their start" on all seven visible rows. A 180px column carries one fact seven times.
- "Standing" says "Sent, not started" four times in one weight. Only "Not delivered" differs, by text colour alone.
- No started plan is visible in the first 900px, so "how long each individual has left" is not on the founder's first screen at all.
- Next steps ("Fix the address", "Send again", "Copy link") are 13px underlined text flush right. The one urgent action on the page looks like a footnote.
- Six columns of 13 and 14px text at a 49px pitch on #e7e7e7 hairlines is a spreadsheet export. No row has an object, a colour or a shape.
- The sidebar is 248px of #141414, 17% of the frame, holding five 14px words. About 520px between "Account" and the user block is empty ink. The heaviest region says the least.
- `k3-home--1440xfull.png` is 1440×901. The body does not scroll, so the capture stops at the fold and nobody reviewing frames has seen the lower half of Home.

### Give

- The same question drops from 40px on Home to 24px here. The moment of giving is quieter than the page that leads to it.
- Inputs are 40px tall with a #878787 border, labels are 14px/600. This is the default form every admin panel has.
- "Send plan" is about 101×40px. Inside the preview, the couple's "Start your plan" is 140×44px in solid ink. The preview's button outranks the page's own commit.
- The preview opens on Email, so the card is behind a tab on the one screen where a gift is made.
- The email is a stock transactional layout: centred 14px grey text and a black button. "Orla & Conor," is 20px in the same grotesque as the field label beside it.
- "This uses 1 of your 57 plans left." is 12px #686868 under the buttons. A good thought, set where nobody reads.
- Everything below y=630 is empty white, 30% of the frame. The form floats top left and the composition never resolves.
- Nothing in the frame hints at what happens on send. It promises no moment.

### Plans, with a plan open

- The card in the panel is the 164px mini with 11px type. On the page about one couple's gift, the gift is a thumbnail.
- The section that holds the card is labelled "What you entered". The card is what they receive, and the label undersells it.
- The code "VENUE-EMMA9-QSHN4" is 20px mono, the largest text in the panel after the names. A string outranks the people.
- "Copy link", "Copy code" and "Print the card" are equal 40px outlined boxes. Nothing says which one matters for this plan now.
- "Send again in 18 min" is a grey filled disabled button. The only filled control in the panel is the one that cannot be pressed.
- The open row is marked by a 2px ink edge and a #f7f7f7 tint, 1.07:1 against white. At a glance you cannot tell which row the panel belongs to.
- "17 months left" and "28 months left" are 12px #686868 on the second line of the status cell, with no drawn measure. The founder's second ask is the smallest text in the row, and 17 looks the same as 28.
- The allowance is demoted to a 13px subtitle under "Plans".
- Eight uppercase mono labels sit in one 440px panel (What you entered, Wedding, Given by, How, Hand it over, Their link, Their code, So far). It reads as a debug inspector.
- "Find a couple" and the four-count filter are two bordered boxes side by side, both heavier than the rows they serve.

### Insights

- Every mark is #141414 on white: seven 20px dots, seven 8px bars, 23 slots. No hue, no scale, no emphasis. It is a printed spec sheet.
- Weeks run top to bottom as horizontal bars, so the growth from 6 to 12 couples in six weeks never forms a rising shape. The best news on the page is neither said nor drawn.
- The headline is 24px, the same size as "Plans". "6 of the last 7 days" is never set as a figure.
- The seven day dots sit in a 420px strip at the top left of an 1144px pane. "Every day this week" is rendered as seven bullets.
- Content stops at x=1124. The right 268px is empty in every section and the left 268px holds one 14px label per section. Half the width does no work.
- "Fewer than 3 so far" is a 78px dashed outline. The privacy rule is right. The drawing looks like a missing asset.
- "16 of 23 couples have started" reuses the checkbox strip. A proportion drawn as 23 tiny boxes is slower to read than the sentence above it.

### Phone (390×844)

- Home: the shell takes 92px (a 48px ink bar and a 44px tab row) before any content.
- Home: the card is 280px wide and is sliced at y=660 by the allowance band, showing 236 of 395px. On a phone the cut looks broken, not intended.
- Home: the shelf wraps to rows of 20 and one and a half rows fit above the fold. No register row is on the first screen.
- Home: the 358×56px button is the only colour on the screen, a flat #4f46e5 slab.
- Plan: the card is the 164px mini, 42% of the width, with 11px type. The phone is where a coordinator shows or hands over a plan, and the object is at its smallest.
- Plan: "Copy link" is cut by the fold at y=844 and every other action is below it. The reason to open this page on a phone is 800px down.

## 3. System-level causes

- **Palette.** 22 values, and the frames use two hues: #4f46e5 (a framework default indigo) on one button per screen and #ac272c on one phrase. Ground is #fff and #f7f7f7. Nothing is warm, nothing belongs to a venue, and #2f9e6a exists but "started" was denied it by rule.
- **Type scale and weight.** One family, two weights, eight sizes: 11, 12, 13, 14, 15, 20, 24, 40. Nearly all text is 12 to 15px, there is no step between 24 and 40 and nothing above 40. Names, labels, numbers and buttons share one voice.
- **Mono micro labels.** 11px uppercase Geist Mono at 0.08em appears more than 15 times across the frames. It is a developer-tool habit and it sets the tone of the product.
- **Depth and material.** Two shadows (0 1px 2px at 6%, 0 8px 28px at 10%), #e7e7e7 hairlines, white on white. Counter, sheet, card and shelf are named in comments and are not visibly different materials.
- **The gift object.** Empty at rest, clipped on Home, behind a tab on Give, 164px in the panel. It never appears whole, large and finished in any graded frame.
- **The allowance of 80.** Said at 20px, drawn at 10×14px, with unused units far under 3:1. The number that tells a venue what it owns has less ink than the column headings.
- **Rows.** Six text cells at 13 to 14px, no drawn time left, a repeated filler value, state in one weight, actions as text links, a mark that copies a checkbox.
- **Data visuals.** One colour, one bar thickness, no time axis, no annotation, no figure above 24px. Honest and mute.
- **Motion and feedback.** Two keyframes in the file: a 0.32s card settle and a 0.2s row fade. No `:active` rule on any control. Copy feedback is a label swap. Nothing happens to the 80 when a plan is given.
- **Navigation shell.** A 248px ink column with five text links, the venue as a 14px label and 520px of empty black. It frames a gift product as a back office.
- **Phone.** The desk layout stacked: clipped card, late register, shrunken gift, actions below the fold.

## 4. What is right and must survive

- The hybrid: the counter to give, the register to keep, the allowance on screen, time left on started plans, insights across all couples together.
- The words. "Who is it for?", "With the compliments of Glenmara House", "A private wedding plan for", "23 of 80 given this year. 57 left.", "Sent, not started", "Ready to hand over", "Not delivered", "Fix the address", "This uses 1 of your 57 plans left.", "Saturday 10 June 2028. Their plan runs until three months after the day."
- The order: not started above started, soonest wedding first, the undelivered plan above them all.
- One question and one field to begin, then email or hand over, with the real email and card shown beside the form and the names appearing as typed.
- The allowance as a sentence as well as a drawing, with a route to more plans and no price.
- Privacy restraint: no activity for one couple, no last-used time, no time of day, no ranking, small numbers withheld ("Fewer than 3 so far", "Too few to show a rate yet"), and the rule stated on the page in plain words.
- "Nobody at Glenmara House can see what you plan unless you choose to share it" in the couple's email.
- The plan beside the list at desk and as its own page on a phone. The five places. No bottom tab bar, no drawer.
- The floor already met: 44px touch targets, text at 4.5:1 or better, state in words before colour, counts computed once in `lib.js`, reduced motion honoured.
- Invented data only, exactly as `fixture.js` gives it.

## 5. A world-class version would

1. **Card.** Show the plan card whole, never clipped, at least 420px wide at 1440 and at least 300px wide at 390, as the most beautiful object on the screen: five of five people shown Home for three seconds point to it when asked what the couple gets.
2. **Card in use.** Set the couple's names on the card at 32px or larger in a voice of their own, update them on every keystroke, and give the empty card a designed resting state that is not a blank underline.
3. **Allowance.** Set the "left" figure at 48px or larger at desk and 32px or larger on a phone, draw all 80 so each can be counted and each unused one holds 3:1 against its ground, and keep the given-to-left proportion readable when the frame is shrunk to 360px wide.
4. **Time left.** Show time left on every started row in words and as a drawn measure, so 17 months and 28 months differ at a glance, with at least three started plans visible in the first 1440×900 of Home.
5. **Rows.** Set names at 16px or larger, never repeat one value on more than three rows running (say it once in the group head), give every next step visible bounds and a 44px target, use a mark nobody mistakes for a checkbox, and let a stranger find the undelivered plan in under one second.
6. **Palette.** Use a palette a stranger cannot mistake for a framework default: no stock indigo, a ground with a chosen temperature, at least two hues beyond the action colour, each with a written job (one of them for "started"), every text pair at 4.5:1 and every mark at 3:1.
7. **Type.** Carry a display step of 56px or more used once per screen, at least five clearly different levels on Home, a distinct voice for the couple's names and the venue's name, and mono only for the literal code and tabular figures.
8. **Depth.** Give ground, sheet and object three distinct materials that still separate in a greyscale copy of the frame, with the card still the first thing seen in that copy.
9. **Giving.** Make giving a plan a sequence of 600 to 1200ms in which the card becomes the couple's, the count of 80 changes by one in view and the new row lands in the register, never blocking the next input, with a still equivalent under reduced motion.
10. **Feedback.** Design rest, hover, press, focus and busy or disabled for every control, answer every press within 100ms, and confirm "Copy link" and "Copy code" in place within 150ms with more than a label swap.
11. **Insights.** Draw the weeks left to right as one shape that rises from 6 to 12, set the headline figure at 40px or larger, use the full pane width at 1440 with no empty third, make withheld values look deliberate, and include one visual a coordinator would screenshot for their manager.
12. **Shell and phone.** Keep the five places, make the shell say whose venue this is with more than a 14px label, and leave no more than a third of the sidebar as empty ink. At 390×844 show the question, the whole allowance figure and at least one register row on Home with nothing cut mid-object, and put the plan's main action on the first screen of a plan page.

## 6. Traps to avoid when overcorrecting

- **The generic gradient dashboard.** Purple-to-blue washes, glowing tiles and a "welcome back" hero are the same anonymity in a louder coat.
- **Glass for its own sake.** Blur and translucency over a pale page add nothing and cost contrast. A material must say what a thing is: counter, sheet, card.
- **Decoration that fights the task.** If the hero pushes the allowance or the register below the fold at 1440×900, it has failed. The fiftieth plan must be as quick to give as the first.
- **Illegible contrast.** Pale type on tinted ground, thin weights at 12px, text over imagery. The current build passes AA everywhere and the next one must too.
- **Emoji icons.** No emoji and no stock icon set scattered for colour. Draw the few marks needed as inline SVG, in one hand.
- **Equal card grids.** Three or four same-size tiles in a row is the template tell. One thing leads on each screen and the rest step down.
- **Wedding cliché.** Script type, blush and foil, florals, confetti on send. The user is a venue's wedding team at work, not the couple on the day.
- **Dark as a shortcut to premium.** A night ground hides weak hierarchy. Earn the hierarchy first, then argue for any ground on its merits.
- **Richer rows by leaking data.** No activity spark for one couple, no "last seen", no progress through their plan. Standing and time left are all a row may draw.
- **Rewriting the words.** The copy is the strongest part. Restyle it, do not replace it. Sentence case, no exclamation marks, no em dashes, "plan" for what a couple receives.
- **Motion that performs.** Anything over 1.2s, anything that loops, anything that replays on every visit.
- **Remote anything.** No CDN, no web font, no remote image. A second typeface is a local file or a system stack, and a real venue or person never appears.
