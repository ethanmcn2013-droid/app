# Direction A · Register

File: `direction-a.html`. Frames: `shots/a-<state>--<WxH>.png`, 10 states at 4 sizes.

## Thesis

The console is a record. A coordinator trusts it because every couple is accounted for on one continuous white sheet of ruled lines, with nothing behind a tab or inside a card. Plans are grouped by what the coordinator needs to know next: who has not started yet sits above who has, and withdrawn plans fold to the foot. Giving a plan is writing the next line in the book, so it happens in a real text field at the head of the sheet and opens in place, never on another page or in a modal. A plan opens in place too, bracketed by two ink rules, and the lines around it stay where they were. State is said in words first, then in fill, and in hue only twice (a plan that was not delivered, and payment due). Indigo is spent once per view on the one next thing. The viewer has nothing to do, so the viewer's sheet has no indigo at all.

## Chrome

- The App's ink sidebar (`--v3-chrome`, `--v3-sidebar-w`), slimmed to the venue's name, three destinations (Plans, Team, Account) with mono counts, "Signal Studio" said once, and the signed-in person at the foot.
- The page you are on is marked in white, not indigo. The accent is saved for the sheet.
- No product navigation. A venue has no projects, so Home, Notes, Tasks and Timeline do not belong here.
- A viewer's sidebar has two destinations, Totals and Account. The page is named for what it is.
- Below 1024 the sidebar becomes a 52px top bar: venue name left, the destinations right, initials at the end. Three destinations fit one line, so there is no menu to open.
- Below 640 each line becomes a two-line entry (couple, then date and where the plan stands). The next-step column moves inside the open plan. The telemetry strip turns on its side, label left and figure right. Nothing scrolls sideways.

## What it deliberately sacrifices

- Warmth. This is a ledger, and a plan is a gift. The home sheet says "given" in words but never looks like giving. A venue that wants to feel generous will find this direction correct and a little cool.
- A sense of occasion at the moment of giving. The form is a line with four fields, not a card with the couple's names set large.
- Visual hierarchy by size. Everything is 13 to 15px. The only large type is the code, the viewer's totals and the first-run welcome.
- Any picture of the couple's side. The console never shows what the couple will see.

Where it gives some of that back:

- The first-run sheet. "Welcome, Róisín." at 32px, one paragraph on what this is for, and the empty book shown honestly as blank ruled lines that fade out.
- The line just written. "Plan made for Niamh & Ruairí. Ready to hand over." with the code set at 28px, the one object a person carries out of the room.
- One sentence in the give form that is about the couple and not the software: "Orla & Conor get their own private wedding plan, with the compliments of Glenmara House."

## Where it breaks a standing decision

None that I know of. Three places where it reads the brief narrowly and someone should confirm:

- A viewer sees two destinations, not three. Team is not offered to a viewer.
- The activity record shows a couple starting by its day and never its hour, although the fixture event carries a time. The day is the whole of what a venue may know about when.
- The redeem link from `VC.redeemLink` carries the word the copy rules ban. It appears only inside the link itself, never in a label or sentence.

## Proposed token changes

No new colour, radius, shadow or easing. Everything below is additive and declared as `--x-` at the top of the style block.

Layout constants:

| Name | Value | Why |
| --- | --- | --- |
| `--x-row` | 48px | One ruled line. The 44px tap floor plus a little air. |
| `--x-pad` | 40px, 24px below 1024, 16px below 640 | The sheet's side gutter. |
| `--x-gap` | 16px, 12px below 640 | Gap between ledger columns. |
| `--x-cols` | `20px minmax(160px,1.3fr) 132px minmax(190px,1.6fr) 124px 140px 12px` | Mark, couple, wedding, plan, how, next step, open. One grid for labels, rows and the give form so they align. |

Type sizes (the App's scale, named so no size is a one-off):

| Name | Value |
| --- | --- |
| `--x-t-micro` | 11px |
| `--x-t-small` | 12px |
| `--x-t-meta` | 13px |
| `--x-t-body` | 14px |
| `--x-t-field` | 15px |
| `--x-t-lede` | 16px |
| `--x-t-figure` | 20px |
| `--x-t-title` | 24px |
| `--x-t-code` | 28px, 21px below 640 |
| `--x-t-total` | 32px, 28px below 640 |
| `--x-t-sum` | 40px, 28px below 640 |
| `--x-micro-track` | 0.08em |

Dark values for the sidebar. These are the App's own values from `src/components/shell/shell.module.css`, not new ones. `foundation.css` carries only the light theme, so they are named here and the sidebar re-points the `--v3-*` tokens to them, exactly as the App's shell does. Proposal: move them into the shared foundation as the sidebar scope so all three directions use one copy.

| Name | Value |
| --- | --- |
| `--x-spine-fill` | `rgba(255,255,255,0.07)` |
| `--x-spine-hover` | `rgba(255,255,255,0.06)` |
| `--x-spine-selected` | `rgba(255,255,255,0.1)` |
| `--x-spine-border` | `#2c2c2c` |
| `--x-spine-text` | `#ececec` |
| `--x-spine-text-2` | `#b8b8b8` |
| `--x-spine-text-3` | `#8f8f8f` |
| `--x-spine-accent` | `#8b87f8` (focus rings only) |

## Candidate delight moments

| Moment | Verdict | How |
| --- | --- | --- |
| The line being written. After "Send plan", the entry closes and the new row arrives at the head of "Not started yet". | Animate | The row's height opens over 220ms on `--v3-ease` and its tint (`--v3-row-selected`) holds for about two seconds, then fades. With reduced motion the tint alone holds. The frame shows the held tint. |
| The mark filling when a couple starts. Ring to solid dot, and the row moves from the first group to the second. | Restrained | The venue is almost never watching at that moment. The row is simply in its new place on the next visit, and the group count says it. |
| The first-run empty book. Blank ruled lines fade out under the three numbered lines. | Restrained | Static. The fade is a mask, not a motion. The generosity is in the copy and the room. |
| "Copied" on the copy buttons. | Animate, minimal | The label swaps to "Copied" for 1.4 seconds. No toast, no tick, no colour. |
| A plan opening in place. | Animate | Height and the chevron's quarter turn over 180ms on `--v3-ease`. Nothing slides in from a side. |
| Loading. | Restrained | A slow opacity breath on bars that sit exactly where the text will. No shimmer sweep. |

## Plan-state words

| Fixture state | Words on the line | Mark | Why |
| --- | --- | --- | --- |
| `sent` | **Sent** today, 09:58 · **Sent** 6 Apr, 8 days ago | Ink ring | The fact and how long the couple has had it. The age is what tells a coordinator whether to send again. |
| `ready` | **Ready to hand over** since yesterday | Ink ring | Says whose move it is. "Ready" alone does not say for what. |
| `send_failed` | **Not delivered** 12 Apr | Red ring, red words | Plain, and blames nobody. "Failed" sounds like the coordinator did something wrong. The next step says what to do: Fix the address. |
| `redeemed` | Started 17 Mar | Solid ink dot | The couple "started". It names what they did in their own terms and reveals only the day. Set in regular weight because a started plan needs nothing from the venue. |
| `withdrawn` | Withdrawn 26 Mar | Short stroke, name struck through | The way a ledger voids an entry. Still on the record, visibly set back. |

Group headings carry the same words: "Not started yet" (given, and waiting for the couple), "Started" (these plans belong to the couples now), "Withdrawn". "Code" is used only for what a couple types. The delivery column says "By email" or "Code and link".

## What two slots read in their other cases

`due`, as shown (payment due): "Payment is due. Every plan you have given keeps working, and couples keep theirs. Róisín Kehoe can sort this out in Account." Standing reads "Payment due" in the warning tone. Giving stays available.

`due`, when the subscription is cancelled: Standing reads "Ended". The notice reads "Glenmara House's subscription has ended. You can't give new plans. Every plan a couple has started keeps working, and couples keep theirs. Róisín Kehoe can start it again in Account." The give line is off, with the placeholder "New plans can't be given while the subscription is ended". Rows keep Copy link. Send again and Withdraw stay available for plans not started, pending the founder question below.

`unavailable`, as shown (nothing can be made): "New plans can't be made right now. Every plan below still works, and you can still send again, copy a link or withdraw. Please try again in a little while." The give line is visibly off and says why in its own placeholder.

`unavailable`, when only email is down: the give line stays on. Inside the form, "We email it for you" is disabled and reads "Email is not sending right now. You can still make the plan as a code and link." "A code and link" is selected. On the home sheet a one-line neutral notice says "Email is not sending right now. Plans can still be made as a code and link." Send again on existing rows reads as plain text: "Sending is paused".

## Assumptions

- Payment due does not pause giving. This is a founder question. The frame assumes plans can still be given.
- When a subscription ends, plans not yet started still work if a couple opens them. If they should stop, the cancelled copy above changes.
- A coordinator sees Team in the sidebar and can read it. Only the owner can invite, change roles or remove.
- The whole line opens a plan in place. On a phone that is the only way to reach Send again, Copy link and Withdraw.
- The wedding date is a text field in the lab. The real control is the App's date field.
- "Print a card" calls the browser's print. The printed card itself is not designed here.
- "Several couples at once" is an entry point only. The 25-line sheet is not designed here.
- The resend wait shows as plain text on the line ("Send again in 18 min") and as a disabled button inside the open plan.
- The telemetry strip shows standing and plans given (4 this month, 11 in total). It does not repeat how many have started, because the Started group and the viewer's first total already say it.
- Group counts come from the plan list itself, not from `usage`, so a count can never disagree with the lines under it.
- Started plans are in wedding order, soonest first. Plans not started are in the order they were given, newest first.
- Mara & Finn's shared timeline shows as a link reading "Timeline they shared", and on a phone as "They chose to share their timeline with you". No other couple shows anything in that column.
- No price, allowance or cap appears anywhere. An allowance cell exists in code and renders only when the fixture gives a number.

## Notes on shared files

- `foundation.css` has no dark sidebar scope. I worked around it with the `--x-spine-*` values above.
- `data.js`: the plan the `given` state has "just made" (`p-10`) was made yesterday at 16:20, so the confirmation's small print reads "Made yesterday, 16:20". A `made` time a few minutes before the pinned now would read truer.
- `data.js`: `usage.waiting` read 4 while five plans were waiting. It has since been corrected to 5 on disk. This direction counts from the plans, so it was never affected.
