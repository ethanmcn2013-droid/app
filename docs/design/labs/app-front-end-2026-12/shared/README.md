# shared/: the lab's common foundation

Every direction (`d1.html`, `d2.html`, `d4.html`) builds on these files. Each section below belongs to the agent that
owns those files; add your own section under its own heading and never delete another one. You should be able to
build a direction from this page alone, without opening the source.

Load order in an artboard's `<head>` (the Master 4 files, if used, come after; see "Master 4"):

```html
<link rel="stylesheet" href="shared/tokens.css">
<link rel="stylesheet" href="shared/base.css">
<script src="shared/world.js"></script>
<script src="shared/derive.js"></script>
<script src="shared/kit.js"></script>
```

Classic scripts only (no `type=module`: Chrome blocks modules on `file://`), globals under `window.Lab`, no fetch of
local files, no remote requests. Scripts in `<head>` run before the body exists: draw inside `Lab.kit.ready(fn)` or
`Lab.kit.mount(el, ...)`.

The page contract: `dN.html?state=<id>&theme=dark|light` sets `<html data-state data-theme>`; the defaults are
`home` and `dark`. The kit does this for you on load. State ids: `home tasks projects peek timeline calendar plan edit
guest collapsed switcher account` (desk) and `home tasks projects peek timeline plan drawer` (phone), as in
`frames.mjs`.

A minimal artboard:

```html
<body>
<aside data-ground="floor" class="side">...</aside>
<main id="app" class="sheet"></main>
<script>
  Lab.views.home = function (el, ctx) {
    var big = ctx.derive.nextBigDay();
    el.innerHTML = "<h1>" + ctx.derive.greeting() + "</h1><p>" + ctx.derive.homeSentence() + "</p>";
    Lab.rail.render(el.appendChild(document.createElement("div")), big.project, { size: "full" });
  };
  Lab.views.projects = function (el, ctx) { /* ctx.state is 'projects' or 'peek' */ };
  Lab.kit.mount(document.getElementById("app"), {
    alias: { peek: "projects", calendar: "timeline", edit: "plan", collapsed: "home",
             switcher: "home", account: "home", drawer: "home" },
  });
</script>
</body>
```

---

## Roles

`tokens.css` defines every role under `:root[data-theme="dark"]` (also used when no theme is set) and
`:root[data-theme="light"]`, a `[data-ground="floor"]` scope for anything that sits on the floor, plus theme-free
radii, motion, fonts and project colours under `:root`. Every value is copied from `src/ds/v3.css` or
`signal-ds/tokens/tokens.css` (2.1.0), and the comment beside it names the token. Audited against both sources on 3
December 2026: every value matches its named token in its theme.

How `src/ds/v3.css` is read: its first block (`html:root`) is the base, which is the light theme's starting point;
the second (`[data-theme="dark"]`) is the App's default dark theme, complete on its own; the third
(`[data-theme="light"]`) is "light inside the app" (founder, 12 Oct 2026), small overrides on top of the base for
`/app` pages only. So light here = base plus the third block; dark = the second block.

| Role | Dark | Light | Use |
|---|---|---|---|
| `--floor` | #141414 | #141414 | The ground under the sheet (`--v3-chrome`, ink in both themes). The sidebar sits on it: mark it `data-ground="floor"`. |
| `--sheet` | #1c1c1c | #ffffff | The inset work sheet (`--v3-canvas`). Protected: refine its geometry, never remove it. |
| `--surface` | #232323 | #ffffff | Raised cards, menus, popovers. |
| `--sunken` | #181818 | #f5f5f5 | Wells, tracks, inputs. |
| `--ink` / `--ink-2` / `--ink-3` | #ececec / #b8b8b8 / #8f8f8f | #141414 / #474747 / #636363 | Text steps. `--ink-3` is the floor for body text: dark 5.3:1 on the sheet, 4.9:1 on a surface; light 6.0:1 on the sheet, 5.5:1 on sunken. |
| `--line` / `--line-2` | #2c2c2c / #3b3b3b | #e3e3e3 / #cccccc | Hairline and stronger edge. |
| `--accent` | #8b87f8 | #4f46e5 | Indigo: next, focus, the wordmark's full stop. |
| `--accent-hover` | #a3a0fa | #4338ca | |
| `--accent-soft` | accent at 0.16 | accent at 0.1 | The accent tint (the "next" halo, a selected row). |
| `--accent-text` | #aaa7f8 | #4f46e5 | Accent-coloured text, AA on the tint. |
| `--on-accent` | #0e0e12 | #ffffff | Text on an accent fill. |
| `--btn` / `--btn-hover` / `--on-btn` | #ededef / #cdcdcd / #141414 | #141414 / #3c3c3c / #ffffff | The one main button on a view (an ink fill). v3 has no solid-hover token; `--btn-hover` is the nearest ink step (`--ink-soft`). |
| `--danger` / `--danger-text` | #f0646a / #f48f93 | #cd2b31 / #ac272c | One job: it failed and needs you. |
| `--warn` / `--warn-text` | #e8b64c / #e8b64c | #e5a93b / #7d5710 | One job: late or at risk. In light, `--warn` is 2.1:1 on white: a mark or fill, never text. |
| `--presence` | #4cc38a | #2f9e6a | The App's success green. The presence dot only; no green for any standing state. |
| `--focus` | = accent | = accent | Focus ring (base.css draws it). |
| `--scrim` | rgba(0,0,0,.56) | rgba(10,10,12,.36) | Behind sheets and drawers. |
| `--shadow-float` | v3 shadow-pop (dark) | v3 shadow-pop (light) | Menus, popovers, the peek. Includes a 1px `--line-2` ring. |

**On the floor.** The floor is ink in both themes, so in light the light roles would draw #141414 text on #141414
(1.0:1; `--ink-3` would be 3.1:1). Put `data-ground="floor"` on the sidebar, the collapsed rail, a phone drawer or
anything else whose ground is `--floor`: inside it every role above takes its dark value, in both themes, exactly as
the App scopes the dark set on its sidebar (`src/components/shell/shell.module.css`). In dark it changes nothing.
Tested 3 December: a floor link in light failed the gate at 1.98:1 without the attribute and passed with it.

Project colours, the same in both themes, with `--on-project` (#ffffff) for initials:

| Role | Hex | Token | White on it | It on the dark sheet |
|---|---|---|---|---|
| `--project-1` | #4f46e5 indigo | `--v3-project-1` | 6.3:1 | 2.7:1 |
| `--project-2` | #2563eb blue | `--v3-project-2` | 5.2:1 | 3.3:1 |
| `--project-3` | #0f766e teal | `--v3-project-3` | 5.5:1 | 3.1:1 |
| `--project-4` | #15803d green | `--v3-project-4` | 5.0:1 | 3.4:1 |
| `--project-5` | #9333ea purple | `--v3-project-9` | 5.4:1 | 3.2:1 |
| `--project-6` | #be185d pink | `--v3-project-8` | 6.0:1 | 2.8:1 |

The App assigns colours from `--v3-project-1, 2, 3, 4, 9` (`PROJECT_HUES` in `src/components/shell/app-sidebar.tsx`);
those five keep the App's order. The sixth is pink (`--v3-project-8`): of the hues the App leaves to hand-picking
(amber, orange, red, pink) it is the only one outside the warn and danger families. Three cautions: `--project-1` equals
the light accent, so never draw a "next" mark in a project's colour; `--project-4` is green, so keep it apart from the
presence dot; on the dark sheet `--project-1` and `--project-6` sit under 3:1, so a project colour alone as a thin
line or a small dot needs a fill or a size to read.

Shape and motion (theme-free):

- Radii: `--r-xs` 4, `--r-sm` 6, `--r-md` 8, `--r-lg` 12, `--r-xl` 16, `--r-pill` 999 (px). Also 0 and `50%`.
- Easing: `--ease-out` `cubic-bezier(0.23, 1, 0.32, 1)` (the App's), `--ease-in-out` `cubic-bezier(0.77, 0, 0.175, 1)`.
- Durations: `--dur-1` 80ms, `--dur-2` 140ms, `--dur-3` 220ms, `--dur-4` 400ms. Reduced motion sets all four to 0.
- Fonts: `--font-sans` (Geist), `--font-mono` (Geist Mono). Weights 400 and 600 only.

`palette.json` lists every hex the roles use with its source (the gate refuses to run if it and `tokens.css` drift
apart), Master 4's own palette (light and dark, for the guest page only) with its radii and durations, the two
protected values Master 4's rail uses in every view (`rail`: a 1px radius, a 0.15s tip fade), and the radius,
duration and easing ladders the gate enforces.

Adding a value: never edit `tokens.css` for one direction. Put a proposal in `dN/tokens-add.json`, either
`[{ "name", "hex", "why" }]` or `{ "colors": [...], "radii": [px], "durations": [seconds, e.g. 0.18], "easings":
["cubic-bezier(a, b, c, d)"] }`, define it in the direction's own styles, and argue it in the direction's notes. The
gate checks the file's shape (exit 2 if wrong), admits the values and lists them as proposals.

Colours a direction writes itself must be roles (`var(--accent)`), or a role at an alpha. `color-mix(in srgb,
var(--accent) 20%, transparent)` is a role at an alpha; mixing two colours makes a new one, and the gate's source scan
fails it. `hsl()`, `oklch()` and friends fail the scan too.

`base.css`: Geist and Geist Mono from `../fonts/` (variable, weight range 100 to 900), border-box everywhere, margin
resets, headings and `<b>` at 600 (never the browser's 700) with line-height 1.2, controls that inherit type (so
nothing falls back to `line-height: normal`), body 14px/1.5 on `--floor` in `--ink` with tabular figures, `.mono` for
figures and dates, `.sr-only`, one `:focus-visible` rule (2px `--focus` outline, 2px offset, nothing else), and a
`prefers-reduced-motion` block that zeroes every transition and animation (a direction that wants a still
alternative, such as a mark that holds instead of pulsing, also checks `Lab.kit.reducedMotion()`).

---

## Kit

`kit.js` sets `window.Lab.kit` (and `Lab.views = {}` if no one has). On load it reads the URL and writes
`<html data-theme data-state>` before the first paint, so load it in `<head>`. Verified in Node (`check-world.mjs`,
in four time zones) and in a real browser (3 December 2026).

URL, theme and state

| Call | Does |
|---|---|
| `params()` | `URLSearchParams` of the current URL. |
| `param(name, fallback)` | One parameter, or the fallback when missing or empty. |
| `state()` / `theme()` | The current state id (default `home`) and theme (default `dark`). |
| `setState(id, { replace = true, url = true })` | Sets `data-state`, writes `?state=` with `history.replaceState` (`replace: false` pushes an entry instead; `url: false` skips the URL), then calls every `onState` listener as `fn(next, prev)`. Returns the id. Setting the current state again does nothing. |
| `onState(fn)` | Subscribe; returns an unsubscribe function. |
| `setTheme('dark' \| 'light', { url = true })` | Sets `data-theme` and `?theme=`, then every `onTheme` listener. |
| `onTheme(fn)` | Subscribe; returns an unsubscribe function. |
| `states` | Every state id in the brief (desk and phone). Unknown ids are accepted too. |

The theme comes from `?theme=`; `?v=dark|light` is an alias because the elevate audit can only pass `?v=`. An artboard
must not use `?v=` for anything else.

Views and routing

| Call | Does |
|---|---|
| `Lab.views` | An empty object directions fill, one function per view: `Lab.views.home = function (el, ctx) { ... }`. |
| `views()` | Returns `Lab.views`. |
| `ready(fn)` | Runs `fn` once the DOM is parsed (at once if it already is). |
| `mount(el, { alias, fallback = 'home', keep = false })` | Draws `Lab.views[state]` into `el` now and on every state change. A state with no view of its own uses `alias[state]` (e.g. `peek: 'projects'`), then `fallback`. The view is called as `view(el, ctx)` with `ctx = { state, prev, view, theme, kit, derive, world, first }`; if it returns a function, that runs before the next draw (a cleanup). `el` is emptied between draws unless `keep: true` (for a view that updates in place, e.g. to animate the sidebar collapsing). `el` gets `data-view`. Returns `{ redraw(), destroy() }`. |
| `go(id)` | Navigates as a person does: `setState` with a history entry, so Back returns. |
| `href(id, extra?)` | A link to a state that keeps the theme and drops `?v=`: `href('plan')` is `?state=plan&theme=dark`; `extra` adds or (with `null`) removes parameters. |
| `[data-go]` | Any element with `data-go="tasks"` navigates there on a plain click (modified clicks are left to the browser). Give links a real `href` too: `<a href="?state=tasks" data-go="tasks">`. |

Escape, focus and announcements

| Call | Does |
|---|---|
| `onEscape(fn)` | A stack: only the most recently registered layer hears Escape. Returns a remover. |
| `trap(container, { opener, onClose, initial, focus })` | Keeps Tab and Shift+Tab inside a menu, drawer or sheet and focuses `initial` (default: its first focusable, else the container; `focus: false` skips that). With `onClose`, Escape calls it. Returns `release(returnFocus = true)`, which removes the trap and returns focus to `opener` (default: whatever had focus when `trap` ran). |
| `focusables(container)` | The visible focusable elements inside it. |
| `announce(text)` | Says `text` through one polite live region (created on first use). |
| `reducedMotion()` | `true` when the person asked for reduced motion. |

```js
var release = null;
function close() { menu.hidden = true; button.setAttribute("aria-expanded", "false"); if (release) release(); release = null; }
button.addEventListener("click", function () {
  if (!menu.hidden) return close();
  menu.hidden = false; button.setAttribute("aria-expanded", "true");
  release = Lab.kit.trap(menu, { opener: button, onClose: close });
});
```

Dates, from the pinned clock (`Lab.world.today`, else the brief's Thursday 16 July 2026, 09:10). Every function takes
`'YYYY-MM-DD'`, `'YYYY-MM-DDTHH:MM'` or a `Date`, read as local wall time, so a calendar day never slips in any time
zone (checked in UTC, Los Angeles, Kiritimati and Dublin). A missing or unreadable date (a cancelled milestone has
`date: null`) formats as `''`.

| Call | Example |
|---|---|
| `now()` / `today()` | The pinned moment / the pinned day at midnight, as `Date`s. (`Lab.derive.today()` is the same day as the string `'2026-07-16'`.) |
| `fmtDay(d, { year })` | `Sat 3 Oct`; outside 2026 `Sat 17 Apr 2027` (the same as `Lab.derive.format.short`). `year: true` always adds it, `false` never. |
| `fmtLong(d)` | `Saturday 3 October 2026` |
| `fmtShort(d, { year })` | `3 Oct` (no year unless `year` is given) |
| `fmtWeekday(d)` | `Saturday` |
| `fmtMonth(d)` | `October 2026` |
| `fmtTime(t)` | `15:30` (from `'15:30'`, a datetime or a `Date`). Master 4's word form (`2pm`) is `Lab.derive.format.time`. |
| `relative(d)` | `today`, `tomorrow`, `in 16 days`, `1 day late`, `3 days late` |
| `relative(d, { past: 'ago' })` | `yesterday`, `3 days ago` |
| `daysBetween(a, b)` | Whole calendar days from a to b (`2026-07-16` to `2026-10-03` is 79). |
| `daysFromToday(d)` | Days from today; negative is past. |
| `iso(d)` | `2026-07-16` |
| `toDate(v)` | The parser the others use. |
| `plural(n, one, many?)` | `1 task`, `8 tasks`, `plural(2, 'person', 'people')` is `2 people`. |

The kit formats; it never counts. Every count and fact comes from `Lab.derive`.

---

## Gate

```
node gate.mjs --key=d1            the measured gate for one direction
node gate.mjs --key=d1 --loose    diagnostic only: Master 4's palette admitted in every state (never a pass)
```

Run it from the lab. It waits for the lab's browser lock like `shoot.mjs` and `drive.mjs`; waiting is expected. It
takes about 15 seconds once it has the lock. (`--strict` is still accepted and changes nothing: strict is the default.)

What it does:

0. Refuses to run (exit 2) without `dN.html`, when `palette.json` and `tokens.css` disagree about the role hexes, or
   when `dN/tokens-add.json` is malformed (a hex that is not 6 digits, a colour without a `name` or `why`, a radius
   that is not px, a duration that is not seconds, an easing that is not `cubic-bezier(...)`).
1. Writes `audit/dN/elevate.config.json` from `shared/palette.json`: the roles palette plus the direction's proposals;
   master `../../dN.html`; the brief's desk states; viewports 1440x900 and 390x844; Geist and Geist Mono; weights 400
   and 600; the radius (0, 4, 6, 8, 12, 16, 999 px), duration (0.08, 0.14, 0.22, 0.4 s) and easing ladders, plus
   proposals and Master 4's rail values (a 1px radius, 0.15s); an empty type ramp (filled at the lock). Working views
   do **not** get Master 4's palette: they use the roles.
2. Writes `audit/dN/guest/elevate.config.json` for the guest state: the same, plus Master 4's own palette, radii (1,
   2, 6, 8, 10, 14, 16, 20, 999) and durations (0.12s, 0.15s, 0.16s), because the guest page renders Master 4 itself
   and Master 4 is protected.
3. Scans the direction's own source (`dN.html` and every `.html`, `.css`, `.js`, `.mjs` and `.svg` under `dN/`,
   comments ignored) for colour literals: a hex or `rgb()` off the palette, `hsl()`, `oklch()`, `lab()` and the like,
   and `color-mix()` of two colours. This catches what the browser audit cannot: canvas fills, gradients built from
   strings, `color-mix()` results. A hex counts in a value position (after `:`, `,`, `(` or `=`) or as a quoted 6- or
   8-digit string; CSS id selectors and quoted 3-digit strings such as `"#add"` are left alone.
4. Runs the elevate skill's `audit.mjs` four times under one lock (refreshed every 30 seconds so a long run is never
   taken over):

   | Run | Viewport | Theme | States |
   |---|---|---|---|
   | desk | 1440x900 | dark | every desk state except guest |
   | guest | 1440x900 | dark | guest |
   | phone | 390x844 | dark | home, tasks, projects, peek, timeline, plan, drawer |
   | light | 1440x900 | light (`?v=light`) | home, projects, plan |

   The audit checks, on every painted element: palette lock (any alpha of an allowed hex, within 1 per channel),
   weights, families, text contrast at WCAG AA against the real composited backdrop, hit targets (28px minimum,
   counting an absolutely positioned `::before`/`::after` expander), radii, transition durations and easings, the type
   ramp (skipped while empty) and `line-height: normal`.
5. Writes `audit/dN/result.json`: the static findings (file, line, value, why); for each run and state, the element
   count and, per category, the count and the first five offenders; totals (including `static`); proposals;
   `ignored`; and errors (an audit that did not report, a state with no report, or a page with under ten elements).
   Prints one line per state and exits 1 on any failure or error, 0 only on a clean pass.

Ignored, and listed under `ignored` so it stays visible: a heading (`h1` to `h6`) reported as a small hit target. The
audit counts every `[tabindex]` element as a control, so a heading given `tabindex="-1"` as a place for focus to land
(Master 4's "Follow along" does this) would read as a 20px button.

Limits worth knowing:

- The audit reads computed styles 400ms after load, so a long entrance is measured mid-flight. Keep entrances
  under 400ms, or check the settled frame by hand.
- It checks transitions, not keyframe animations: a keyframe's duration, easing or colour is not gated. The static
  scan does see literal colours inside `@keyframes`.
- Transition easings named `ease`, `linear`, `ease-in-out` and `ease-out` pass (they are the browser default for
  elements without a transition). The brief's easing is `var(--ease-out)`; write it.
- Colours the browser reports in a form other than `rgb()`/`rgba()` (the result of `color-mix()`, `oklch()`) are
  skipped by the browser audit; the static scan fails them in the direction's own source. Canvas pixels, `text-shadow`
  and `filter: drop-shadow()` are not read by the browser audit; the static scan covers their literals.
- A quoted 3- or 4-digit hex in script (`ctx.fillStyle = "#fff"`) is not scanned (it is too often an id). Use roles,
  or a 6-digit hex, in script.
- Phone runs use a 390x844 viewport without touch emulation. The tall frames (1440x1600) are not run separately:
  the audit reads every element on the page, below the fold included.
- `--loose` writes `loose: true` and never passes; it is for finding where Master 4's palette leaked into a working
  view, not for the record.

Proof it works (3 December 2026), on a throwaway `d8.html` that loaded every shared file and drew a full interactive
rail, six compact rails, the guest page, role-coloured buttons and chips and a floor-scoped link:

- Clean: PASS, all 22 state runs and the static scan at 0 (exit 0), one heading set aside under `ignored`.
- Before the fixes of 3 December: FAIL in all 21 working-view states on Master 4's own 1px rail radius, which is why
  `palette.json` now carries `rail`.
- An off-palette colour built in script (`"#" + "ff00ff"`, invisible to the static scan) and a canvas filled
  `#00ff00` (invisible to the browser): FAIL, exit 1; palette 1 in each of the 21 working-view states (the guest state
  did not draw it), contrast 3 in light, and static 1 at `d8.html:68` for the canvas. Removed: PASS again.
- The floor link without `data-ground="floor"` in light: FAIL, contrast 1.98:1 in the three light states.

The specimen and its `d8/` and `audit/d8/` folders were then deleted.

---

## World

`world.js` sets `window.Lab.world` (the raw sample world); `derive.js` sets `window.Lab.derive` (the one accessor).
Load `world.js` first. Views read **only** through `Lab.derive`: they never count, filter by date or compare days
themselves, so Home, Projects, Timeline, Tasks and the sidebar cannot disagree. `node shared/check-world.mjs` (from
the lab) loads `world.js`, `derive.js` and `kit.js` in Node and checks every invariant below, and that this README
names every `Lab.kit` and `Lab.derive` export and nothing that does not exist; run it after any change to any of them
or to this file.

Everything is invented. Sources it unifies: `src/lib/review-suite-fixture.ts` (Mara & Finn's ten milestones, the
wedding date, the review day), `src/server/demo/tasks-demo.ts` (task stories and ids), `src/server/demo/messages-demo.ts`
(the team, who is online, chat unread), `src/lib/board-columns.ts` (columns), `src/lib/calendar-frame.ts` (Europe/Dublin),
`src/server/home/home-bento-read.ts` (a seeded year of activity), `src/lib/product-urls.ts` (shared link shape).

### The world at a glance

- **Clock:** `Lab.world.today` = `'2026-07-16T09:10'`, Thursday, Europe/Dublin. This week is Monday 13 to Sunday 19 July.
- **Workspace:** The Orchard (Events). The switcher also lists Fennel & Foxglove (Catering) and The Quiet Pier
  (Private dining), both invented, `current: false`.
- **Me:** Orla Byrne (`orla`), OB, Coordinator, `owner: true`, online. **Team:** Niamh Kelly (Floor lead, online),
  Dara Quinn (Head chef), Aoife Walsh (Bar manager, online), Ciarán Byrne (Grounds and setup).
- **Trial:** `Free trial · 6 of 14 days left` (sample wording), action `Upgrade`.
- **Projects** (timeline order, by the final milestone):

| id | Name | Kind | Colour | Big day | Away | Standing | Board | Pinned |
|---|---|---|---|---|---|---|---|---|
| `mara-finn` | Mara & Finn | wedding | 1 | Sat 3 Oct 2026, 14:00 | 79 | On track | 5 of 13 | yes |
| `ashgrove-day` | Ashgrove Tiles team day | corporate | 5 | Fri 9 Oct 2026, 10:00 | 85 | Off track (3 late tasks) | 2 of 6 | yes |
| `maureen-60` | Maureen’s 60th | birthday | 4 | Sat 24 Oct 2026, 19:00 | 100 | On track | 3 of 7 | yes |
| `saltbox-launch` | Saltbox supper club | launch | 6 | Thu 5 Nov 2026, 19:00 | 112 | On track | 2 of 5 | |
| `nora-cian` | Nora & Cian | wedding | 2 | Sat 17 Apr 2027, 15:00 | 275 | At risk (Florist chosen passed 10 Jul) | 2 of 5 | |
| `aisling-tom` | Aisling & Tom | wedding | 3 | Sat 18 Sep 2027, 13:30 | 429 | On track | 3 of 5 | |
| `summer-open-day` | Summer open day | launch | 3 | Sun 12 Jul 2026 | wrapped | Wrapped | 5 of 5 | |

- **Live shared pages:** Mara & Finn (`https://timeline.signalstudio.ie/s/k7Qm2xVr9TfL`, 14 guests following, next
  email Sat 29 Aug, the RSVP deadline reminder) and Maureen’s 60th (22 following, next email Sat 19 Sep).
- **Today's numbers** (all from `Lab.derive`, pinned by `check-world.mjs`): 24 open, 5 due this week, 3 late, 8 done
  this week; chat 9, 2 colleagues online; Needs a look holds 7 items; Home's sentence is
  "5 due this week, 3 late. Mara & Finn’s wedding is 79 days away."

### Shapes (raw, in `Lab.world`)

- `people[]`: `Person { id, name, initials, role, online, owner? }`. `me: 'orla'`.
- `workspaces[]`: `{ id, name, kind, initials, colour, current, members }`. `workspace: 'the-orchard'`.
- `projects[]`: `Project { id, name, eventTitle, dayNoun, kind, colour, owner, team, date, time, place, pinned, wrapped,
  oneLiner, milestones, share }`. `name` is the short name ("Mara & Finn", for rows and the sidebar); `eventTitle` is
  the event ("Mara & Finn’s wedding"); `dayNoun` completes Master 4's countdown ("79 days until **the wedding day**").
  `date`/`time` equal the final milestone's. Mara & Finn also carries `guest` (Master 4's guest-page copy: eyebrow,
  plan of the day, place lines, notes, gift line, last updated).
- `Milestone { id, name, date, time?, final?, forGuests?, forYou?, done?, doneOn?, cancelled?, note?, ownerNote?,
  guestName?, taskId? }`. `guestName` is what guests read where it differs (Mara & Finn's "Final guest numbers" is the
  guests' "RSVP deadline"). **One milestone has `date: null`:** Mara & Finn's "City hotel shortlist", `cancelled: true`,
  exactly as the review fixture has it. Never iterate `project.milestones` to draw; use `Lab.derive.milestones(p)` or
  `Lab.derive.rail(p)`, which drop cancelled milestones and sort by date.
- `share { live, url, following, followerNoun?, nextEmail, nextEmailWhat? }`. `nextEmail` is stored so Master 4's
  guest page can read it; `check-world.mjs` holds it equal to Master 4's rule, which `Lab.derive.share(p)` computes.
- `tasks[]`: `Task { id, projectId, title, status, due?, assignee?, doneOn?, milestoneId?, waitingOn? }`. `status` is
  `todo | doing | check | waiting | done`.
- `boardColumns[]`: `{ status, key, name }` in the App's order: To do, In progress, To check (the shipped "Review",
  renamed by `withPlainColumnNames`), Waiting, Done.
- `chat[]` `{ id, kind, title, with?, taskId?, unread,
  mentions }`; `trial`; `kpiHistory` (seven prior weeks of open, due, late); `activityHistory` (seeded days up to
  Sunday 12 July).

### `Lab.derive`

Every call that takes a project accepts the object or its id. Lists across the workspace (no project given) hold
active projects only; done this week also counts the wrapped open day's last tasks, as the activity map does.

```js
var D = Lab.derive;
D.countdown("mara-finn").label;            // "79 days away"
D.boardProgress("mara-finn").label;        // "5 of 13 done · 8 to go"
D.rail("mara-finn").map(function (r) { return r.state; });
// ["done", "done", "next", "upcoming", "upcoming", "upcoming", "forYou", "upcoming", "final"]
D.standing("ashgrove-day");                // { id: "off-track", label: "Off track", tone: "warn", late: 3, ... }
D.kpis().late;                             // { value: 3, trend: [0,1,1,0,2,1,2,3], changeLabel: "1 more than last week", good: false, ... }
D.share("mara-finn").nextEmailLabel;       // "Next email: RSVP deadline reminder, Sat 29 Aug."
D.onChange(redraw); D.setTaskStatus("demo-t-07", "done");   // the bar reads 6 of 13, Home's done this week 9
```

Projects and milestones

| Call | Returns |
|---|---|
| `project(id)` / `projects()` / `activeProjects()` / `wrappedProjects()` / `pinned()` | Projects (`projects()` is active first, the wrapped one last; `pinned()` is Mara & Finn, Maureen’s 60th, Ashgrove). |
| `milestones(p)` | Drawn milestones: cancelled dropped, date order. |
| `rail(p)` | `[{ milestone, state, status, days, when }]`: everything a rail needs. |
| `milestoneState(m, p?)` | `done`, `passed`, `next`, `upcoming`, `forYou`, `final`, `finalNext`, `finalDone` (or `cancelled`, never drawn). Rules below. Without `p`, the project holding `m` in the world. |
| `milestoneStatus(m, p, owner = true)` | Master 4's words: Today, Next, Done, Deadline passed, For guests (coordinator) or For you (`owner: false`, the guest page), Upcoming. |
| `nextMilestone(p)` / `finalMilestone(p)` / `milestone(p, id)` / `cancelledMilestones(p)` | |
| `milestoneProgress(p)` | `{ done, total, label: '2 of 9 milestones done' }` |
| `countdown(p)` | `{ days: 79, label: '79 days away', numeral: '79', unit: 'days until', noun: 'the wedding day', sentence, date, dateLabel: 'Saturday 3 October 2026', weekday, time, timeLabel: '2pm', place, past, lastDays, milestone }` |
| `standing(p)` | `{ id: 'on-track' \| 'at-risk' \| 'off-track' \| 'wrapped', label, tone: 'neutral' \| 'warn' \| 'done', late, passed, reason }` |
| `progress(p)` | `{ done, total, left, pct, byStatus: { todo, doing, check, waiting, done } }` |
| `share(p)` | `{ live, url, following, followersText: '14 guests get email updates', nextEmail: '2026-08-29', nextEmailWhat: 'RSVP deadline reminder', nextEmailLabel }` |
| `nextEmail(p)` | `{ date, what }` by Master 4's email rule, or `null` (not live, or no one follows). |

Master 4's marks (from `reference/master4/M4-Core.dc.html`): **next** is the first milestone not done whose date is
today or later (Mara & Finn: Menu tasting, 1 Aug). A "for you" date whose day has passed reads **passed** ("Deadline
passed", grey, no tick), and so does a coordinator's milestone whose day passed without a tick. **done** is ticked.
**forYou** is a guest action still ahead; when it is also the next one it reads **next** (Master 4 draws the next
dot, not the flag). The final milestone is **final**, **finalNext** when it is the next one, and **finalDone** once
done or past. Exactly one next per active project.

Master 4's email rule: a reminder 7 days before each "for you" date still ahead, and 30, 7 and 1 days before the
final milestone; the next email is the soonest of those from today on, and only a live page someone follows sends.

Standing, derived, never typed: **off track** is three or more late tasks, or late tasks and a passed milestone
together, or two or more passed milestones; **at risk** is any late task or any passed milestone; otherwise **on
track**. A guest's passed "for you" deadline does not count against the team. No green for any standing: `warn` is
amber (late or at risk), `neutral` is ink, `done` is grey (wrapped).

Tasks and the board

| Call | Returns |
|---|---|
| `tasks({ projectId, status, assignee, open })` / `task(id)` | Filtered tasks (every project unless filtered). |
| `lateTasks(projectId?)` | Open tasks due before today, most overdue first. |
| `dueThisWeek(projectId?)` | Open tasks due today to Sunday (late ones are counted as late, not here). |
| `doneThisWeek(projectId?)` | Tasks done Monday to today. Home's "Done this week" is this list's length. |
| `waitingTasks(projectId?)` / `isLate(t)` | |
| `dueLabel(t)` | `Due today`, `Due tomorrow`, `2 days late`, `Due Fri 24 Jul`, `Done 14 Jul` |
| `boardColumns()` / `columnName(status)` | The five columns in order. |
| `boardProgress(projectId)` | `{ done, total, left, pct, byStatus: [{ status, key, name, count }] in column order, label: '5 of 13 done · 8 to go' }` |

Across projects, Home and the shell

| Call | Returns |
|---|---|
| `nextBigDay()` | `{ project, milestone, countdown }`: the soonest final milestone among active projects (Mara & Finn). |
| `timelineOrder()` | Active projects by their next big day. |
| `comingUp(n)` | The next n milestones across active projects: `{ project, milestone, state, status, days, when, dateLabel }`. |
| `needsALook()` | `[{ kind: 'project' \| 'late' \| 'waiting', id, projectId, taskId?, title, standing?, reason, tone }]`: off-track then at-risk projects, late tasks, waiting tasks. Each reason is one line. |
| `kpis()` | `{ open, due, late, done }`, each `{ key, label, value, trend: [8 weeks, oldest first], change, direction, good, changeLabel }`. Done compares Monday-to-today with the same days last week ("4 fewer than this time last week"). `good` says whether the change is welcome (fewer late is good); `null` when unchanged. |
| `activity()` | `[{ date, count }]`, 368 days ending today. This week's days are exactly the tasks done each day. |
| `activityWeeks()` | `[{ start, days: [7 × { date, count } or null after today] }]`, Monday-first columns for the map. |
| `activitySummary()` | `{ total, activeDays, max, from, to, label, level(count) → 0..4 }` |
| `sidebarCounts()` | `{ chat, online }` (Inbox and My tasks are retired, founder 3 Dec 2026) |
| `homeSentence()` / `greeting()` | `5 due this week, 3 late. Mara & Finn’s wedding is 79 days away.` / `Good morning, Orla` |
| `trial()` | `{ plan, days, daysLeft, ends, label: 'Free trial · 6 of 14 days left', action: 'Upgrade' }` |
| `me()` / `person(id)` / `colleagues()` / `online()` / `workspace()` / `workspaces()` | People and workspaces. |

Calendar helpers for derive's own sentences (views format dates with `Lab.kit`): `today()` (the string
`'2026-07-16'`), `nowTime()` (`'09:10'`), `daysBetween(a, b)`, `daysFromToday(d)`, `addDays(d, n)`, `weekStart(d)`,
`weekdayIndex(d)` (Monday 0), `isDay(s)`, `plural(n, one, many?)`, and `format` (`format.long`, `longDay`, `short`,
`dm`, `dmy`, `weekday`, `month`, `time` for Master 4's `2pm`, `relative`).

Changes, so a driven page really moves things: `setTaskStatus(taskId, status)` (landing in Done records today, so the
board bar, Home's done-this-week and the activity map all grow together; a card already done keeps its day; leaving
Done forgets it), `setMilestone(projectId, milestoneId, patch)` (`done: true` records today, `done: false` forgets
it), `addMilestone(projectId, milestone)` (a unique id), and `onChange(fn)` (returns an unsubscribe) to redraw.
Changes live in the page only; a reload restores the world.

### Invariants `check-world.mjs` holds

Today is Thursday 16 July 2026 09:10; Mara & Finn is 79 days away on Saturday 3 October (2pm, next is the menu
tasting on 1 August) with the fixture's ten milestones (names, dates, the cancelled one) and 13 tasks, 5 done ("5 of
13 done · 8 to go"); seven projects, six active, three pinned, one wrapped; The Orchard plus two invented workspaces;
every task, milestone and chat refers to a real project, person, task or milestone (assignees are on the
project's team); every date is a real calendar day and each big day falls on the expected weekday; exactly one next
per active project and none on the wrapped one; exactly one coordinator deadline passed, on the at-risk project;
standings follow the rule and no standing tone is green; every KPI, sidebar count, Needs a look count and board count
equals a recount of the raw data, and the figures in "Today's numbers" above are pinned; Home's done this week equals
the boards' and the activity map's; the next email (stored and derived) follows Master 4's full reminder rule; the
trial is 6 of 14; the activity year is deterministic, consecutive, never below the tasks done that day, and has a
weekly rhythm; no word from Studio BRAND.md's banned list, exclamation mark, em dash or "Coming soon" in any string;
moving a card to Done grows the bar and Home's figure together, and the other changes behave as written; the kit's
URL, theme, state, routing and date helpers answer as documented, with the same dates in four time zones; and this
README names every kit and derive export.

---

## Master 4

Files: `rail.js` + `rail.css` (`Lab.rail`), `m4-guest.js` + `m4-guest.css` (`Lab.m4`), and `specimen.html`. The source
is `reference/master4/M4-Core.dc.html` (with `m4.css`). Master 4 is a protected object: these files port it and do not
redesign it. Every mark, size, position, label rule, folding rule and line of guest copy comes from M4-Core. Where
`reference/master4-guest-dark.png` disagrees with M4-Core, M4-Core wins (see "Deliberate differences" below).

Load after the foundation:

```html
<link rel="stylesheet" href="shared/rail.css">
<link rel="stylesheet" href="shared/m4-guest.css">   <!-- only if you show the guest page -->
<script src="shared/rail.js"></script>
<script src="shared/m4-guest.js"></script>           <!-- needs rail.js first -->
```

### `Lab.rail.render(el, project, options)`

Returns `{ el, model, update(project, options), replay(), destroy() }`. `project` is a world project, or anything
with `milestones: [{ id, name, date, final?, forGuests?, guestName?, note?, key? }]`. Cancelled and undated
milestones are left out. States come from `Lab.derive.milestoneState`, and the done count from
`Lab.derive.milestoneProgress`. Drawn against another day (`today` that is not derive's), the rail uses its copy of
Master 4's rule for every mark instead, so marks and dates never disagree. A milestone whose day passed without a tick
(`passed`) is drawn grey with no tick, said "Deadline passed", and stays in view when the vertical list folds the done
ones. With `audience: 'guest'` the marks read Master 4's guest meaning: a date gone by is done (only a "for you" date
reads "Deadline passed"), and the final is done only once its own day has gone by.

| Option | Values (default first) | What it does |
| --- | --- | --- |
| `size` | `full`, `compact`, `mini` | full is M4's stage rail (28px box, flags at 6, labels at 64, month line at 132). compact has one-line labels and no month line. mini is marks only, for cards and the sidebar. |
| `labels` | `all`, `key`, `none` | all labels every mark while each fits at `min(156, spacing - 10)`. When that fails, or more than 10 marks, or the measured text of neighbours would touch, M4's priority takes over: final, Next, for-you, key, first, then any that fit. key labels only Next, for-you and the final. Unlabelled marks name themselves in a tip on hover, focus or tap. |
| `orientation` | `horizontal`, `vertical` | vertical is M4's phone list: 52px date, 28px mark, text. Two or more done fold behind Show. More than 10 shows the next 5, every for-you date and the final, with "Show N more" between. |
| `showToday` | `false` | A today tick on the done stretch (label only where it is free), or a Today row in the vertical list. |
| `interactive`, `onSelect(milestone)` | `false` | Every mark is a button named with its name, full date and state. One tab stop; arrows, Home and End move along the marks. `selected: milestoneId` rings one. |
| `insert`, `onInsert(after, before)` | `false` | A "+" between marks, shown on hover or focus. `insertShown: milestoneId` holds the one after that milestone open. |
| `animate` | `none`, `draw` | The line draws left to right, the marks land in sequence (ease-out, entrance ends by about 700ms), Next pulses twice. A relayout carries the animation on rather than restarting it. Nothing moves under reduced motion. |
| `viewer` | `owner`, `guest` | The for-you word: "For guests" for the coordinator, "For you" for a guest. `audience: 'guest'` also drops milestones with `forGuests: false` and uses `guestName`. |
| `today` | derive's today | An ISO date to draw against (any other day than derive's uses Master 4's own rule). |
| `inset`, `months`, `flags`, `tips`, `pulse`, `fold`, `notes`, `label` | | Fine control used by the guest page; defaults follow `size`. |

Labels never collide at any width: label boxes are placed from measured text (Geist, canvas), flags try the named
form, then the bare word, centred then edge-hugging, and are dropped (never overlapped) when there is no room. Tips
stay inside the rail.

Colours come from token roles through private variables, so a direction can re-point them on its own ground:
`--rl-ground` (`--sheet`; set it to whatever the rail sits on), `--rl-track` (`--line-2`), `--rl-done` and `--rl-todo`
(`--ink-3`), `--rl-ink`, `--rl-ink-2`, `--rl-ink-3`, `--rl-accent` and `--rl-accent-soft`, `--rl-tag-wash`
(`--accent-soft`), `--rl-tag-text` (`--accent-text`), `--rl-month-line` (`--line`), `--rl-tip-bg` and `--rl-tip-fg`
(`--btn`, `--on-btn`), `--rl-focus` (`--focus`). Inside `.m4` they map to Master 4's own palette.

Helpers on `Lab.rail`: `model(project, opts)`, `markHTML(state)`, `stateWord`, `srSentence`, `measure`, `fmt`,
`STATES`.

### `Lab.m4.renderGuest(el, project, options)`

The page a guest sees. Returns `{ el, facts, update(project, options), destroy() }`.

- `theme`: `dark` or `light`, Master 4's own palette scoped under `.m4` / `.m4.dark`.
- `layout`: `auto` (default), `stage` or `stack`. stage is the faithful 1440 x 810 board, scaled to fit, columns 64-924
  and 996-1376. auto stacks below 1024px wide, or when the board would scale under 0.85.
- `viewer`: `guest` (the only viewer ported).
- `follow`: `idle`, `pending` or `following`, with `followEmail` (shown masked). `lastVisit` (ISO) turns on "new since
  your last visit". `today` overrides derive's today. `onExit` adds "Back to your view". `animate: 'draw'` passes to
  the rail.
- Give `el` a height to fill it; with no height the stage takes the window height and the phone column grows with
  its content.

It reads `project.name`, `kind`, `date`, `place`, `dayNoun`, `eventTitle`, `milestones` and the `guest` block
(`eyebrow`, `couple`, `timeNote`, `placeName`, `addressLine`, `plan`, `dayNote`, `travelNote`, `giftLead`,
`giftName`, `updated`, `afterNote`), plus `Lab.derive.share(p)` (`live`, `url`, `nextEmail`, `nextEmailWhat`),
`derive.milestoneProgress`, `derive.countdown` (the numeral), `derive.workspace` and `derive.today`. Kinds other than
weddings use the presets in `Lab.m4.KINDS`. Repainting the page (opening a menu, following) redraws the rail on its own
clock, so Next pulses twice once per load, never again on a repaint.

### Specimen

`shared/specimen.html?view=rail|guest&theme=dark|light`. The rail view shows every mark, every size and label mode,
one rail at four widths plus a dense one, the interactive and draw rails, and the vertical list. The guest view is the
page alone, full window; it also answers `follow=`, `layout=`, `lastVisit=`, `animate=draw` and `preview=1`.

### Deliberate differences

From the reference picture (it predates M4-Core; M4-Core wins): done marks are 14px `--ink-3` with a tick, not
white; Next is a 28px ring with a 14px dot and a 2.4s pulse, not a halo; the final is an ink ring with a flag; flags
are uppercase and month names sentence case (13px, Master 4's box of 7.6px a character plus 6); the Next title is
ink, and the Coming up row carries a Next tag instead of accent text; the panel reads "The wedding day · Saturday", "3
October 2026", "Ceremony at 2pm" and the place link; the follow copy, the Next email line (under the chip, not on the
footer) and "Updated 15 July" (in Coming up, where the picture's "6 to go before the wedding day" is not M4-Core's and
is not drawn) follow M4-Core; milestone titles come from `Lab.world`.

From M4-Core, for the lab: links that would leave the page are inert and the calendar hand-offs are simulated (no
remote requests); nothing is stored in localStorage; zoom detection is skipped; an unshared project shows a private
preview with no follow form (Master 3's truth rule); only the guest viewer is ported; mini rails do not pulse; in
the app's roles `--rl-todo` is `--ink-3` (M4's `--edge`, too faint on the app's grounds). With no update date and no
last visit, Coming up carries no meta line, as in M4-Core. The wordmark is text (inert) with "timeline. Made with
Signal" for screen readers. Outside a popover, pressing a control closes the popover without repainting under the
pointer, so the control's click still lands. In the app (not the guest page), labels and flags are placed from measured
text and never collide at any width, where M4-Core places them on its fixed 1440 board; on the guest stage the two give
the same result for every world project at 1440. Owner-side states Master 4 does not have (`passed` without a tick)
follow `Lab.derive`.
