# d2 shell contract

For the agents who build Tasks, Projects and Timeline into the d2 shell. Replace `d2/tasks.js`, `d2/projects.js`,
`d2/timeline.js` and their `.css` files; do not edit `d2/shell.js`, `d2/system.css` or Home without telling the owner.
Never write the direction's name anywhere; use `d2`.

## Registering a view

```js
(function () {
  "use strict";
  Lab.views.timeline = function (el, ctx) {
    ctx.bar({ title: "Timeline", crumbs: [], action: { label: "New milestone" } });
    el.innerHTML = '<div class="d2-page">…</div>';
    var off = ctx.derive.onChange(redraw);           // redraw when the world changes
    return function cleanup() { off(); /* destroy rails, timers, listeners */ };
  };
})();
```

The shell (not `Lab.kit.mount`) routes. Which view a state draws:

| State | View | `ctx.state` tells you |
|---|---|---|
| `home`, `collapsed`, `switcher`, `account`, `drawer` | `home` | overlays are the shell's; Home never redraws for them |
| `tasks` | `tasks` | |
| `projects`, `peek` | `projects` | `peek` opens Mara & Finn's peek (a bottom sheet on the phone) |
| `timeline`, `calendar`, `plan`, `edit`, `guest` | `timeline` | which of the five to draw |
| `files`, `analytics`, `chat`, `wedding-hub`, `automations`, `settings`, `profile`, `help`, `upgrade`, `workspace-settings`, `new-workspace`, `sign-out` | the shell's own placeholder pages | |

The view is called again whenever the state, `?project=` or phone/desk changes (the old cleanup runs first, `el` is
emptied). Moving between `projects` and `peek`, or `plan` and `edit`, is a redraw: keep the transition inside your view
by checking `ctx.prev`.

`ctx` holds:

| Key | What |
|---|---|
| `state`, `prev`, `view`, `theme`, `first` | the state id, the previous one, the view name, `dark`/`light`, first draw of the page |
| `world`, `derive`, `kit`, `rail`, `m4` | `Lab.world`, `Lab.derive`, `Lab.kit`, `Lab.rail`, `Lab.m4`. Every fact comes from `derive`. |
| `isPhone` | `true` below 768px. The shell redraws you when it flips. |
| `project` | the project id from `?project=`, default `mara-finn` (always a real project) |
| `navigate(stateId, extra?)` | go there with a history entry: `ctx.navigate("plan", { project: "maureen-60" })`. Closes menus and the drawer, scrolls the sheet to the top, focuses it. Without `project` in `extra` the param is dropped. |
| `sheet` | the sheet element (`main#d2-sheet`): the one scroll container. Sticky things stick inside it. |
| `bar({ title, crumbs, action })` | the top bar and the page title. `crumbs` sit between the workspace and the title: `[{ label, state, project? }]`. `action` is the view's one main button (ink fill): `{ label, icon?: "plus" \| false, go?, project?, onClick?, toast? }`. With neither `go` nor `onClick` it says honestly that the form is outside this round. `null` for no action. Call it once per draw. |
| `immersive(on)` | sets `html.d2-immersive` for a full-window view (use it for `guest`); style it in your own CSS, e.g. hide `.d2-side` and `.d2-bar` and inset the sheet. |
| `toast(text)`, `announce(text)` | a short visual note (also announced) / a polite live-region line |
| `icon(name)`, `esc(text)` | the shell's inline icons (16px grid) and HTML escaping |

Links: any element with `data-state-to="plan"` (and optional `data-project="…"`) navigates on a plain click; give it a
real `href` from `ctx.kit.href(state, { project })` too. `data-go-page="upgrade"` does the same for shell pages.

Icons available through `ctx.icon(name)`: `home task projects tasks timeline files analytics chat search
sidebar updown check settings plus user theme sun moon keyboard help signout arrow menu close rings grid bolt upgrade
flag`. Add your own in your file on the same grid (16 viewBox, stroke 1.5, round caps and joins, `currentColor`).

Rail helpers on `Lab.d2` (shell.js), for the full-size horizontal rail:

- `afterRail(host, fn)` runs `fn(host)` after every draw of the rail in `host` (first draw, `update`, resize,
  fonts ready). Returns a function that stops it; call it in your cleanup.
- `fitLabels(host)` gives every mark its name: each label gets a width from the spacing (56 to 156px), the first
  and last lean inward, and any pair closer than 12px first drops its date, then wraps to three lines.
- `guardGuestLabels(host)` runs `fitLabels` only when two labels on Master 4's page really meet.

## The system (d2/system.css)

Geometry: floor margin `--d2-gap` 12px; sidebar `--d2-side-w` 264px, rail `--d2-rail-w` 64px; bar `--d2-bar-h` 56px;
page side margin `--d2-pad` 64px (20px on the phone); content runs to `--d2-measure` 1120px.

Spacing ladder: `--s-1` 4 · `--s-2` 8 · `--s-3` 12 · `--s-4` 16 · `--s-5` 24 · `--s-6` 32 · `--s-7` 48 · `--s-8` 64 ·
`--s-9` 96.

Type (size / line-height / tracking; weights 400 and 600 only, sentence case, tabular figures):

| Token | Value | Use | Class |
|---|---|---|---|
| `--t-hero` | 272 / 0.8 / -0.065em | the one numeral per page | (Home's `.h-numeral`) |
| `--t-display` | 60 / 64 / -0.04em (phone 40/44) | page headline, one per page | `.d2-display` |
| `--t-title` | 28 / 34 / -0.025em | names, sub-heads | `.d2-title` |
| `--t-lede` | 20 / 30 / -0.01em | the one sentence under a headline | `.d2-lede` |
| `--t-head` | 18 / 26 / -0.01em | section headings | `.d2-section-head h2` |
| `--t-figure` | 44 / 48 / -0.035em | figures in cards | `.d2-figure` |
| `--t-body` | 14 / 20 | rows, body | `.d2-body` |
| `--t-small` | 13 / 18 | meta, labels | `.d2-label` (ink-3) |
| `--t-micro` | 12 / 16 | counts, hints | |

Geist Mono (`.mono`, `.d2-eyebrow`) only for figures, dates, counts and keyboard hints.

Parts to reuse:

- Page: `.d2-page` (the padded measure). Headline block: `.d2-eyebrow` (mono date) then `h1.d2-display` then
  `p.d2-lede`.
- Section: `section.d2-section` > `.d2-section-head` (`h2` + `.d2-section-meta`); a hairline above, 64px between
  sections.
- Card: `.d2-card` (a 1px `--line` hairline at `--r-lg`, no fill: the sheet carries it). Split cells with
  `box-shadow: -1px 0 0 var(--line)`.
- Rows: `ul.d2-rows` > `li` > `.d2-rowbtn` (a whole-row link or button, hairline between rows, a wash on hover,
  `.d2-go` arrow appears on hover).
- Project colour: add `.d2-pN` (N = `project.colour`) to set `--d2-project`; `.d2-swatch` is an 8px square of it.
- Buttons: `.d2-btn` + `.d2-btn--main` (ink fill: the top bar's action only), `--line` (hairline), `--text`; `--lg`
  for 40px. `.d2-icon-btn` 32px. `.d2-link` underlined text link (28px target).
- Menus and popovers: `.d2-menu` (surface, `--shadow-float`, `--r-lg`, pops in) with `.d2-item` rows,
  `.d2-menu-label`, `.d2-menu-sep`; `.d2-seg` is a two-way segmented control. Dialogs: `.d2-scrim` + `.d2-dialog`.
  Use `ctx.kit.trap` and `ctx.kit.onEscape` for focus and Escape.
- Washes: `--d2-wash-1` (hover), `--d2-wash-2` (selected, menus): ink at 4% and 7%.

Colour budget: one indigo moment per view. Indigo (`--accent`, `--accent-text`) means next and focus, as in Master
4; Home spends it on the spine's Next mark and its "Next" word. Everything else is ink, grey and hairlines. Amber
(`--warn`) only for late or at risk. Project colours only as identity (swatches, rings), never as a "next" mark.
Master 4's rail sits on the sheet: `.your-host .rl { --rl-ground: var(--sheet); }` (or `--surface` inside a card).
Full-size rails only where time is the subject (the plan, the peek, the countdowns).

## Motion vocabulary

All `var(--ease-out)`; durations `--dur-1` 80 (hover colour), `--dur-2` 140 (small state changes, tips), `--dur-3`
220 (menus, popovers, the marker, the sidebar width), `--dur-4` 400 (the drawer, the sheet's rise). Keyframe
entrances end by 400ms (the gate reads at 400ms). Everything honours reduced motion.

- The sheet settles: every view draw fades in over 220ms and rises 10px over 400ms (`.d2-view.is-entering`, the
  shell does it; do not add a second page entrance).
- Menus pop: scale 0.97 to 1 from their anchor, 220ms.
- Hover: colour and wash only, 80ms; row arrows slide 4px in, 140ms; buttons press to 0.98.
- Your view's one delight moment carries an explicit animate-or-stay-still verdict in `notes/d2.md`.
