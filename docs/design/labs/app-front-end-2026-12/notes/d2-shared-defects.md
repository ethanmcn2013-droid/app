# d2 · defects found in the shared foundation

Found while building d2. `shared/` is not d2's to edit; these are for the shared foundation's owner.

## 1 · `shared/rail.js`: label fit is measured at the wrong weight and wrap

- **What**: `widthOf()` decides whether every milestone label fits by measuring titles at weight 600 and assuming they
  wrap to two lines. A done milestone's title is drawn at weight 400 on one line, so it can be wider than the check
  believed.
- **Where it shows**: Maureen's 60th at the peek's width (about 1000px). "Date and room booked" (left-pinned) was
  drawn into "Menu chosen".
- **d2's workaround**: `guardLabels` in `d2/projects.js` measures the drawn titles after render and redraws with
  `labels: 'key'` if any two touch. It costs one extra render only when a collision happens.
- **Fix**: in `widthOf`, measure with the weight the label will use (strong only for Next, for-you and the final mark)
  and do not assume a wrap the browser will not make. Once fixed, `guardLabels` can go.
