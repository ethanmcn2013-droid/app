# Timeline, Master 4 in the app

Source: `design-refs/timeline-master-4` (M4-Core, M4-System, m4.css). Master 4 roles map onto v3 tokens in `.m4` and `.page`, so light and dark follow the app theme.

## Token departures

- `--m4-bg` uses `--v3-canvas`, not M4's paper white. The page sits inside the app shell and must match its surface.
- `--m4-accent` uses `--v3-accent` (app violet), not M4's blue. One accent across the app.
- `--m4-btn` uses `--v3-solid`. It is M4's near-black solid button in light mode, and it inverts in dark mode like every other app solid.
- `--m4-line`, `--m4-edge` and `--m4-edge-soft` use `--v3-border`, `--v3-control-border` and `--v3-border-strong`. They are the closest app hairlines, so M4's own greys are not added.
- Wordmark "signal." uses app type, not M4's display face. The app loads one family.
- Share opens the existing share sheet instead of M4's popover, because sharing here publishes a real link and that sheet already owns publish, copy and turn off.
- Header sits under the app top bar at 64px, not M4's 72px. Two stacked bars at 72px crowd 900px heights.

## Layout

- Stage at content widths over 960px: hero and panel (1fr / 380px, gap 72), rail, then the band the date calls for, with the owner or guest column beside it.
- Single column at 960px and under (container query), so the shell sidebar never squeezes the stage.
- Phone header: Preview, Edit and Share shorten to one word each and share one row.

## Motion

- Next pulse: 2.4s, two runs, then still. Off under reduced motion.
- Tips and menus appear without movement. Hover colour changes only.

## Shared page

- `/s/[token]` renders `M4Timeline` as the guest, through `SharedTimelineArtifact`: the same component as the owner's Preview, so the two cannot drift.
- Only the shared page adds: the "timeline." mark, a guest Share (share sheet, else copy), the real Follow along signup (`TimelineFollow`, `variant="m4"`), the server calendar file, and the view counter. The owner's Preview keeps a stand-in form.
- The editor's "What guests see" phone frame renders the same component at phone width.

## Milestone details

- Time, place and a note for guests are optional per milestone, stored in the plan's existing presentation settings (`timeline_project_presentation.settings_json`, keyed by milestone id). No new column.
- The day panel takes the final milestone's time and place, else the plan-wide place from the older settings. Other milestones show "2pm · Place" on their row, before the note.
- Notes are guest-visible, as Master 4 shows them to guests ("For you"). Publishing copies details only for the selected, shown milestones.
