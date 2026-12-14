/**
 * Play all, the pure half: which dates play, how long each photo is held,
 * how the line at the top fills, and what every key and press does. No clock,
 * no DOM. The viewer hands in the time that has gone by and draws what comes back.
 *
 * A "moment" is a date with at least one photo this viewer may see. The word
 * belongs to playing only; the page itself says "dates".
 */

import type { M4Mark } from "./m4-model";
import type { M4Photo } from "./m4-photo-model";

export type PlayMoment = Readonly<{ id: string; title: string; dateLong: string; note: string | null; photos: readonly M4Photo[] }>;

/**
 * The marks with a photo, in the line's own order: by date, then as the line
 * lists them. Built from a model's marks and nothing else, so it can only
 * hold what that model's viewer may see.
 */
export function playMoments(marks: readonly Pick<M4Mark, "id" | "title" | "dateLong" | "note" | "photos">[]): PlayMoment[] {
  return marks.flatMap((mark) => (mark.photos.length > 0 ? [{ id: mark.id, title: mark.title, dateLong: mark.dateLong, note: mark.note, photos: mark.photos }] : []));
}

/** Play all is offered from two moments up. One photo is opened, not played. */
export const PLAY_FROM = 2;

export const PLAY_COPY = {
  playAll: (count: number) => `Play all ${count} moments`,
  guestView: "Play guest view",
  play: "Play",
  pause: "Pause",
  previous: "Previous photo",
  finish: "Finish",
  close: "Close",
  replay: "Replay",
  back: "Back to timeline",
  paused: "Paused",
  ended: "The end.",
  label: "Playing every moment",
} as const;

/** "1 private date included": what the owner's own playing has that a guest's does not. Null when there is none. */
export function privateWords(moments: readonly Pick<PlayMoment, "id">[], privateIds: ReadonlySet<string>): string | null {
  const count = moments.filter((moment) => privateIds.has(moment.id)).length;
  return count === 0 ? null : count === 1 ? "1 private date included" : `${count} private dates included`;
}

export type PlayOptions = Readonly<{
  /** How long a photo is held. */
  holdMs?: number;
  /** The first photo of a moment is held this much longer. */
  firstExtraMs?: number;
  /** The fade from one photo to the next, inside the start of each hold. */
  fadeMs?: number;
  /** Reading time for a note: this for each word, */
  readMsPerWord?: number;
  /** on top of this, */
  readBaseMs?: number;
  /** and never longer than this. */
  noteCapMs?: number;
}>;

export type PlayStep = Readonly<{ index: number; moment: number; frame: number; momentId: string; photo: M4Photo; startMs: number; holdMs: number }>;
export type PlaySegment = Readonly<{ momentId: string; title: string; startMs: number; endMs: number; firstStep: number; lastStep: number }>;
export type PlayTimeline = Readonly<{ moments: readonly PlayMoment[]; steps: readonly PlayStep[]; segments: readonly PlaySegment[]; totalMs: number; fadeMs: number }>;

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Every photo in the order it plays, with when it starts and how long it is held. */
export function playTimeline(moments: readonly PlayMoment[], options: PlayOptions = {}): PlayTimeline {
  const { holdMs = 4000, firstExtraMs = 800, fadeMs = 400, readMsPerWord = 260, readBaseMs = 1500, noteCapMs = 9000 } = options;
  const steps: PlayStep[] = [];
  const segments: PlaySegment[] = [];
  let at = 0;
  moments.forEach((moment, m) => {
    if (moment.photos.length === 0) return;
    const firstStep = steps.length;
    const startMs = at;
    const note = moment.note?.trim() ? moment.note : null;
    moment.photos.forEach((photo, frame) => {
      // The first photo is where the name and the note are read.
      const first = note ? Math.min(noteCapMs, Math.max(holdMs + firstExtraMs, readBaseMs + words(note) * readMsPerWord)) : holdMs + firstExtraMs;
      const hold = frame === 0 ? first : holdMs;
      steps.push({ index: steps.length, moment: m, frame, momentId: moment.id, photo, startMs: at, holdMs: hold });
      at += hold;
    });
    segments.push({ momentId: moment.id, title: moment.title, startMs, endMs: at, firstStep, lastStep: steps.length - 1 });
  });
  return { moments, steps, segments, totalMs: at, fadeMs };
}

/** How full each piece of the line at the top is, 0 to 1: one piece per moment, filling across that moment's photos. */
export function segmentFills(timeline: PlayTimeline, step: number, elapsedMs: number): number[] {
  const now = timeline.steps[step];
  return timeline.segments.map((segment) => {
    if (!now || step < segment.firstStep) return 0;
    if (step > segment.lastStep) return 1;
    const gone = now.startMs + Math.max(0, Math.min(elapsedMs, now.holdMs)) - segment.startMs;
    return Math.max(0, Math.min(1, gone / Math.max(1, segment.endMs - segment.startMs)));
  });
}

/** The piece of the line this photo belongs to. */
export function segmentOf(timeline: PlayTimeline, step: number): number {
  return timeline.segments.findIndex((segment) => step >= segment.firstStep && step <= segment.lastStep);
}

/** The next moment's name, for the forward control. Null on the last moment. */
export function nextMomentTitle(timeline: PlayTimeline, step: number): string | null {
  return timeline.segments[segmentOf(timeline, step) + 1]?.title ?? null;
}

export type PlayState = Readonly<{
  status: "playing" | "paused" | "ended";
  step: number;
  elapsedMs: number;
  /** Paused because the tab went out of sight, so it carries on when the tab is back. */
  hiddenPaused: boolean;
  /** The viewer asked for less motion: it opens paused, and moves only once Play is pressed. */
  reduced: boolean;
}>;

export type PlayAction =
  | Readonly<{ type: "tick"; ms: number }>
  | Readonly<{ type: "toggle" }> | Readonly<{ type: "play" }> | Readonly<{ type: "pause" }>
  /** One photo along, or back: the arrows. */
  | Readonly<{ type: "next" }> | Readonly<{ type: "previous" }>
  /** To the next moment: the forward control. */
  | Readonly<{ type: "nextMoment" }>
  | Readonly<{ type: "hidden" }> | Readonly<{ type: "visible" }>
  | Readonly<{ type: "replay" }>;

/** Nothing is remembered from the last time: it always opens on the first photo. */
export function initialPlayState(reduced: boolean): PlayState {
  return { status: reduced ? "paused" : "playing", step: 0, elapsedMs: 0, hiddenPaused: false, reduced };
}

export function playReducer(timeline: PlayTimeline, state: PlayState, action: PlayAction): PlayState {
  const last = timeline.steps.length - 1;
  if (last < 0) return state.status === "ended" ? state : { ...state, status: "ended", step: 0, elapsedMs: 0, hiddenPaused: false };
  const ended = (): PlayState => ({ ...state, status: "ended", step: last, elapsedMs: timeline.steps[last].holdMs, hiddenPaused: false });
  const at = (step: number): PlayState => ({ ...state, step, elapsedMs: 0 });
  // A photo that is not there cannot be played or stepped from: that is the end, and never an error. Replay still starts again.
  const within = Number.isInteger(state.step) && state.step >= 0 && state.step <= last;
  if (!within && state.status !== "ended" && action.type !== "replay") return ended();

  switch (action.type) {
    case "tick": {
      if (state.status !== "playing" || !(action.ms > 0)) return state;
      let step = state.step;
      let elapsedMs = state.elapsedMs + action.ms;
      while (elapsedMs >= timeline.steps[step].holdMs) {
        if (step === last) return ended();
        elapsedMs -= timeline.steps[step].holdMs;
        step += 1;
      }
      return { ...state, step, elapsedMs };
    }
    case "toggle":
      if (state.status === "ended") return state;
      return { ...state, status: state.status === "playing" ? "paused" : "playing", hiddenPaused: false };
    case "play":
      return state.status === "paused" ? { ...state, status: "playing", hiddenPaused: false } : state;
    case "pause":
      return state.status === "playing" ? { ...state, status: "paused", hiddenPaused: false } : { ...state, hiddenPaused: false };
    case "next":
      if (state.status === "ended") return state;
      return state.step >= last ? ended() : at(state.step + 1);
    case "previous":
      // From the last card, back to the last photo, and it waits there.
      if (state.status === "ended") return { ...state, status: "paused", step: last, elapsedMs: 0 };
      return at(Math.max(0, state.step - 1));
    case "nextMoment": {
      if (state.status === "ended") return state;
      const next = timeline.segments[segmentOf(timeline, state.step) + 1];
      return next ? at(next.firstStep) : ended();
    }
    case "hidden":
      return state.status === "playing" ? { ...state, status: "paused", hiddenPaused: true } : state;
    case "visible":
      return state.status === "paused" && state.hiddenPaused ? { ...state, status: "playing", hiddenPaused: false } : state;
    case "replay":
      return { ...state, status: "playing", step: 0, elapsedMs: 0, hiddenPaused: false };
  }
}
