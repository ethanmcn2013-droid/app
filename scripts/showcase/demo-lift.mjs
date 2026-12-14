// (B) A guest presses a date: its photo lifts into the dark viewer, then the next photo.
const script = {
  setup: [{ type: "mouse", x: 5, y: 890 }],
  actions: [
    { at: 200, type: "click", selector: "ol > li [data-m4-opens] >> nth=3" },
    { at: 1400, type: "key", key: "ArrowRight" },
  ],
};
export default script;
