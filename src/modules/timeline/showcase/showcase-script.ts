/**
 * The Timeline showcase, as a script: what the drawn pointer does to the real
 * guest page, and when. One table of cues on one clock. Everything here is a
 * pure function of that clock, so any moment can be drawn by itself and a film
 * can be taken frame by frame. Nothing reads the time of day.
 *
 * The page it plays is the product's own (`timeline-showcase.tsx` does what
 * these cues say to the real components). The numbers were set by eye against
 * captured films; `scriptProblems` holds the table to its own rules.
 */

export type ShowcaseDay = "planning" | "wedding" | "after";

/** The day each page is read on. The wedding is 18 September 2027. */
export const SHOWCASE_DAYS: Readonly<Record<ShowcaseDay, string>> = {
  planning: "2026-07-16",
  wedding: "2027-09-18",
  after: "2027-09-19",
};

/**
 * Somewhere the pointer can be, named for what is there on the page.
 *   mark:N          the Nth date on the line
 *   viewer:next     the photo viewer's way on; viewer:back its way back
 *   viewer:outside  the dark beside the photo, where a press puts it down
 *   play:all        "Play all 7 moments"; play:shut its Close
 *   rest:start      where the pointer comes into view; rest:play where it comes back
 */
export type Target = `mark:${number}` | "viewer:next" | "viewer:back" | "viewer:outside" | "play:all" | "play:shut" | "rest:start" | "rest:play";

export type EaseName = "glide" | "step" | "drift" | "fade";

/** Each as cubic-bezier control points. None is linear. */
export const EASES: Readonly<Record<EaseName, readonly [number, number, number, number]>> = {
  /** A long reach: off slowly, and a soft landing. */
  glide: [0.45, 0, 0.15, 1],
  /** A short hop along the line. */
  step: [0.3, 0, 0.2, 1],
  /** Unhurried, at the end. */
  drift: [0.42, 0, 0.3, 1],
  /** Opacity. */
  fade: [0.4, 0, 0.6, 1],
};

export type Cue =
  /** The page arrives: it is drawn afresh on the planning day, the count runs up, the line draws, the marks land. */
  | Readonly<{ at: number; do: "enter"; countFrom: number; countMs: number; ms: number }>
  /** The white of the page over everything, to `to` (1 hides the page). The seam of the loop. */
  | Readonly<{ at: number; do: "veil"; to: 0 | 1; ms: number }>
  /** The pointer comes into view where it stands, or goes. */
  | Readonly<{ at: number; do: "show"; on: Target; ms: number }>
  | Readonly<{ at: number; do: "hide"; ms: number }>
  /** The pointer goes there, on an arc. `bow` is how far the arc stands off the straight line, as a share of its length. */
  | Readonly<{ at: number; do: "move"; to: Target; ms: number; ease: EaseName; bow?: number }>
  /** The photo is held up over a mark (`data-peek`), or let down. */
  | Readonly<{ at: number; do: "peek"; mark: number | null }>
  /** What the pointer rests on shows it (`data-hover`). */
  | Readonly<{ at: number; do: "hover"; on: Target | null }>
  /** A press: the pointer dips, and the real control is clicked. */
  | Readonly<{ at: number; do: "press"; on: Target }>
  /** A phone has no pointer: a touch shows where the finger lands, and the real control is clicked. */
  | Readonly<{ at: number; do: "tap"; on: Target }>
  /** The same page on another day. `fadeMs` 0 is a cut, for when the page is out of sight. */
  | Readonly<{ at: number; do: "day"; day: ShowcaseDay; fadeMs: number }>;

export type Script = Readonly<{ name: "desktop" | "phone"; pointer: "cursor" | "touch"; durationMs: number; cues: readonly Cue[] }>;

/**
 * A laptop, about 27 seconds: slow, quickening, still.
 *
 *    0.0  the page arrives: 429 counts up, the line draws, the photos land
 *    1.5  the pointer arcs to "We got engaged"; its photo is held up and shows all three
 *    6.3  along the line, each hop quicker; each date shows its second photo before the pointer leaves
 *   16.0  it stops on "The wedding day", and the day turns under it
 *   16.8  a press: the photo lifts into the dark; on to the second and third, back to the first
 *   22.8  put down, into the day after: the names large, and two seconds where nothing moves
 *   25.1  the pointer drifts to "Play all 7 moments" and rests; the page dissolves to its start
 *
 * A held-up photo shows its second at 1350ms (the product's own timing), so no
 * stop along the line is shorter than that. The quickening is in the hops.
 */
export const DESKTOP_SCRIPT: Script = {
  name: "desktop",
  pointer: "cursor",
  durationMs: 27100,
  cues: [
    { at: 0, do: "veil", to: 0, ms: 380 },
    { at: 0, do: "enter", countFrom: 200, countMs: 1200, ms: 1900 },

    { at: 1350, do: "show", on: "rest:start", ms: 260 },
    { at: 1500, do: "move", to: "mark:0", ms: 780, ease: "glide", bow: 0.1 },
    { at: 2160, do: "peek", mark: 0 },
    { at: 2240, do: "hover", on: "mark:0" },

    { at: 6330, do: "move", to: "mark:1", ms: 440, ease: "step" },
    { at: 6400, do: "peek", mark: null },
    { at: 6400, do: "hover", on: null },
    { at: 6650, do: "peek", mark: 1 },
    { at: 6730, do: "hover", on: "mark:1" },

    { at: 8480, do: "move", to: "mark:2", ms: 410, ease: "step" },
    { at: 8550, do: "peek", mark: null },
    { at: 8550, do: "hover", on: null },
    { at: 8770, do: "peek", mark: 2 },
    { at: 8850, do: "hover", on: "mark:2" },

    { at: 10450, do: "move", to: "mark:3", ms: 380, ease: "step" },
    { at: 10520, do: "peek", mark: null },
    { at: 10520, do: "hover", on: null },
    { at: 10710, do: "peek", mark: 3 },
    { at: 10790, do: "hover", on: "mark:3" },

    { at: 12260, do: "move", to: "mark:4", ms: 350, ease: "step" },
    { at: 12330, do: "peek", mark: null },
    { at: 12330, do: "hover", on: null },
    { at: 12490, do: "peek", mark: 4 },
    { at: 12570, do: "hover", on: "mark:4" },

    { at: 13960, do: "move", to: "mark:5", ms: 330, ease: "step" },
    { at: 14030, do: "peek", mark: null },
    { at: 14030, do: "hover", on: null },
    { at: 14170, do: "peek", mark: 5 },
    { at: 14250, do: "hover", on: "mark:5" },

    { at: 15600, do: "move", to: "mark:6", ms: 440, ease: "glide" },
    { at: 15670, do: "peek", mark: null },
    { at: 15670, do: "hover", on: null },
    { at: 15920, do: "peek", mark: 6 },
    { at: 16000, do: "hover", on: "mark:6" },
    // The pointer holds still while the day turns under it.
    { at: 16230, do: "day", day: "wedding", fadeMs: 400 },
    // While the cover is still the photo held up (it gives way at 990ms), so that is what lifts.
    { at: 16820, do: "press", on: "mark:6" },

    { at: 17300, do: "peek", mark: null },
    { at: 17300, do: "hover", on: null },
    { at: 17400, do: "move", to: "viewer:next", ms: 420, ease: "step" },
    { at: 17800, do: "hover", on: "viewer:next" },
    // Out of sight, behind the dark: the page becomes the day after.
    { at: 18000, do: "day", day: "after", fadeMs: 0 },
    { at: 18300, do: "press", on: "viewer:next" },
    { at: 19550, do: "press", on: "viewer:next" },
    { at: 20500, do: "hover", on: null },
    { at: 20500, do: "move", to: "viewer:back", ms: 820, ease: "glide", bow: 0.05 },
    { at: 21300, do: "hover", on: "viewer:back" },
    // Back to the first, which is the one with a place on the page to be put down in.
    { at: 21500, do: "press", on: "viewer:back" },
    { at: 21950, do: "press", on: "viewer:back" },
    { at: 22250, do: "hover", on: null },
    { at: 22250, do: "move", to: "viewer:outside", ms: 300, ease: "step" },
    { at: 22750, do: "press", on: "viewer:outside" },
    { at: 22800, do: "hide", ms: 220 },

    // Two seconds where nothing moves.
    { at: 25100, do: "show", on: "rest:play", ms: 300 },
    { at: 25150, do: "move", to: "play:all", ms: 900, ease: "drift", bow: 0.12 },
    { at: 25950, do: "hover", on: "play:all" },
    { at: 26700, do: "veil", to: 1, ms: 400 },
  ],
};

/**
 * A phone, about 20 seconds. Nothing hovers there, so the page arrives, a
 * touch starts Play all, the real player runs through the first four photos,
 * a touch closes it, and the day after is left on show.
 */
export const PHONE_SCRIPT: Script = {
  name: "phone",
  pointer: "touch",
  durationMs: 20400,
  cues: [
    { at: 0, do: "veil", to: 0, ms: 380 },
    { at: 0, do: "enter", countFrom: 200, countMs: 1200, ms: 1900 },
    { at: 2400, do: "tap", on: "play:all" },
    // Behind the player, the page becomes the day after.
    { at: 6000, do: "day", day: "after", fadeMs: 0 },
    // The first photo is held 4.8s and the next two 4s each, so the fourth is on show by now.
    { at: 17100, do: "tap", on: "play:shut" },
    { at: 20000, do: "veil", to: 1, ms: 400 },
  ],
};

/** Under this width the page is the phone's single column and the phone's script plays. */
export const PHONE_BELOW_PX = 700;
export const scriptFor = (width: number): Script => (width < PHONE_BELOW_PX ? PHONE_SCRIPT : DESKTOP_SCRIPT);

// ── Easing ──────────────────────────────────────────────────────────────────

const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** cubic-bezier(x1, y1, x2, y2) as a function of time, 0 to 1. */
export function bezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const curve = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 28; i += 1) {
    const mid = (lo + hi) / 2;
    if (curve(mid, x1, x2) < x) lo = mid; else hi = mid;
  }
  return curve((lo + hi) / 2, y1, y2);
}

export function ease(name: EaseName, x: number): number {
  const [x1, y1, x2, y2] = EASES[name];
  return bezier(x1, y1, x2, y2, x);
}

// ── The pointer's path ──────────────────────────────────────────────────────

export type Point = Readonly<{ x: number; y: number }>;

/** How far an arc may stand off its straight line, whatever its length. */
export const BOW_CAP_PX = 44;
const BOW = 0.08;

/**
 * A point on the arc from `a` to `b`, `p` of the way along (already eased).
 * The arc bows to the left of the way it is going: up, on the way right, and
 * down on the way back, as a hand on a desk does. It starts on `a` and ends
 * on `b` exactly.
 */
export function arcPoint(a: Point, b: Point, p: number, bow: number = BOW): Point {
  const along = clamp01(p);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return b;
  const off = Math.min(BOW_CAP_PX, length * bow) * Math.sin(Math.PI * along);
  return { x: a.x + dx * along + (dy / length) * off, y: a.y + dy * along - (dx / length) * off };
}

/** A press: the pointer dips before the click and comes back after it. */
export const PRESS = { leadMs: 90, tailMs: 190, depth: 0.14 } as const;
/** A touch: there a little before the tap, and gone soon after. */
export const TOUCH = { leadMs: 260, tailMs: 380 } as const;

export type PointerFrame = Readonly<{
  /** Where it has come from and is going to, and how far along (eased). At rest, `from` is `to` and `along` is 1. */
  from: Target; to: Target; along: number; bow: number;
  opacity: number; scale: number;
}>;

type MoveCue = Extract<Cue, { do: "move" }>;
type PlaceCue = Extract<Cue, { do: "show" | "move" }>;

const placeOf = (cue: PlaceCue): Target => (cue.do === "show" ? cue.on : cue.to);

/** The pointer at `t`: null before it has ever been shown. Where a `Target` is on the page is the caller's to say. */
export function pointerAt(script: Script, t: number): PointerFrame | null {
  if (script.pointer === "touch") {
    const taps = script.cues.filter((cue): cue is Extract<Cue, { do: "tap" }> => cue.do === "tap");
    const tap = taps.find((cue) => t >= cue.at - TOUCH.leadMs && t <= cue.at + TOUCH.tailMs);
    if (!tap) return null;
    const d = t - tap.at;
    const opacity = d < 0 ? ease("fade", 1 + d / TOUCH.leadMs) : 1 - ease("fade", d / TOUCH.tailMs);
    // It lands a little large and settles as it presses.
    const scale = d < 0 ? 1.25 - 0.25 * ease("step", 1 + d / TOUCH.leadMs) : 1 - 0.1 * ease("fade", d / TOUCH.tailMs);
    return { from: tap.on, to: tap.on, along: 1, bow: 0, opacity, scale };
  }
  let place: PlaceCue | null = null;
  let before: PlaceCue | null = null;
  let opacity = 0;
  let scale = 1;
  for (const cue of script.cues) {
    if (cue.at > t + PRESS.leadMs) break;
    if (cue.do === "press") {
      const d = t - cue.at;
      if (d >= -PRESS.leadMs && d < 0) scale = 1 - PRESS.depth * ease("step", 1 + d / PRESS.leadMs);
      else if (d >= 0 && d <= PRESS.tailMs) scale = 1 - PRESS.depth * (1 - ease("fade", d / PRESS.tailMs));
    }
    if (cue.at > t) continue;
    if (cue.do === "show") { before = place; place = cue; opacity = ease("fade", (t - cue.at) / Math.max(1, cue.ms)); }
    else if (cue.do === "hide") opacity = 1 - ease("fade", (t - cue.at) / Math.max(1, cue.ms));
    else if (cue.do === "move") { before = place; place = cue; }
  }
  if (!place) return null;
  if (place.do === "show" || !before) return { from: placeOf(place), to: placeOf(place), along: 1, bow: 0, opacity, scale };
  const move: MoveCue = place;
  return { from: placeOf(before), to: move.to, along: ease(move.ease, (t - move.at) / Math.max(1, move.ms)), bow: move.bow ?? BOW, opacity, scale };
}

/** The white over the page at `t`, 0 to 1. Before the first cue the page is hidden. */
export function veilAt(script: Script, t: number): number {
  let veil = 1;
  for (const cue of script.cues) {
    if (cue.at > t) break;
    if (cue.do !== "veil") continue;
    const along = ease("fade", (t - cue.at) / Math.max(1, cue.ms));
    veil = cue.to === 1 ? along : 1 - along;
  }
  return veil;
}

/** How far the count has run at `t`, 0 to 1, while the page is arriving; null once it has. */
export function entranceAt(script: Script, t: number): number | null {
  const enter = script.cues.find((cue): cue is Extract<Cue, { do: "enter" }> => cue.do === "enter");
  if (!enter || t < enter.at || t >= enter.at + enter.ms) return null;
  return clamp01((t - enter.at - enter.countFrom) / Math.max(1, enter.countMs));
}

/** Cues that happen at one moment and are done: everything but the pointer's own movement and the veil. */
export type Act = Extract<Cue, { do: "enter" | "peek" | "hover" | "press" | "tap" | "day" }>;
const isAct = (cue: Cue): cue is Act => cue.do === "enter" || cue.do === "peek" || cue.do === "hover" || cue.do === "press" || cue.do === "tap" || cue.do === "day";

/** The acts after `after` and up to `upTo`, in order. `after` below zero takes those at zero too. */
export function actsBetween(script: Script, after: number, upTo: number): Act[] {
  return script.cues.filter((cue): cue is Act => isAct(cue) && cue.at > after && cue.at <= upTo);
}

/** Every target the script names, for whoever must find them on the page. */
export function targetsOf(script: Script): Target[] {
  const seen = new Set<Target>();
  for (const cue of script.cues) {
    if (cue.do === "show" || cue.do === "press" || cue.do === "tap") seen.add(cue.on);
    else if (cue.do === "move") seen.add(cue.to);
    else if (cue.do === "hover" && cue.on) seen.add(cue.on);
  }
  return [...seen];
}

/**
 * What is wrong with a script, in words. Empty when it holds together:
 * in order and inside its length; it starts hidden and arriving and ends
 * hidden again, so the loop has no seam; the pointer never sets off before it
 * has landed; a press is on what the pointer rests on, in sight; a photo is
 * held up only where the pointer is going; the days go forward; and the stop
 * along the line is long enough for a second photo to be seen.
 */
export function scriptProblems(script: Script, marks = 7): string[] {
  const problems: string[] = [];
  const cues = script.cues;
  const say = (cue: Cue, words: string) => problems.push(`${cue.at}ms ${cue.do}: ${words}`);
  cues.forEach((cue, i) => {
    if (!Number.isFinite(cue.at) || cue.at < 0 || cue.at > script.durationMs) say(cue, "outside the script");
    if (i > 0 && cue.at < cues[i - 1].at) say(cue, "out of order");
    if ("ms" in cue && (cue.ms < 0 || cue.at + cue.ms > script.durationMs)) say(cue, "runs past the end");
  });
  const first = cues.filter((cue) => cue.at === 0);
  if (!first.some((cue) => cue.do === "veil" && cue.to === 0)) problems.push("it must open by lifting the veil at 0ms");
  if (!first.some((cue) => cue.do === "enter")) problems.push("it must enter at 0ms");
  const lastVeil = cues.filter((cue): cue is Extract<Cue, { do: "veil" }> => cue.do === "veil").at(-1);
  if (!lastVeil || lastVeil.to !== 1 || lastVeil.at + lastVeil.ms !== script.durationMs) problems.push("it must end with the veil down exactly at its end, or the loop has a seam");

  let landsAt = 0;
  let resting: Target | null = null;
  let shown = false;
  let peeked: Readonly<{ mark: number; at: number }> | null = null;
  let day: ShowcaseDay = "planning";
  const order: ShowcaseDay[] = ["planning", "wedding", "after"];
  for (const cue of cues) {
    if (cue.do === "show") {
      if (script.pointer === "touch") say(cue, "a phone has no pointer to show");
      if (cue.at < landsAt) say(cue, "the pointer is still on its way");
      resting = cue.on; shown = true; landsAt = cue.at;
    } else if (cue.do === "hide") shown = false;
    else if (cue.do === "move") {
      if (script.pointer === "touch") say(cue, "a phone has no pointer to move");
      if (resting === null) say(cue, "the pointer has not been shown");
      if (cue.at < landsAt) say(cue, "the pointer sets off before it has landed");
      if (cue.ms < 200) say(cue, "too quick to be seen as a movement");
      resting = cue.to; landsAt = cue.at + cue.ms;
    } else if (cue.do === "press") {
      if (script.pointer === "touch") say(cue, "a phone taps");
      if (!shown) say(cue, "the pointer is out of sight");
      if (resting !== cue.on) say(cue, `the pointer rests on ${resting ?? "nothing"}, not ${cue.on}`);
      if (cue.at - PRESS.leadMs < landsAt) say(cue, "the pointer has not come to rest");
    } else if (cue.do === "tap") {
      if (script.pointer !== "touch") say(cue, "a laptop presses");
    } else if (cue.do === "peek") {
      if (cue.mark === null) {
        if (peeked && cue.at - peeked.at < PEEK_SECOND_PHOTO_MS && !cues.some((other) => other.do === "press" && other.on === `mark:${peeked!.mark}` && other.at > peeked!.at && other.at <= cue.at)) say(cue, `mark ${peeked.mark} is let down after ${cue.at - peeked.at}ms, before its second photo is up`);
        peeked = null;
      } else {
        if (cue.mark < 0 || cue.mark >= marks) say(cue, "there is no such mark");
        if (peeked) say(cue, `mark ${peeked.mark} is still held up`);
        if (resting !== `mark:${cue.mark}`) say(cue, "the pointer is not going there");
        peeked = { mark: cue.mark, at: cue.at };
      }
    } else if (cue.do === "hover") {
      if (cue.on && resting !== cue.on) say(cue, "the pointer is not going there");
    } else if (cue.do === "day") {
      if (order.indexOf(cue.day) <= order.indexOf(day)) say(cue, "the days go forward");
      day = cue.day;
    } else if (cue.do === "enter") {
      if (cue.countFrom + cue.countMs > cue.ms) say(cue, "the count outlasts the arrival");
    }
  }
  if (peeked) problems.push(`mark ${peeked.mark} is still held up at the end`);
  for (const press of cues) {
    if (press.do !== "press" || !press.on.startsWith("mark:")) continue;
    const up = cues.filter((cue): cue is Extract<Cue, { do: "peek" }> => cue.do === "peek" && cue.at <= press.at).at(-1);
    if (up && up.mark !== null && press.at - up.at >= PEEK_COVER_UNTIL_MS) say(press, "the photo held up is no longer the cover, so the lift would start with a jump");
  }
  return problems;
}

/** The product's own timings for the photo held up over a mark (`m4-photo.module.css`), from the moment it opens. */
export const PEEK_COVER_UNTIL_MS = 990;
export const PEEK_SECOND_PHOTO_MS = 1350;
export const PEEK_FULL_CYCLE_MS = 4070;

// ── The clock ───────────────────────────────────────────────────────────────

export type ShowcaseClock = Readonly<{
  /** Where the script is, in ms, and how many times it has come round since it was last asked. */
  read(): Readonly<{ ms: number; laps: number }>;
  play(): void;
  pause(): void;
  /** Go to that moment and stay as it was: playing or paused. */
  seek(ms: number): void;
  readonly playing: boolean;
}>;

/**
 * One clock for the whole script. It is given its time (`now`, in ms), so a
 * test or a film can hold it; it never looks one up. It loops: past the end it
 * is back at the start, and says how many times that has happened.
 */
export function createClock(now: () => number, durationMs: number): ShowcaseClock {
  let held = 0;
  let since: number | null = null;
  const raw = () => (since === null ? held : held + Math.max(0, now() - since));
  return {
    read() {
      const at = raw();
      if (at < durationMs) return { ms: at, laps: 0 };
      const laps = Math.floor(at / durationMs);
      held = at - laps * durationMs;
      if (since !== null) since = now();
      return { ms: held, laps };
    },
    play() { if (since === null) since = now(); },
    pause() { if (since !== null) { held = raw(); since = null; } },
    seek(ms) { held = Math.max(0, Math.min(ms, durationMs)); if (since !== null) since = now(); },
    get playing() { return since !== null; },
  };
}

/** `?t=`: a moment in ms, inside the script. Null for anything that is not one. */
export function momentOf(value: string | null | undefined, durationMs: number): number | null {
  if (value === null || value === undefined || !/^\d+(\.\d+)?$/.test(value.trim())) return null;
  return Math.min(Number(value), durationMs);
}
