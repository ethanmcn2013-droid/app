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

## The first date

- Before the day is said, the owner's question leads the page: the name steps back to 28px and the question takes up to 64px, one line where the column allows. Phones keep the name at 40px and the question at 30px. In the single column the question stands alone; the owner's column and footer come back with the count.
- The question is drawn once, above the stage and the phone column, so there is one field and one label at every width.
- On a laptop, name, question and field fill the height of the name and count, so the line does not move when the count arrives. Suggested dates sit beside the owner's column for the same reason.
- The owner's eyebrow says "Your timeline" until the timeline is shared. Guests keep "A shared timeline".

## Date details

- Time, place and a note for guests are optional per milestone, stored in the plan's existing presentation settings (`timeline_project_presentation.settings_json`, keyed by milestone id). No new column.
- The day panel takes the final milestone's time and place, else the plan-wide place from the older settings. Other milestones show "2pm · Place" on their row, before the note.
- Notes are guest-visible, as Master 4 shows them to guests ("For you"). Publishing copies details only for the selected, shown milestones.

## Presets: Launch and School

- Picked by `m4VariantOf`: the plan's market setting first (`launch`, `school`, `wedding`, `event`), then the audience kind (`couple` is a wedding, `class` is a school year, `module` is plain). Weddings are unchanged.
- Launch (M4-Launch): "A shared opening timeline", counts to opening day, "Opening day · Saturday", "Doors open at 10am", people follow along, owner column "Updates" with "news as you get ready".
- Launch open (M4-Launch-Open): after opening day the hero reads "Open now at [place]", the panel is "Opened · [weekday]" with the place and a solid Get directions, and no calendar.
- School (M4-School, M4-Phone-School): counts to the next date ("After that" band), "The school year", "Aug 2026 – Jun 2027", dates pass on their own ("3 of 13 dates passed", status "Passed"), parents follow, "Parent updates", no place under the phone hero. Add to calendar adds every date to come; on the shared page it subscribes to the page's own feed so changes reach guests. After the last date, guests see "Next year" when the owner set one; an owner "during" window (exams) holds its heading and hides it.
- Not built from the design: Launch open's "Stay in touch" opt-in to hear from the shop directly. It needs a consent model and sender the backend does not have, so the page keeps the timeline's closing note instead. Opening hours have no field yet.

## For you

- Each milestone has a For you switch in the editor, beside time, place and note. Stored as `forYou: true` in the same presentation `settings_json` item; off removes the key. No migration.

## Other surfaces on Master 4

- Current preview: `M4Timeline` as the guest with `privatePreview` (no calendar, no follow, no share).
- Audience studio: the owner view in the canvas (Edit opens the settings form below), plus the phone preview.
- `TimelinePhonePreview`: the guest view in a 390px frame.
- `/s/[token]` loading: `M4Skeleton`, blocks on the M4 grid. OG image: M4 type and layout; data-free unless the owner opted in.
- Follow confirm and unsubscribe: `M4ActionPage` frame with the follow action in M4's look.
