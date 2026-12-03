# Today's App, frame by frame

The hidden control for Round 1. Each frame is today's App photographed at the same 24 frames the directions are
photographed at (`frames.mjs`), saved twice: `reference/today/today-<state>--<W>x<H>[-light].png` and its blind copy
`shots/d3-<state>--<W>x<H>[-light].png` (byte-identical).

## How it was taken

- App: `http://localhost:3243`, review mode (in-memory sample data, Active Project flag on), served by `next dev` from
  the detached checkout `worktrees/app/release-9b14aa34` at `9b14aa34` (1 December 2026, "Fix six visible defects from
  the design council review (#334)"), which is an ancestor of `design/app-front-end-pass`. Photographed 3 December 2026.
- Driver: one Playwright script run through the lab's queue (`node drive.mjs <script> group=...`), one fresh browser
  context per frame, 1x scale, `isMobile` and `hasTouch` on the phone frames, `colorScheme` set to the frame's theme,
  reduced motion off.
- Each frame: load the route, wait for load and network idle, wait for fonts, hide the Next.js dev badge
  (`nextjs-portal{display:none!important}`), wait 0.8 s, perform the interaction, wait 2.2 s for animation to settle,
  take a viewport screenshot. The 1440 x 1600 frames are a tall viewport, not a full-page capture.
- Light frames: `localStorage["signal:theme-mode"] = "light"` before the first script runs (the key in
  `src/lib/theme-mode.ts`, read by the pre-paint resolver in `src/lib/app-theme-bootstrap.ts`). Each light frame
  reported `data-theme="light"` on `<html>`. Dark frames set nothing: dark is the App's default.
- The review-mode "In development. You're seeing it early." pill is dismissed for the session before load
  (`sessionStorage["signal-tasks.devbanner_dismissed"] = "1"`, the same flag its own close button sets). It never
  ships to a production build, so leaving it would show something no customer sees.
- Everything else is today's App as it renders in review mode, including what the brief removes: the "Demo operator"
  avatar (DO), the More, Development, Automations, Teacher hub and Student hub rows, "Coming soon" and "Soon" labels,
  the top bar's search, bell and avatar, and the floating chat button.
- Per-frame records (final URL, theme, the interaction actually performed, console errors, page errors, failed
  requests, sideways scroll) are in `shoot-log.json` beside this file.

## Console and network

All 24 frames: no console errors, no page errors, no failed requests (Next.js hot-reload sockets excluded), no
sideways scroll, every theme as expected.

## Frames

Key: **true** = today's App has this state and the frame shows it. **partial** = the nearest real equivalent, which
differs from the brief's state in a way named on the line. **stand-in** = today's App has no such state; the frame is
the nearest honest screen at rest.

### Desktop, 1440 x 900, dark

| Frame | Route | Interaction | Match | Console errors |
|---|---|---|---|---|
| home | `/app/home` | none | true: Home at rest ("Good morning, Orla", next big day 79, done this week, four start cards) | none |
| tasks | `/app/tasks` (Board) | none | partial: the Board for the one sample project, "The Orchard, events", whose cards include Mara & Finn work alongside Venue, Bar and Enquiry; today's header has a stat line ("0 done this week · 8 open · 1 late ...") and no board progress bar | none |
| projects | `/app/project` (Console view) | none | partial: the Projects overview, which lists one project ("The Orchard, events"), not six | none |
| peek | `/app/project` | plain click on the project name (`[data-console-row][aria-haspopup="dialog"]`, "The Orchard, events") | partial: today's project peek, a right-hand record panel (status, lead, dates, progress, what it is for, done lately) for the only listed project; there is no Mara & Finn row and no timeline in the peek | none |
| timeline | `/app/timeline` | none | stand-in: All projects opens on the Gantt (7 sample rows, Months zoom); there is no countdowns view, so this is the same screen as calendar | none |
| calendar | `/app/timeline` | none | true: the All projects Gantt at its default Months zoom is today's calendar-style view of every project | none |
| plan | `/app/timeline/mara-finn` | none | true: the Mara & Finn plan (header, runway, milestone list, What guests see) | none |
| edit | `/app/timeline/mara-finn` | click the first open milestone row (`[data-row-button]`, "Menu tasting at The Orchard, 1 Aug, in 16 days") | true: the milestone panel open in the side column (name, date, show on the shared page, where guests see it); "Add milestone (N)" is visible in the list header | none |
| guest | `/app/timeline/mara-finn` then `/app/timeline/mara-finn/preview` | click Preview (`a[aria-label="Preview"]`) | true: "This is what guests see", the guest page at desktop width under the preview bar (Back to timeline, Link live, Desktop and Phone) | none |
| collapsed | `/app/home` | click "Collapse sidebar" | true: Home with the sidebar as an icon rail | none |
| switcher | `/app/home` | none | stand-in: today has no workspace switcher; Home at rest (same as home) | none |
| account | `/app/home` | click the top-right avatar (`button[aria-label^="Account:"]`, "Account: Demo operator") | partial: today's account menu (Settings, Your activity, Language, Get help, Upgrade, Give a guest pass, What's new, Log out, View profile), opened from the top bar, not from a profile at the sidebar's foot | none |

### Phone, 390 x 844, dark

| Frame | Route | Interaction | Match | Console errors |
|---|---|---|---|---|
| home | `/app/home` | none | true: Home at rest on a phone | none |
| tasks | `/app/tasks` | none | partial: the Board on a phone (columns as pills), same project and stat line as desktop, no progress bar | none |
| projects | `/app/project` | none | partial: Projects on a phone, one project listed | none |
| peek | `/app/project` | tap the project name (`[data-console-row][aria-haspopup="dialog"]`) | partial: the project peek opens as a full-screen panel, not a bottom sheet, for "The Orchard, events"; no timeline in it | none |
| timeline | `/app/timeline` | none | stand-in: All projects as phone cards with small Gantt strips; no countdowns view | none |
| plan | `/app/timeline/mara-finn` | none | true: the Mara & Finn plan on a phone, with the docked "Add milestone" button | none |
| drawer | `/app/home` | tap "Open navigation" | true: the sidebar as a drawer over Home | none |

### Light, 1440 x 900

| Frame | Route | Interaction | Match | Console errors |
|---|---|---|---|---|
| home | `/app/home` | none (theme set before load) | true: Home in light; today's light theme keeps the sidebar and floor dark and lightens the sheet | none |
| projects | `/app/project` | none (theme set before load) | partial: as the dark projects frame, in light | none |
| plan | `/app/timeline/mara-finn` | none (theme set before load) | true: the plan in light | none |

### Tall, 1440 x 1600, dark

| Frame | Route | Interaction | Match | Console errors |
|---|---|---|---|---|
| home | `/app/home` | none | true: Home with the year of activity below the fold, and the sidebar's Chat section with who is online | none |
| plan | `/app/timeline/mara-finn` | none | true: the whole milestone list (Now, Coming up, Later, Done, Not going ahead, the marks legend) and What guests see | none |

## What a reader should know before scoring

- Today's sample data disagrees with itself, as the brief records: Projects lists 1 project, Home says 6 active, and
  Timeline shows 7 rows. The frames show that as it is; it is part of what the control is judged on.
- The "Next big day" card on Home is today's only countdown. It names the project ("The Orchard, events"), not the
  couple.
- Three frames are stand-ins because the state does not exist today: timeline at desktop and phone (no countdowns
  view) and switcher (no workspace switcher). Eight are partial: tasks at desktop and phone (no board progress bar),
  projects at desktop, phone and light (one project listed), peek at desktop and phone (a record panel for the one
  project, no timeline, and on a phone a full-screen panel rather than a bottom sheet) and account (the menu lives in
  the top bar). The other thirteen are true equivalents.
- The guest frame shows today's guest page under the App's own preview bar ("This is what guests see"); the guest
  page below the bar is unchanged.
