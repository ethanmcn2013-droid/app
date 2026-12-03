# d4 contract: how a view plugs into the shell

Stage 1 owns `d4.html`, `d4/system.css`, `d4/shell.js` and Home. Tasks, Projects and Timeline replace their stub files
(`d4/tasks.js|css`, `d4/projects.js|css`, `d4/timeline.js|css`) and touch nothing else. Load order is fixed in
`d4.html`; your script runs before boot, so register at top level.

## Registering a view

`Lab.views.<name>` is an object (the shell routes; `Lab.kit.mount` is not used):

```js
Lab.views.tasks = {
  title:  "Tasks" | function (ctx) { return "..."; },        // top bar, phone bar and document.title ("Tasks · Signal Studio")
  crumbs: [{ label, go?, extra? }] | function (ctx) {...},    // optional; default [workspace → Home, title]. Last crumb is the page.
  action: { label, icon, go?, extra?, onClick? } | fn | null, // the view's ONE main action: the ink-filled button (top bar; icon button on the phone)
  chrome: "full" | "bare" | function (ctx) {...},             // "bare" hides sidebar, top bar and phone bar (the guest state)
  render: function (el, ctx) { ...; return cleanup; },        // draw into el (emptied first); return a function to undo listeners
  update: function (el, ctx) { return true; }                 // optional: same view, new state (projects → peek, plan → edit).
};                                                            // Return false to fall back to a full render.
```

State → view: `home collapsed switcher account drawer` → `home`; `tasks` → `tasks`; `projects peek` → `projects`;
`timeline calendar plan edit guest` → `timeline`. Any other id with a `Lab.views` entry routes to itself (the shell
ships designed pages for `files analytics chat hub settings profile help workspace newworkspace
upgrade automations signout`).

`ctx` holds: `state`, `prev`, `view`, `first` (first draw of this view this session: play entrances only then),
`theme`, `world`, `derive`, `kit`, `rail` (`Lab.rail`), `m4` (`Lab.m4`), `d4` (`Lab.d4`), `isPhone` (under 768px),
`reduced` (reduced motion), `project` (the `?project=` id, default `mara-finn`), `sheet` (the `<main>` sheet),
`scroller` (`#view`, the element that scrolls), `navigate(stateId, extraParams?)`, `setTop({ title, crumbs, action })`,
`openSheet(opts)`, `openMenu(opts)`, `announce(text)`, `icon(name, cls?)`, `esc(text)`.

Navigation: `<a href="?state=plan" data-go="plan" data-project="mara-finn">` (the shell writes `project` before the
kit navigates), or `ctx.navigate("plan", { project: id })`. Every state change pushes history, so Back works.

`Lab.d4`: `icon(name)` (names in `shell.js` `P`: home projects tasks timeline files pencil analytics chat
hub search panel updown plus settings profile theme keyboard help signout check menu close arrow chevron calendar flag
eye up bolt warn clock workspace), `numeralHTML(value, cls)` and `roll(numeralEl, fromValue)`, `openSheet({ title,
label, render(body, close), opener, onClose })` (the phone bottom sheet; Escape and the scrim close it; returns
`close`), `openMenu({ anchor, label, html, place: below|above|right, floor, width, onClose })` (items carry
`role="menuitem"`; arrows, Home, End, Escape and focus return are handled), `navigate`, `isPhone()`.

## Grounds

- The page is the sheet (`--sheet`). Cards are `--surface` with a 1px `--line` ring.
- **The stage** is the ink ground that holds a countdown: `class="stage stage--card" data-ground="floor"` (or
  `stage--band` for a full-width inset slab, radius 12, 10px inside the sheet). `data-ground="floor"` is required: it keeps
  every role AA in light. A rail on a stage needs nothing extra (`.stage` sets `--rl-ground`).
- Washes: `--wash` (5%), `--wash-2` (9%), `--wash-3` (14%) are `--ink` at an alpha and follow the ground. Hover = `--wash`.

## Type (Geist 400/600, every style sets its own line-height)

| Class | Size/leading | Use |
|---|---|---|
| `t-num-xxl` | 288/232 (phone 160/132) | the one hero numeral (Home) |
| `t-num-xl` | 192/160 (phone 128/108) | a view's hero numeral |
| `t-num-l` | 128/108 (phone 96/84) | a countdown card on the Projects wall |
| `t-num-m` | 96/84 | a small stage (Timeline stack, peek) |
| `t-num-s` | 64/60 | a figure on a card (KPIs) |
| `t-num-xs` | 38/40 | a figure in a row |
| `t-headline` | 64/64 (phone 38/40) | names on a stage, a view's statement |
| `t-title` | 38/44 (phone 28/34) | a working view's h1 |
| `t-heading` 28/34 · `t-section` 20/28 | | section heads |
| `t-lead` 17/26 · `t-body` 15/22 · `t-strong` 15/22 600 | | sentences |
| `t-label` 13/18 600 ink-2 · `t-small` 13/18 ink-3 · `t-micro` 12/16 ink-3 | | labels (sentence case), meta |
| `t-mono` | add to a figure, date, count or key hint only | |

Numerals are Geist sans 600, tabular, tracked tight; a countdown numeral hangs `-0.045em` so the glyph meets the margin.
Working views (Tasks, edit) use `t-title` and rows, never a numeral above 64: crisp before emotional.

## Components

- Layout: `.page` (view padding: 40/48, phone 20/16) › `.page__head` (title block left, controls right) › `.sec` (48 apart)
  › `.sec__head` (`h2.t-section` + `span.t-mono` fact + `a.link` pushed right).
- Spacing: `--sp-1`..`--sp-8` = 4 8 12 16 24 32 48 64. `--page-x`, `--page-y`, `--stage-x` follow the breakpoint.
- Buttons (pills): `.btn` + `.btn--primary` (ink fill, one per view, the shell draws it), `.btn--quiet` (1px ring),
  `.btn--ghost`; sizes `.btn--sm` 28, default 36, `.btn--lg` 44; `.btn--icon` square. Phone buttons grow to 44.
- `.link` (underlined, 600, min 28 tall), `.iconbtn` (32; `.iconbtn--lg` 44), `.kbd`.
- Tags: `.tag` (ring), `.tag--next` (indigo tint: next only), `.tag--warn` (amber dot: late or at risk), `.tag--done`.
- Dots and swatches: `.dot`, `.dot--warn`, `.dot--danger`, `.dot--ring`; `.swatch.c-N` and `.tile.c-N` for project
  colour N (1 to 6; `.tile` holds a white initial).
- Cards: `.card` (+ `.card--pad`). Lists: `.list` › `a.li|button.li|div.li` (56 min, hairline between) with
  `.li__body` › `.li__title` + `.li__sub`, `.li__end`, `svg.li__chev`.
- Menus: `.menu` › `.menu__label`, `.menu__item` (36; `svg.ic`, `.menu__text` › `.menu__sub`, `.menu__check`),
  `.menu__sep`, `.seg` (two-option switch). The bottom sheet is `.bsheet` (use `openSheet`).
- Colour roles keep Master 4's meanings: indigo = next and focus only; ink fill = the one main button; grey = done;
  amber = late or at risk; red = failed and needs you; green = the presence dot only. Never a project colour on a mark.

## Motion vocabulary

| Token | Use |
|---|---|
| `--ease-out` + `--dur-2` 140 | hover, press (`scale(.98)`, 80), menus in (scale .97 → 1) |
| `--ease-out` + `--dur-3` 220 | view arrival (`.view-in`: fade, rise 8px; the shell adds it), content swaps |
| `--ease-in-out` + `--dur-3` 220 | things that travel and stay: the active plate, the sidebar collapsing |
| `--ease-in-out` + `--dur-4` 400 | the drawer; `--ease-out` 400 the bottom sheet rising |
| `.home.is-arriving .a-rise` | first arrival only: rise 12px over 220, `--i` × 40ms stagger, done by 360ms |
| `Lab.rail` `animate: "draw"` | the rail draws in once per view per session (`ctx.first`); Next pulses twice and holds |
| `Lab.d4.roll` | a numeral changes on a new day: changed digits only, old up and out, new up and in, 400ms. Never counts up |

Every animation sits behind `prefers-reduced-motion` (base.css zeroes durations; check `ctx.reduced` before starting
script motion). Keep entrances under 400ms so the gate measures settled colours.
