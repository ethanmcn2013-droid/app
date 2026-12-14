// (C) Play all, from the press, through the first crossfade.
const script = {
  setup: [{ type: "mouse", x: 5, y: 890 }],
  actions: [{ at: 100, type: "click", selector: "button:has-text('Play all')" }],
};
export default script;
