# Venue console demo

A working page: activity map, couples, giving a plan, room layouts, the seal, the team and sign-in. Everyone in it is invented, and nothing leaves the browser.

- `node experience/venue-console/build.mjs` writes `dist/index.html`. Open it with a double-click.
- `node experience/venue-console/check.mjs` drives every flow against that build.
- `?as=home`, `?as=room-rounds`, `?as=seal` and so on open a page signed in. Add `&light` for the light theme or `&who=pauline` for a viewer.
- `node experience/venue-console/scan.mjs` measures it: contrast, hit areas, cut-off text, type sizes, speed.

`SCORECARD.md` holds the bar and the marks from each round. `EVALUATION.md` says what came before, what is pretend, and what has to be true before this is real.
