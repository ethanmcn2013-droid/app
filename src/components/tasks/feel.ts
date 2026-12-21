/**
 * Board feel: how a card answers the hand.
 *
 * One table of numbers read at event time by the drag controller and the
 * completion flight, and mirrored onto `<html>` as CSS custom properties
 * for the parts that are pure CSS (press, hover, landing). No React state:
 * switching feel never re-renders the board.
 *
 * `baseline` is the board as it shipped before this exploration and stays
 * the default. The others are a local exploration (December 2026); the
 * switch is development-only (`?feel=a|b|c` or the lab's switcher) and has
 * no user-facing surface.
 */

export type FeelName = "baseline" | "c";

export type Feel = {
  name: FeelName;
  /** Scale while the pointer is down on a card, before it lifts. 1 = none. */
  press: number;
  pressMs: number;
  /** Scale of the carried card once it has lifted. */
  pickup: number;
  /** How long the lift from press scale to pickup scale takes. 0 = instant. */
  liftMs: number;
  /** Velocity tilt while carried, in degrees at full speed. 0 = none. */
  tilt: number;
  /** Siblings making room. */
  shiftMs: number;
  shiftEase: string;
  /** The carried card settling into its slot on release. 0 = the old flight. */
  settleMs: number;
  settleEase: string;
  /** Hover moves the card up this many px. 0 = shadow only. */
  hoverRise: number;
  /** After a card lands in another column: none, its status glyph answers,
      or the glyph and a brief wash. */
  ack: "none" | "glyph" | "wash";
  /** A finished task answers when it lands in Done. */
  doneAck: boolean;
};

const STANDARD = "cubic-bezier(0.2, 0.8, 0.2, 1)";
/* The upper bound: about 5% overshoot. */
const BOUNCE = "linear(0, 0.0721, 0.2445, 0.4505, 0.6435, 0.7975, 0.9035, 0.9705, 1.0115, 1.0395, 1.049, 1.0445, 1.0305, 1.0155, 1.0045, 0.9985, 1)";

export const FEELS: Record<FeelName, Feel> = {
  baseline: {
    name: "baseline",
    press: 1,
    pressMs: 0,
    pickup: 1.02,
    liftMs: 0,
    tilt: 1,
    shiftMs: 160,
    shiftEase: STANDARD,
    settleMs: 0,
    settleEase: STANDARD,
    hoverRise: 0,
    ack: "none",
    doneAck: false,
  },
  c: {
    /* Expressive, tuned for how often each thing happens (December 2026,
       second pass): the drag keeps its depth, press, tilt and spring, but
       lands no slower than the old board; hover, the most frequent event
       on the page, no longer moves; the rarer moments (a column change, a
       completion) carry the extra weight. */
    name: "c",
    press: 0.978,
    pressMs: 90,
    pickup: 1.028,
    liftMs: 180,
    tilt: 0.8,
    /* Cards making room keep the old board's timing: Ethan found the
       springier 190ms slow when scrubbing a card along a column. */
    shiftMs: 160,
    shiftEase: STANDARD,
    settleMs: 220,
    settleEase: BOUNCE,
    hoverRise: 0,
    ack: "wash",
    doneAck: true,
  },
};

const isName = (value: unknown): value is FeelName => typeof value === "string" && value in FEELS;

/** The feel in force now. Cheap: one attribute read. */
export function feel(): Feel {
  if (typeof document === "undefined") return FEELS.baseline;
  return document.documentElement.dataset.feel === "c" ? FEELS.c : FEELS.baseline;
}

export const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Put a feel in force: the attribute, the CSS properties and, in
    development, the remembered choice. */
export function setFeel(name: FeelName, remember = true) {
  if (typeof document === "undefined") return;
  const f = FEELS[name];
  const root = document.documentElement;
  if (name === "baseline") delete root.dataset.feel;
  else root.dataset.feel = name;
  root.style.setProperty("--feel-press", String(f.press));
  root.style.setProperty("--feel-press-ms", `${f.pressMs}ms`);
  root.style.setProperty("--feel-lift-ms", `${f.liftMs}ms`);
  root.style.setProperty("--feel-hover-rise", `${-f.hoverRise}px`);
  root.style.setProperty("--feel-settle-ease", f.settleEase);
  if (!remember) return;
  try {
    localStorage.setItem("signal.feel", name);
  } catch {
    /* storage is a nicety */
  }
}

/**
 * Put the board's feel in force. Expressive ("c") is the locked feel
 * (Ethan, 21 December 2026). In development `?feel=baseline` or the lab's
 * switch brings the old board back for comparison; production has no switch.
 */
export function initFeel() {
  if (typeof window === "undefined") return;
  // FEEL_SWITCH is only ever defined by the local lab's bundler.
  if (process.env.NODE_ENV === "production" && process.env.FEEL_SWITCH !== "1") {
    setFeel("c", false);
    return;
  }
  const asked = new URLSearchParams(window.location.search).get("feel");
  let kept: string | null = null;
  try {
    kept = localStorage.getItem("signal.feel");
  } catch {
    /* storage is a nicety */
  }
  setFeel(isName(asked) ? asked : isName(kept) ? kept : "c");
}
