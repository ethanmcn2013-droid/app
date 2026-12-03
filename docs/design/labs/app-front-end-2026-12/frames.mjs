// The frame list every direction and today's app are photographed at. One list,
// so the shoot, the judges and the review page always mean the same 24 frames.
export const DESK_STATES = ["home", "tasks", "projects", "peek", "timeline", "calendar", "plan", "edit", "guest", "collapsed", "switcher", "account"];
export const PHONE_STATES = ["home", "tasks", "projects", "peek", "timeline", "plan", "drawer"];
export const LIGHT_STATES = ["home", "projects", "plan"];
export const TALL_STATES = ["home", "plan"];

export const FRAMES = [
  ...DESK_STATES.map((state) => ({ state, w: 1440, h: 900, theme: "dark" })),
  ...PHONE_STATES.map((state) => ({ state, w: 390, h: 844, theme: "dark", mobile: true })),
  ...LIGHT_STATES.map((state) => ({ state, w: 1440, h: 900, theme: "light" })),
  ...TALL_STATES.map((state) => ({ state, w: 1440, h: 1600, theme: "dark" })),
];

export const frameName = (key, f) => `${key}-${f.state}--${f.w}x${f.h}${f.theme === "light" ? "-light" : ""}`;
