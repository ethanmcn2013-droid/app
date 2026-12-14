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
 *   mark:N          the Nth date on the line: the middle of its photo
 *   viewer:next     the photo viewer's way on; viewer:back its way back
 *   viewer:outside  the dark beside the photo, where a press puts it down
 *   share           "Share this timeline"
 *   play:all        "Play all 7 moments"; play:next the player's way to the next moment; play:shut its Close
 *   rest:start      where the pointer comes into view, over nothing; rest:share where it comes back
 */
export type Target = `mark:${number}` | "viewer:next" | "viewer:back" | "viewer:outside" | "share" | "play:all" | "play:next" | "play:shut" | "rest:start" | "rest:share";

export type EaseName = "glide" | "step" | "drift" | "fade";

/** Each as cubic-bezier control points. None is linear. */
export const EASES: Readonly<Record<EaseName, readonly [number, number, number, number]>> = {
  /** A long reach: off slowly, and a soft landing. */
  glide: [0.45, 0, 0.15, 1],
  /** A short hop along the line. */
  step: [0.3, 0, 0.2, 1],
  /** Unhurried: a long way, taken calmly. */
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
  /** The photo is held up over a mark (`data-peek`), */
  | Readonly<{ at: number; do: "peek"; mark: number }>
  /** or let down. The next one is held up a moment before, so one photo hands over to the next. */
  | Readonly<{ at: number; do: "drop"; mark: number }>
  /** What the pointer rests on shows it (`data-hover`). */
  | Readonly<{ at: number; do: "hover"; on: Target | null }>
  /** A press: the pointer dips, and the real control is clicked. */
  | Readonly<{ at: number; do: "press"; on: Target }>
  /** A phone has no pointer: a touch shows where the finger lands, and the real control is clicked. */
  | Readonly<{ at: number; do: "tap"; on: Target }>
  /** The days go by: the count runs down to nothing, by the motion it arrived with, and the line fills to the day. */
  | Readonly<{ at: number; do: "count"; ms: number }>
  /**
   * The same page on another day, at `at`. What differs fades through: the old goes fully (`out`, ending at `at`)
   * before the new comes (`in`), the count first and the blocks under the line `lag` later. All 0 is a cut, for
   * when the page is out of sight.
   */
  | Readonly<{ at: number; do: "day"; day: ShowcaseDay; out: number; in: number; lag: number }>
  /** The photo viewer's words and controls fade, before the photo is put down. */
  | Readonly<{ at: number; do: "hush"; ms: number }>;

export type Script = Readonly<{ name: "desktop" | "phone"; pointer: "cursor" | "touch"; durationMs: number; cues: readonly Cue[] }>;

/**
 * A laptop, about 25 seconds: read, quicken, turn, hold, send.
 *
 *    0.0  the page arrives: 429 counts up, the line draws, the photos land. It is left alone to be read
 *    3.0  the pointer passes over the first three dates, about 0.7s each: the cover only, each handing on to the next
 *    5.5  it settles on "Invitations sent", clear of the count, and its three photos go by
 *    9.7  "Cake tasting", then "Rehearsal dinner", each to its second photo, the second stop shorter
 *   13.0  "The wedding day". The pointer rests; the count runs down to nothing and the line fills
 *   14.6  what differs fades out, the day turns, and "Today" fades in: nothing is ever doubled
 *   17.2  a press, once the photo held up is the cover again: it lifts into the dark
 *   18.3  on to the second photo, held; back to the first
 *   20.7  the words fade, the page becomes the day after behind the dark, and the photo is put down into it
 *   21.1  a second and a half where nothing moves
 *   22.6  the pointer goes to "Share this timeline" and presses it: "Link copied". The page dissolves to its start
 *
 * A photo held up shows its cover alone until 990ms and its second photo whole from 1350ms (the product's own
 * timing), so a stop is either a pass, shorter than the first, or longer than the second.
 */
export const DESKTOP_SCRIPT: Script = {
  name: "desktop",
  pointer: "cursor",
  durationMs: 25250,
  cues: [
    { at: 0, do: "veil", to: 0, ms: 380 },
    { at: 0, do: "enter", countFrom: 200, countMs: 1200, ms: 1900 },

    // The page as it arrived, with nothing over it.
    { at: 2650, do: "show", on: "rest:start", ms: 260 },
    { at: 3000, do: "move", to: "mark:0", ms: 650, ease: "glide", bow: 0.1 },
    { at: 3390, do: "peek", mark: 0 },
    { at: 3390, do: "hover", on: "mark:0" },

    // A pass: each photo is up three fifths of the way through the hop to it, and the one before goes as it comes.
    { at: 3860, do: "move", to: "mark:1", ms: 380, ease: "step" },
    { at: 4090, do: "peek", mark: 1 },
    { at: 4090, do: "hover", on: "mark:1" },
    { at: 4200, do: "drop", mark: 0 },

    { at: 4560, do: "move", to: "mark:2", ms: 380, ease: "step" },
    { at: 4790, do: "peek", mark: 2 },
    { at: 4790, do: "hover", on: "mark:2" },
    { at: 4900, do: "drop", mark: 1 },

    // "Invitations sent": cover, second, third, and the cover again (4070ms).
    { at: 5260, do: "move", to: "mark:3", ms: 380, ease: "step" },
    { at: 5490, do: "peek", mark: 3 },
    { at: 5490, do: "hover", on: "mark:3" },
    { at: 5600, do: "drop", mark: 2 },

    { at: 9480, do: "move", to: "mark:4", ms: 360, ease: "step" },
    { at: 9700, do: "peek", mark: 4 },
    { at: 9700, do: "hover", on: "mark:4" },
    { at: 9810, do: "drop", mark: 3 },

    { at: 11240, do: "move", to: "mark:5", ms: 350, ease: "step" },
    { at: 11450, do: "peek", mark: 5 },
    { at: 11450, do: "hover", on: "mark:5" },
    { at: 11560, do: "drop", mark: 4 },

    { at: 12750, do: "move", to: "mark:6", ms: 420, ease: "glide" },
    { at: 13000, do: "peek", mark: 6 },
    { at: 13000, do: "hover", on: "mark:6" },
    { at: 13110, do: "drop", mark: 5 },

    // The pointer holds still while the days go by under it.
    { at: 13550, do: "count", ms: 1000 },
    { at: 14710, do: "day", day: "wedding", out: 160, in: 240, lag: 80 },
    // Once the photo held up has gone through its three and is the cover again (4070ms), so that is what lifts.
    { at: 17200, do: "press", on: "mark:6" },

    { at: 17640, do: "drop", mark: 6 },
    { at: 17640, do: "hover", on: null },
    { at: 17650, do: "move", to: "viewer:next", ms: 420, ease: "step" },
    { at: 17920, do: "hover", on: "viewer:next" },
    { at: 18250, do: "press", on: "viewer:next" },
    // The second photo is held while the pointer crosses, calmly, to the way back.
    { at: 18800, do: "hover", on: null },
    { at: 18800, do: "move", to: "viewer:back", ms: 950, ease: "drift", bow: 0.03 },
    { at: 19600, do: "hover", on: "viewer:back" },
    // Back to the first, which is the one with a place on the page to be put down in.
    { at: 19900, do: "press", on: "viewer:back" },
    { at: 20300, do: "hover", on: null },
    { at: 20300, do: "move", to: "viewer:outside", ms: 300, ease: "step" },
    // The words go first. Only then, behind the dark, does the page become the day after: "Today" is never "Yesterday".
    { at: 20650, do: "hush", ms: 120 },
    { at: 20780, do: "day", day: "after", out: 0, in: 0, lag: 0 },
    { at: 20900, do: "press", on: "viewer:outside" },
    { at: 20950, do: "hide", ms: 200 },

    // A second and a half where nothing moves. Then: send it.
    { at: 22640, do: "show", on: "rest:share", ms: 260 },
    { at: 22700, do: "move", to: "share", ms: 800, ease: "drift", bow: 0.1 },
    { at: 23350, do: "hover", on: "share" },
    { at: 23650, do: "press", on: "share" },
    { at: 24850, do: "hide", ms: 400 },
    { at: 24850, do: "veil", to: 1, ms: 400 },
  ],
};

/**
 * A phone, about 18 seconds. Nothing hovers there, so the page arrives, a
 * touch starts Play all, and a touch on the player's own way forward takes it
 * through all seven moments, a piece of the line filling for each. The
 * wedding day is held, a touch closes it, and the day after is left on show.
 */
export const PHONE_SCRIPT: Script = {
  name: "phone",
  pointer: "touch",
  durationMs: 17900,
  cues: [
    { at: 0, do: "veil", to: 0, ms: 380 },
    { at: 0, do: "enter", countFrom: 200, countMs: 1200, ms: 1900 },
    { at: 3400, do: "tap", on: "play:all" },
    // Behind the player, the page becomes the day after.
    { at: 4400, do: "day", day: "after", out: 0, in: 0, lag: 0 },
    { at: 5250, do: "tap", on: "play:next" },
    { at: 6850, do: "tap", on: "play:next" },
    { at: 8450, do: "tap", on: "play:next" },
    { at: 10050, do: "tap", on: "play:next" },
    { at: 11650, do: "tap", on: "play:next" },
    // The wedding day: its photo is whole 400ms on, and held.
    { at: 13250, do: "tap", on: "play:next" },
    { at: 15450, do: "tap", on: "play:shut" },
    { at: 17500, do: "veil", to: 1, ms: 400 },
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

type EnterCue = Extract<Cue, { do: "enter" }>;
type CountCue = Extract<Cue, { do: "count" }>;
type DayCue = Extract<Cue, { do: "day" }>;

/** The count's own motion (`countInEase`, cubic-bezier(0.2, 0.8, 0.2, 1)), and the same curve read the other way. */
const countEase = (x: number) => bezier(0.2, 0.8, 0.2, 1, x);
const countEaseBack = (y: number) => bezier(0.8, 0.2, 1, 0.2, y);

const countOf = (script: Script) => script.cues.find((cue): cue is CountCue => cue.do === "count");
/** The day the count runs down to: the first one after it. */
const turnOf = (script: Script, count: CountCue) => script.cues.find((cue): cue is DayCue => cue.do === "day" && cue.at >= count.at);

/**
 * How far the days have gone by at `t`, 0 to 1, by the count's own motion: quick at first, settling on the day.
 * Null before the count sets off and once the day has turned, when the page says it for itself.
 */
export function daysGoneAt(script: Script, t: number): number | null {
  const count = countOf(script);
  if (!count || t < count.at) return null;
  const turn = turnOf(script, count);
  if (turn && t >= turn.at) return null;
  return countEase((t - count.at) / Math.max(1, count.ms));
}

/**
 * The page's count on the script's clock: how much of it is shown, 0 to 1, which the page eases by its own
 * curve. It runs up while the page arrives. With no count-down to come it is then the page's own again (null);
 * with one, it is held whole until the days go by, runs down to nothing, and is the page's own once the day has turned.
 */
export function entranceAt(script: Script, t: number): number | null {
  const enter = script.cues.find((cue): cue is EnterCue => cue.do === "enter");
  if (!enter || t < enter.at) return null;
  const count = countOf(script);
  if (!count) return t >= enter.at + enter.ms ? null : clamp01((t - enter.at - enter.countFrom) / Math.max(1, enter.countMs));
  if (t < count.at) return clamp01((t - enter.at - enter.countFrom) / Math.max(1, enter.countMs));
  const gone = daysGoneAt(script, t);
  // What the page will ease back to the share of the count that is left.
  return gone === null ? null : gone >= 1 ? 0 : gone <= 0 ? 1 : countEaseBack(1 - gone);
}

/**
 * A day turning in sight is a fade through: what differs goes fully before the new comes, so no frame has both.
 * `hero` is the count and what stands with it, `lower` the blocks under the line; each 0 to 1. A cut is 1 throughout.
 */
export function turnAt(script: Script, t: number): Readonly<{ hero: number; lower: number }> {
  let hero = 1;
  let lower = 1;
  for (const cue of script.cues) {
    if (cue.do !== "day" || cue.out + cue.in <= 0) continue;
    if (t < cue.at - cue.out || t >= cue.at + cue.lag + cue.in) continue;
    if (t < cue.at) { hero = 1 - ease("fade", (t - (cue.at - cue.out)) / Math.max(1, cue.out)); lower = hero; }
    else {
      hero = ease("fade", (t - cue.at) / Math.max(1, cue.in));
      lower = ease("fade", (t - cue.at - cue.lag) / Math.max(1, cue.in));
    }
  }
  return { hero, lower };
}

/** The photo viewer's words and controls at `t`, 1 to 0: they go before the photo is put down, and stay gone. */
export function wordsAt(script: Script, t: number): number {
  let words = 1;
  for (const cue of script.cues) {
    if (cue.at > t) break;
    if (cue.do === "enter") words = 1;
    else if (cue.do === "hush") words = 1 - ease("fade", (t - cue.at) / Math.max(1, cue.ms));
  }
  return words;
}

/** Cues that happen at one moment and are done: everything but what is drawn from the clock (the pointer, the veil, the count, the fades). */
export type Act = Extract<Cue, { do: "enter" | "peek" | "drop" | "hover" | "press" | "tap" | "day" }>;
const isAct = (cue: Cue): cue is Act => cue.do === "enter" || cue.do === "peek" || cue.do === "drop" || cue.do === "hover" || cue.do === "press" || cue.do === "tap" || cue.do === "day";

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

/** The product's own timings for the photo held up over a mark (`m4-photo.module.css`), from the moment it opens. */
export const PEEK_COVER_UNTIL_MS = 990;
export const PEEK_SECOND_PHOTO_MS = 1350;
export const PEEK_FULL_CYCLE_MS = 4070;
/**
 * A photo held up waits 70ms and then shows over 160ms; one let down goes in 120ms. So the next is asked for
 * this long before the last is let down: the last goes as the next arrives, and the two are done together.
 */
export const PEEK_HANDS_OVER_MS = 110;

/**
 * What is wrong with a script, in words. Empty when it holds together:
 * in order and inside its length; it starts hidden and arriving and ends
 * hidden again, so the loop has no seam; the pointer never sets off before it
 * has landed; a press is on what the pointer rests on, in sight; a photo is
 * held up only where the pointer is going, hands straight over to the next,
 * and is let down either on its cover or once its second photo is whole;
 * a mark is pressed only while its cover is the one held up; the days go
 * forward, and turn in sight only by fading through under a pointer at rest;
 * and the viewer's words are gone before the page behind it changes.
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
  /** The photos held up, and since when. */
  const up = new Map<number, number>();
  let day: ShowcaseDay = "planning";
  let hushed: number | null = null;
  let viewerOpen = false;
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
      if (cue.on.startsWith("mark:")) {
        const since = up.get(Number(cue.on.slice(5)));
        const held = since === undefined ? 0 : cue.at - since;
        if (since !== undefined && held >= PEEK_COVER_UNTIL_MS && held < PEEK_FULL_CYCLE_MS) say(cue, "the photo held up is not its cover just now, so the lift would start with a jump");
        viewerOpen = true;
      } else if (cue.on === "viewer:outside") {
        if (hushed === null || cue.at < hushed) say(cue, "the viewer's words are still up as the photo is put down");
        viewerOpen = false;
      }
    } else if (cue.do === "tap") {
      if (script.pointer !== "touch") say(cue, "a laptop presses");
    } else if (cue.do === "peek") {
      if (cue.mark < 0 || cue.mark >= marks) say(cue, "there is no such mark");
      if (up.has(cue.mark)) say(cue, "it is held up already");
      if (up.size > 1) say(cue, "two photos are held up already");
      if (resting !== `mark:${cue.mark}`) say(cue, "the pointer is not going there");
      up.set(cue.mark, cue.at);
    } else if (cue.do === "drop") {
      const since = up.get(cue.mark);
      if (since === undefined) say(cue, "it is not held up");
      else {
        const held = cue.at - since;
        const pressed = cues.some((other) => other.do === "press" && other.on === `mark:${cue.mark}` && other.at > since && other.at <= cue.at);
        if (!pressed && held >= PEEK_COVER_UNTIL_MS && held < PEEK_SECOND_PHOTO_MS + 100) say(cue, `mark ${cue.mark} is let down after ${held}ms, part-way into its second photo`);
        const next = [...up].find(([mark]) => mark !== cue.mark);
        if (next && cue.at - next[1] > 2 * PEEK_HANDS_OVER_MS) say(cue, `mark ${cue.mark} stays up ${cue.at - next[1]}ms after the next is held up`);
      }
      up.delete(cue.mark);
    } else if (cue.do === "hover") {
      if (cue.on && resting !== cue.on) say(cue, "the pointer is not going there");
    } else if (cue.do === "count") {
      if (day !== "planning") say(cue, "the count runs down only before the day");
      if (cue.at < landsAt) say(cue, "the pointer is still moving as the days go by");
      const turn = turnOf(script, cue);
      if (!turn) say(cue, "no day follows the count");
      else if (cue.at + cue.ms > turn.at - turn.out) say(cue, "the count is still running as the day turns");
    } else if (cue.do === "day") {
      if (order.indexOf(cue.day) <= order.indexOf(day)) say(cue, "the days go forward");
      day = cue.day;
      const cut = cue.out + cue.in <= 0;
      if (!cut && cue.out <= 0) say(cue, "the old must go before the new comes");
      if (!cut && cue.at - cue.out < landsAt) say(cue, "the pointer is still moving as the day turns");
      if (cut && script.pointer === "cursor" && !viewerOpen) say(cue, "a cut in plain sight");
      if (viewerOpen && (hushed === null || cue.at < hushed)) say(cue, "the viewer's words would change in sight");
    } else if (cue.do === "hush") {
      if (!viewerOpen) say(cue, "there are no words to fade");
      hushed = cue.at + cue.ms;
    } else if (cue.do === "enter") {
      if (cue.countFrom + cue.countMs > cue.ms) say(cue, "the count outlasts the arrival");
    }
  }
  for (const mark of up.keys()) problems.push(`mark ${mark} is still held up at the end`);
  return problems;
}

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
