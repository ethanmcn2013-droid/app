# Venue console: where it stood, and what this demo changes

24 December 2026. The scores are one reviewer's judgement, out of 10. All names and figures in the demo are invented.

## What existed before

The console was never real screens. It was an HTML prototype of 16 states (`design/venue-console-directions`), the gift the couple opens (`design/venue-console-gift`), and the rules, database change and off switch behind it (`feat/venue-console`). None of it is on `main`.

| Part | Score | Why |
|---|---|---|
| The gift a couple opens | 8.5 | The best thing in the set. It has a moment and a reason to talk about it. |
| Rules and privacy | 8 | Roles, the allowance, small counts withheld, the couple's plan kept private. Written and tested, not connected to anything. |
| Giving a plan | 7 | The card fills in as you type. Half the screen was empty. |
| Couples list | 6 | Honest states and a next step for each. Reads like a stock list. |
| Look and feel | 5.5 | Tidy, cold and black. Old logo, numbered menu, fields of squares. It did not look like the app it belongs to. |
| Home | 5 | Led with how many plans were left, so the first thing a venue saw was a limit. |
| Seeing that couples use it | 4 | Seven white boxes. The one thing a venue pays to know was the weakest page. |
| Team | 4 | A list and a role menu. No joining, no pausing, no handing over. |
| A reason to come back | 3 | Nothing to do after giving a plan. |
| Room layouts, seal, sign-in | 0 | Did not exist. |

## How the demo itself was reviewed

A fresh reviewer used every screen and marked the first version between 5.5 and 7.5, with 14 faults. All 14 were worked through. A second round found eight more, also fixed, and marked it between 6 and 8 before those fixes. It has not been scored since.  `check.mjs` guards the serious ones: editing a room never changes what a couple already has, a couple is always shown the version they chose, a withdrawn layout stays with the couples who have it, the room check covers walls, doors, pillars and the fireplace, undo takes back only its own change, and a viewer cannot reach a couple's name by any route.

## What this demo does

- **Activity.** One dot a day for the plan year, larger when more couples planned. A ring marks a wedding at the venue. Totals only: a day with fewer than three couples never gets a number.
- **Rooms.** Set a guest number and the room arranges itself, or drag tables. It measures the gaps and keeps doorways clear. Publishing makes a version; couples who already chose keep theirs until they move.
- **What couples see.** The published layouts, whether each one seats their guests, and one button to use it.
- **Seal.** The disc, the indigo, the ring and the lettering belong to us. The venue supplies the mark in the middle (drawn by Claude from a description or a logo, chosen from six, or its letters), and picks from three line weights, three edges and a few words.
- **Team.** Four roles, invitations that run out after seven days, pausing, signing out everywhere, removal that hands over the person's couples, one owner always kept, and a record.
- **Sign-in.** Its own door. It never says which venues are customers until the person has proved who they are.

## What is pretend

Sign-in, emails and links do nothing outside the page. Data stays in the browser. Drawing with Claude works only where the page is open in Claude.

## Before it can be real

1. The couple has to be told what the venue sees: activity totals and the layout they chose. That notice, and its legal basis, is a founder decision. Until then `USE_MARKS_SHOWN` stays false.
2. Seating has to learn turned tables, the room's outline, and fixed things such as a dance floor. Table positions, shapes and seats already fit its `SavedTable` format.
3. The seal request runs on our server with a limit per venue, and an owner approves before anything is used. The path check in `src/marks.ts` moves with it.
4. The rules gain a manager role, which `feat/venue-console` does not have.
5. Sign-in needs its own address, its own session, and the two-step option.
