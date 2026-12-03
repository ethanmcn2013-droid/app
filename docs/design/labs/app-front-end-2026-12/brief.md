# Elevation brief · app-front-end · 2026-12

Round 1 of the App front-end pass. Approved by the founder on 3 December 2026 ("Yes, start Round 1") from the plan at
https://claude.ai/artifact/BaogwcfDKZXk9xTbhCB2Th (private). Exploration only: no app code changes, no PR, no deploy.

## Target

The signed-in Signal Studio app (app.signalstudio.ie): project management for non-technical teams. This engagement
designs the whole app's front end as one system, so the Master 4 timeline language (its marks, countdown and rail)
becomes the spine of the signed-in app:

- the shell and sidebar (workspace switcher, pinned projects, free-trial card, profile with presence);
- Home (the front door: what is next, this week, four KPI cards, needs a look, a year of activity);
- the Tasks board's header (how much of the board is done and what is left);
- Projects (an overview of every project, and a timeline "peek" that grows out of a project on hover or focus);
- the Timeline section (all projects as countdowns, a secondary calendar view, one plan as the coordinator's working
  version of Master 4, editing a milestone in place, and the exact page guests see).

Round 1 builds three fully resolved whole-app directions over one sample world, photographs them, and scores them
blind beside today's app. The founder picks. Nothing after the pick is decided here.

## Audience

A coordinator at a small events business who is not technical, running six live projects with a small team, who
opens Signal several times a day to see what is next and to keep every couple and client on track.

## Fixture

One sample world, `shared/world.js`, read through one accessor, `shared/derive.js`, so every count on every screen
agrees (Home, Projects, Timeline, Tasks and the sidebar may never disagree about the same fact).

- Pinned clock: Thursday 16 July 2026, 09:10, Europe/Dublin. Every relative date derives from it, and every screen
  that shows a date states today somewhere.
- Workspace: The Orchard, an events business. Two other invented workspaces appear only in the switcher.
- Person: Orla Byrne, coordinator and workspace owner, shown with her initials or a generated portrait (never "DO" or
  "Demo operator"), and a green presence dot.
- Team: four or five invented colleagues; two are online.
- Projects: six active and one wrapped. The hero project is Mara & Finn's wedding on Saturday 3 October 2026, 79 days
  away, with ten milestones (from the App's review fixture), thirteen tasks, and a shared page guests follow. The
  others: two more weddings, a 60th birthday, a corporate day and a shop or supper-club launch. Each has milestones,
  a standing (on track, at risk or off track, derived, never typed), an owner, a colour and tasks.
- Free trial: "Free trial · 6 of 14 days left" with Upgrade. Sample wording; the real trial length and plan names are
  the founder's pricing call.
- Sources the world is unified from: `src/lib/review-suite-fixture.ts`, `src/server/demo/tasks-demo.ts`,
  `src/server/projects/project-portfolio-review.ts`, `src/modules/timeline/lib/roadmap/demo-data.ts`,
  `src/lib/calendar-frame.ts` and `src/server/home/home-bento-read.ts`. Today those disagree (Home says 6 active
  projects, Projects lists 1, Timeline 7); the lab's world is the single source.
- Everything is invented. No real people, venues or companies.

## States

Every direction resolves every state. A direction answers `dN.html?state=<id>&theme=dark|light` and also works when
driven by hand (sidebar rows, menus and toggles really work).

Desktop, 1440 x 900, dark (the App's default theme):

| id | What it shows |
|---|---|
| home | Home at rest |
| tasks | Mara & Finn's Tasks board with the board progress bar |
| projects | Projects overview, every project |
| peek | Projects with Mara & Finn's timeline peek open |
| timeline | Timeline, all projects, the default countdowns view |
| calendar | Timeline, all projects, the secondary calendar view |
| plan | One plan: Mara & Finn, the coordinator's Master 4 |
| edit | The same plan with one milestone open for editing in place, and the add affordance visible |
| guest | "See it as a guest": the exact Master 4 page guests see |
| collapsed | Home with the sidebar collapsed to its icon rail |
| switcher | Home with the workspace switcher open |
| account | Home with the profile menu open |

Phone, 390 x 844, dark: home, tasks, projects, peek (as a bottom sheet), timeline, plan, drawer (the sidebar as a
drawer).

Light, 1440 x 900: home, projects, plan. Tall, 1440 x 1600, dark: home, plan (to judge what sits below the fold).

`node shoot.mjs --key=dN` photographs all 24 frames and fails loudly on a console error, a failed or remote request,
sideways scroll or a near-empty screen.

## Register and materials

The Signal design system, not a new palette:

- Colours: only the values in `src/ds/v3.css` (both themes) and `node_modules/signal-ds/tokens/` at any alpha, named by
  role in `shared/tokens.css`. A direction may propose additive tokens, each named with its hex and argued in its
  notes; they enter that direction's measured gate as declared proposals. Nothing existing is redefined.
- Colour roles, from Master 4: indigo (the accent) means next, focus and the wordmark's full stop; an ink fill means
  the one main button on a view; grey means done. No green for any standing state, with one exception the founder
  asked for: the presence dot. Red and amber each keep one job (it failed and needs you; it is late or at risk).
- Type: Geist and Geist Mono, weights 400 and 600, an explicit line-height on every style, tabular figures. Geist Mono
  for figures, dates, counts and keyboard hints only; section labels stay sentence case.
- Motion: the App's ease-out `cubic-bezier(0.23, 1, 0.32, 1)`; one purpose per motion; everything honours
  `prefers-reduced-motion`. Every delight moment carries an explicit verdict: animate, or stay still.
- The floor and sheet stays: the page sits on an inset sheet over a darker floor. The founder likes it; directions
  may refine its geometry, not remove it.

## The gate

9.5, unanimous, across the seven standard seats, for the build rounds after the lock. Round 1 is the directions
phase: the seven seats plus a fidelity lens (Master 4 and the Signal tokens) score the three directions and today's
app blind, to inform the founder's pick. The pick is the founder's.

## Decided — inherit, do not re-explore

- **Change, 3 December 2026 (founder, verbatim): "inbox" "my tasks" and "notes" are not needed in the sidebar or the
  app builds at all for this front end, these will be retired in prod eventually.** So Inbox, My tasks and Notes are
  gone everywhere in every direction: no sidebar row, no view, no count, no link, no command-palette entry, no
  mention in copy (Home's actions and sentences included). This overrides every earlier line of this brief that
  names them.
- The sidebar's information architecture, approved 3 December 2026 and amended as above, top to bottom: the
  workspace switcher ("The Orchard" with up and down chevrons, opening a switcher) and a collapse control; Search with
  its shortcut (the only search in the app); Home; a Work group of Projects, Tasks, Timeline, Files and Analytics;
  Your projects (pinned, each with its colour and progress) with All projects and the
  Wedding hub as one row; Chat (with a count, and who is online); the free-trial card with Upgrade; the profile
  (portrait, green presence dot, name, role, a menu holding Profile, Settings, Theme, Shortcuts, Help and Sign out).
- Removed from the sidebar: More, Development, Automations, the Teacher hub, the Student hub, every "Coming soon"
  row, and the footer icon row. Removed from the top bar: its search, its avatar and its bell.
  Automations stays reachable from search and Apps. Teachers and students are not a target until August 2027.
- The founder's four calls on 3 December 2026: three whole-app directions scored blind against today's app; the
  trial card's wording as sample text; Automations leaves the sidebar; the switcher shows The Orchard plus two
  invented workspaces (whether one account holds several workspaces is a later build decision).
- Tasks gets a progress bar split by status ("5 of 13 done · 8 to go") that grows when a card lands in Done.
- Projects is an overview of every project; hovering or focusing one grows its Master 4 timeline out of the card;
  on a phone the same content opens as a bottom sheet.
- The Timeline section opens on countdowns (one Master 4 rail per project, ordered by the next big day); the Gantt
  becomes a secondary calendar view drawn in Master 4 marks with no legend.
- Home keeps the year of activity, and gains a one-sentence summary with two actions, the next big day as a Master 4
  countdown, four KPI cards with trends (open, due this week, late, done this week) and a "Needs a look" list.

## Protected — elevate with a scalpel, never re-imagine

- **Master 4** (the founder's final timeline, `reference/master4/`): its marks (done: 14px grey with a tick; deadline
  passed: grey, no tick; next: indigo ring and dot that pulses twice then holds; upcoming: 12px ring; for you: ink ring
  with a flag above; final: ink ring with a flag; final and next: indigo ring with a flag; final and done: filled ink),
  its three colour roles, its countdown hero (names, the numeral, date, time and place), its stage layout (1440 x 810
  scaled to fit, 64px margins, columns 64 to 924 and 996 to 1376, a single scrolling column below 1024 or when the
  scale drops under 85%) and its phone rules (two or more done milestones fold behind Show; more than ten milestones
  fold to the next five, every "for you" and the final; no Coming up on the phone; in the last two days, details come
  first). The guest state renders Master 4 itself. Directions may change the dose of the language in working views,
  never the marks' meaning.
- **The floor and sheet**, as above.

## Open — the actual exploration

The look and the feel of the whole app: the material and grounds, how much of the colour budget is spent where, the
type scale, density, the sidebar's treatment and its motion, Home's composition, how the Master 4 language scales
from a page guests read once into a tool a coordinator works in every day, the peek's choreography, the progress
bar's form, and the single memorable moment on each surface. Bold before restraint: the founder rejected a restrained
first build of another surface as underwhelming, and separately rejected treatments that drifted from the Signal
tokens. Be ambitious in composition, scale, motion and craft, inside the tokens.

## What binds

- Signal tokens and roles, as above; `docs/brand.md`; the voice rules in Studio's `BRAND.md` (plain, active, sentence
  case, no exclamation marks, no banned words); `docs/FIRST_CONTACT_TEST.md` for first-contact language.
- `docs/SUITE_URL_AND_NAMING_CONTRACT.md`: no retired route names in copy or links.
- The product is described as project management for non-technical teams.
- The repository is public: invented people and companies only; no third-party product screenshots, logos or copy;
  nothing from the private decks beyond technique.
- Blindness: no direction's name appears in its artboard, its scripts or its frames. Names live only in
  `DIRECTIONS.md` and the review record, written after scoring.

## What is out of scope

The server and every data model (plans, trials, multiple workspaces, notifications), the Files, Analytics,
Chat and Wedding hub pages themselves (they are sidebar rows here), the marketing site, the venue console, and
production. Seats do not spend findings on them.

## Delivery

Branch `design/app-front-end-pass` (App repository) · lab `docs/design/labs/app-front-end-2026-12/` · shared
foundation in `shared/` · directions as `d1.html`, `d2.html`, `d4.html` with their folders · today's app as
`reference/today/` · frames in `shots/` (Git LFS) · judging in `judging/` · the comparison page in `review/`, published
as a private artifact "App front end · Round 1". At the pick: `lock.md` records the founder's choice and words, then the
build waves start on this branch (shell and sidebar with the Tasks progress bar, then Timeline, then Projects, then
Home), each through the measured and behaviour gates and the panel to 9.5.
