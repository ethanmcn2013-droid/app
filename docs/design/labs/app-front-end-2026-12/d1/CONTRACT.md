# d1 contract: how a view plugs into the shell

The shell (`d1/shell.js`, `d1/system.css`) owns the floor, the sheet, the sidebar, the top bar, the phone bar and
drawer, the switcher, the profile menu, Search and the router. A view owns only what is inside the sheet. Read
`shared/README.md` first; everything there still applies (roles only, `Lab.derive` for every fact).

## Files

You replace the stub you own and its stylesheet, nothing else: `d1/tasks.js` + `d1/tasks.css`, `d1/projects.js` +
`d1/projects.css`, `d1/timeline.js` + `d1/timeline.css`. `d1.html` already loads all of them, in that order, after
`d1/shell.js` and `d1/home.js`. Prefix your classes: `tk-` (tasks), `pj-` (projects), `tl-` (timeline).

## Registering a view

```js
Lab.views.tasks = {
  title: "Tasks",                       // or function (ctx) -> string. Sets "<title> · Signal Studio".
  nav: "tasks",                         // sidebar row to mark active (or function (ctx)). Pinned rows are "pin-<projectId>".
  crumbs: function (ctx) {              // optional; default [workspace, title]. The last crumb is the current page.
    return [{ label: "The Orchard", to: "home" }, { label: "Mara & Finn", to: "plan", params: { project: "mara-finn" } }, { label: "Tasks" }];
  },
  action: { label: "New task", short: "New task", icon: "plus", key: "N", run: function (ctx) {} },
                                        // the view's ONE main action: the ink-filled button, top right (and in the
                                        // phone bar, using `short`). `run(ctx)` or `to` + `params` to navigate.
                                        // `key` binds a single-key shortcut while no menu is open. Omit for none.
  chrome: "none",                       // optional: no sidebar, no top bar (the guest page).
  render: function (el, ctx) {          // draw into el (the scrolling sheet body). Return a cleanup function.
    return function () {};
  },
  update: function (el, ctx) {}         // optional: called instead of render when only an overlay state changed.
};
```

State to view: `peek` draws `projects`, `calendar` draws `timeline`, `edit` draws `plan`, and `collapsed`,
`switcher`, `account`, `drawer` draw `home` with a shell overlay. Read `ctx.state` to tell `peek` from `projects`
(and so on). The shell redraws the view when the state or the URL parameters change; it does not redraw for an
overlay over the same view.

## ctx

| Key | What |
|---|---|
| `state`, `prev`, `view`, `theme`, `first` | The state id, the previous one, the view id, `dark`/`light`, first draw. |
| `world`, `derive`, `kit`, `rail`, `m4`, `d1` | `Lab.world`, `Lab.derive`, `Lab.kit`, `Lab.rail`, `Lab.m4`, `Lab.d1`. |
| `isPhone` | `true` below 768px. The shell redraws the view when the breakpoint flips. |
| `params`, `param(name, fallback)` | URL parameters. Used today: `project` (default `mara-finn`), `task`, `compose=1` (open a new-task or new-project form), `filter=late`, `range`, `ws`. |
| `navigate(stateId, params)` | Go somewhere as a person does (history entry). Unlisted known params are dropped. |
| `sheet` | The sheet body element (scrolls; `overflow-y: auto`). Equals `el`. |
| `main` | The sheet itself (top bar plus body). Position a peek or bottom sheet against it. |
| `top.setTitle(t)`, `top.setCrumbs([...])`, `top.setAction(action)` | Change the top bar after render (`setAction` keeps the crumbs). |
| `top.demote(on)` | Draw the view's ink-filled action as an outline while another act is the main one (the plan's editor and its Save). |

Links: `<a href="?state=plan&project=x" data-to>` navigates in place with its parameters (build hrefs with
`Lab.kit.href(id, params)`). `data-go` from the kit also works but drops parameters.

## Lab.d1 (reuse these, do not rebuild them)

| Call | What |
|---|---|
| `icon(name, cls)` | Inline 16px SVG on one grid, 1.5 stroke. Names in `Lab.d1.ICONS`: home task projects tasks timeline files analytics chat search sidebar updown plus settings user theme keyboard help signout check arrow chev menu close grid hub warn wait bolt calendar flag up dot folderplus link. |
| `fig(value, cls)` / `tickTo(node, value)` | A figure; `tickTo` rolls the changed digits to the new value (up when it grows). Use on `D.onChange`, never on load. |
| `spark(values, { height, warn, zero })` | Eight-week sparkline HTML, last point a dot. |
| `segbar(parts, { cls, label })` / `setSegbar(bar, parts)` | Parts of a whole, `parts = [{ key, value, label }]`; segments grow on `setSegbar`. Keys with colours: `done` (grey), `doing`/`due` (ink), `check` (ink-2), `waiting` (ink at 40%), `todo` (line-2), `late` (warn). Label the parts in words beside the bar; never a legend. |
| `ring(pct, size, stroke, label)` / `setRing(svg, pct)` | Progress ring; arc in `--pc` (project colour via `data-pc="1..6"` on an ancestor) or ink. |
| `stack.render(el, projects, opts)` | **The rail stack.** Every project's Master 4 marks on one time axis, one today line, the run-up from today to Next in indigo. `opts`: `range` (`quarter`/`half`/`year`/`all` or `{ from, to }`), `size` (`mini` rows 52px, `full` rows 104px with 28px Next/final marks), `labels` (`next`, `all`, `none`), `name`/`end` (left and right columns, default on), `selected` (project id), `href(p)`, `onSelect(p, row, e)` (click, prevents navigation), `onHover(p, row, e)` (hover and focus: the peek's trigger), `allProjects` (the projects whose dates set `all`), `caption`. Returns `{ axis, setRange(id), update(), setProjects(list), select(id), destroy() }`. `setProjects` redraws with a new list (a project added or reordered at run time). |
| `stack.axis(range, projects)` | `{ from, to, x(iso) -> %, ticks, today }`: put anything else on the same axis. |
| `stack.rangeControl(current, onPick)` | The segmented range control; `onPick(id)` then `stack.setRange(id)` glides the today line. |
| `facts.projectsOffCourse()`, `facts.liveShares()`, `facts.followingTotal()`, `facts.othersOnline(ids?)` | Thin reads of `Lab.derive` lists that derive does not name yet, kept in one place so Home, Projects and Timeline agree. |
| `standingWhy(standing)` | The reason in a few words: "3 late tasks", "A date passed", or `""` when on track. |
| `navigate`, `openSearch`, `redraw`, `isPhone`, `esc`, `page(spec)`, `empty(icon, title, text, btn)` | As named. `navigate` drops `project task ws compose range view milestone add filter` unless given. |

The peek: render `stack.render(peekEl, [project], { size: "full", labels: "all", range: <the page's range>, name: false, end: false })`
inside your peek so its full rail sits on the same axis as the row it grew from.

## Classes and variables

- Type: `d1-display` (mono 64/64), `d1-fig-l` (mono 40/44), `d1-fig-m` (mono 22/28), `d1-fig-s` (mono 13/18),
  `d1-fig-xs` (mono 12/16), `d1-h1` (30/36 600), `d1-h2` (15/20 600), `d1-h3` (14/20 600), `d1-lede` (15/22 ink-2),
  `d1-body` (14/20), `d1-small` (13/18), `d1-micro` (12/16), `d1-label` (12/16 600 ink-3, sentence case),
  `d1-muted` (ink-3), `d1-soft` (ink-2), `d1-warn` (warn-text). Mono only for figures, dates, counts, keys.
- Spacing: `--sp-1` 4 … `--sp-10` 40 (4px grid). Page padding 26/32 desk, 18/12 phone. Panel gap 20 desk, 14 phone.
- Washes (ink at an alpha): `--wash-1` 4%, `--wash-2` 7%, `--wash-3` 11%: hovers, wells, selected rows.
- Page: `d1-page`, `d1-page-head` (+ `d1-grow`, `d1-lede`).
- Panels: `d1-panel` (radius 12, 1px line ring, sheet ground), `d1-panel-head` (52px, `d1-h2` + `d1-sub`),
  `d1-panel-body`. Panels join cells with 1px `--line` rules inside one panel, not separate cards.
- Rows: `d1-row` (44px, hairline between), `d1-row--link` (hover wash). Every interactive thing is at least 28px; an
  inline text link gets a `::after` with negative insets (see `.hm-need-link`).
- Buttons: `d1-btn` (32px, line ring), `d1-btn--main` (the ink fill: one per view, and the shell draws it for you
  from `action`), `d1-btn--ghost`, `d1-btn--sm` (28px), `d1-btn--icon`, `d1-iconbtn`, `d1-kbd`, `d1-link`.
- Choices: `d1-seg` with `aria-pressed` or `aria-checked` buttons. Chips: `d1-chip`, `d1-chip--warn`, `d1-chip--done`,
  `d1-chip--plain`. Identity: `d1-swatch`, `d1-tile` with `data-pc="1..6"`; `d1-avatar` + `d1-presence`.
- Menus: `d1-menu`, `d1-menu-label`, `d1-menu-sep`, `d1-mi` (role `menuitem`); open with `Lab.kit.trap`.
- Sheets and dialogs: `d1-scrim` + a panel on `--surface` with `--shadow-float`, radius 16 (`--r-xl`).
- Rails on a different ground: set `--rl-ground` on the `.rl` to that ground.

## Motion vocabulary

One easing, `var(--ease-out)`; durations only `--dur-1` 80 (hover), `--dur-2` 140 (state and fade), `--dur-3` 220
(menus, the marker, collapsing), `--dur-4` 400 (figures ticking, segments growing, the today line and axis gliding).
Values tick to their new number when something changes, never count up from zero on load; segments grow; the today
line glides when the range changes; the active marker glides between rows. Menus rise 4px and fade in 220ms.
Nothing else enters on load. `prefers-reduced-motion` zeroes every duration (base.css) and `tickTo` swaps instantly.
