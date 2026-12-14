import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AUDIENCE_TIMELINE_DTO_VERSION, type AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { buildM4Model } from "./m4-model";
import type { M4Photo } from "./m4-photo-model";
import {
  PLAY_COPY,
  PLAY_FROM,
  initialPlayState,
  nextMomentTitle,
  playMoments,
  playReducer,
  playTimeline,
  privateWords,
  segmentFills,
  type PlayAction,
  type PlayMoment,
  type PlayState,
} from "./m4-play-model";

const shot = (name: string): M4Photo => ({ large: `/${name}-large`, small: `/${name}-small`, width: 1536, height: 1024 });
const moment = (id: string, frames: number, note: string | null = null): PlayMoment => ({ id, title: `Title ${id}`, dateLong: "Saturday 1 August 2026", note, photos: Array.from({ length: frames }, (_, n) => shot(`${id}${n}`)) });

type Row = { id: string; title: string; date: string; note?: string };
function page(rows: readonly Row[], today = "2026-07-16"): AudienceTimelineDto {
  return {
    version: AUDIENCE_TIMELINE_DTO_VERSION, audienceKind: "couple", publicationId: "preview", label: "Rowan & Ivy", lastUpdatedAt: "2026-07-15T10:00:00.000Z", today,
    sections: [{ state: "later", label: "Upcoming", items: rows.map((row) => ({ publicId: row.id, title: row.title, date: row.date, state: "later", ...(row.note ? { presentation: { note: row.note } } : {}) })) }],
    primaryDate: { label: "Wedding day", date: rows.map((row) => row.date).sort().at(-1)! },
  } as AudienceTimelineDto;
}

const rows: Row[] = [
  { id: "day", title: "The wedding day", date: "2027-09-18" },
  { id: "engaged", title: "We got engaged", date: "2025-12-20", note: "He asked in the pub." },
  { id: "dress", title: "The dress", date: "2026-10-24" },
  { id: "venue", title: "Venue booked", date: "2026-03-14" },
  { id: "cake", title: "Cake tasting", date: "2027-06-12" },
];

test("moments: the dates with a photo, in date order, and nothing else", () => {
  const photos = { engaged: [shot("e0"), shot("e1"), shot("e2")], venue: [shot("v0")], dress: [shot("d0"), shot("d1")], day: [shot("w0")], gone: [shot("x")] };
  const moments = playMoments(buildM4Model(page(rows), { viewer: "owner", photos }).marks);
  assert.deepEqual(moments.map((each) => [each.id, each.photos.length]), [["engaged", 3], ["venue", 1], ["dress", 2], ["day", 1]]);
  assert.equal(moments[0].note, "He asked in the pub.");
  assert.equal(moments[0].dateLong, "Saturday 20 December 2025");
  // A date with no photo is not a moment, and a photo with no date on the page is never played.
  assert.ok(!moments.some((each) => each.id === "cake" || each.id === "gone"));
  assert.deepEqual(playMoments(buildM4Model(page(rows), { viewer: "guest" }).marks), []);
  assert.equal(PLAY_FROM, 2);
});

test("the owner's own playing names a private date and says so; the guests' version cannot hold it", () => {
  const photos = { engaged: [shot("e0")], venue: [shot("v0")], dress: [shot("d0"), shot("d1"), shot("d2")], day: [shot("w0")] };
  const privateIds = new Set(["dress"]);
  const owner = playMoments(buildM4Model(page(rows), { viewer: "owner", photos }).marks);
  assert.ok(owner.some((each) => each.title === "The dress"));
  assert.equal(privateWords(owner, privateIds), "1 private date included");
  assert.equal(privateWords(owner, new Set(["dress", "venue"])), "2 private dates included");
  // A private date with no photo is not played, so there is nothing to say.
  assert.equal(privateWords(owner, new Set(["cake"])), null);
  assert.equal(privateWords(owner, new Set()), null);

  // What guests play is made from the guests' page. The owner's photos are handed over whole, and the private ones are still never drawn.
  const guestPage = page(rows.filter((row) => !privateIds.has(row.id)));
  const guestModel = buildM4Model(guestPage, { viewer: "guest", photos });
  const guests = playMoments(guestModel.marks);
  assert.deepEqual(guests.map((each) => each.id), ["engaged", "venue", "day"]);
  const sent = JSON.stringify([guests, playTimeline(guests), guestModel.closing, guestModel.marks]);
  assert.doesNotMatch(sent, /dress|d0-|d1-|d2-/i);
  assert.equal(privateWords(guests, privateIds), null);
});

test("how long each photo is held: the first of a moment a little longer, a note its reading time, never past the cap", () => {
  const short = "Bring a coat.";
  const long = Array.from({ length: 60 }, () => "word").join(" ");
  const timeline = playTimeline([moment("a", 3), moment("b", 1, short), moment("c", 2, long), moment("d", 1, "   ")]);
  assert.deepEqual(timeline.steps.map((step) => step.holdMs), [4800, 4000, 4000, 4800, 9000, 4000, 4800]);
  // Reading time: 1500 and 260 a word, where that is longer than the hold.
  assert.equal(playTimeline([moment("n", 1, Array.from({ length: 20 }, () => "word").join(" "))]).steps[0].holdMs, 1500 + 20 * 260);
  // Each starts where the last one ended.
  timeline.steps.forEach((step, index) => assert.equal(step.startMs, timeline.steps.slice(0, index).reduce((sum, each) => sum + each.holdMs, 0)));
  assert.equal(timeline.totalMs, 35_400);
  assert.equal(timeline.fadeMs, 400);
  assert.deepEqual(timeline.steps.map((step) => [step.moment, step.frame]), [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0], [2, 1], [3, 0]]);
  const own = playTimeline([moment("a", 2)], { holdMs: 1000, firstExtraMs: 100, fadeMs: 50 });
  assert.deepEqual([own.steps.map((step) => step.holdMs), own.fadeMs], [[1100, 1000], 50]);
});

test("the line at the top: one piece for each moment, filling across that moment's photos", () => {
  const timeline = playTimeline([moment("a", 3), moment("b", 1), moment("c", 2)]);
  assert.deepEqual(timeline.segments.map((segment) => [segment.momentId, segment.firstStep, segment.lastStep]), [["a", 0, 2], ["b", 3, 3], ["c", 4, 5]]);
  assert.deepEqual(segmentFills(timeline, 0, 0), [0, 0, 0]);
  const second = segmentFills(timeline, 1, 2000);
  assert.ok(Math.abs(second[0] - (4800 + 2000) / 12_800) < 1e-9);
  assert.deepEqual(second.slice(1), [0, 0]);
  assert.deepEqual(segmentFills(timeline, 3, 2400), [1, 0.5, 0]);
  assert.deepEqual(segmentFills(timeline, 5, 4000), [1, 1, 1]);
  // Never past full, whatever the clock says.
  assert.deepEqual(segmentFills(timeline, 3, 99_999), [1, 1, 0]);
  assert.deepEqual(segmentFills(playTimeline([]), 0, 0), []);
});

test("the way forward is named after the next moment, and has no name on the last", () => {
  const timeline = playTimeline([moment("a", 2), moment("b", 1), moment("c", 1)]);
  assert.deepEqual([0, 1, 2, 3].map((step) => nextMomentTitle(timeline, step)), ["Title b", "Title b", "Title c", null]);
});

const run = (timeline: ReturnType<typeof playTimeline>, from: PlayState, actions: readonly PlayAction[]) => actions.reduce((state, action) => playReducer(timeline, state, action), from);

test("playing: time moves it on, carries over, and ends on the last photo with no loop", () => {
  const timeline = playTimeline([moment("a", 2), moment("b", 1)]);
  const start = initialPlayState(false);
  assert.deepEqual(start, { status: "playing", step: 0, elapsedMs: 0, hiddenPaused: false, reduced: false });
  assert.deepEqual(run(timeline, start, [{ type: "tick", ms: 4799 }]), { ...start, elapsedMs: 4799 });
  assert.deepEqual(run(timeline, start, [{ type: "tick", ms: 4799 }, { type: "tick", ms: 21 }]), { ...start, step: 1, elapsedMs: 20 });
  // One long tick goes through as many photos as it covers.
  assert.deepEqual(run(timeline, start, [{ type: "tick", ms: 4800 + 4000 + 10 }]), { ...start, step: 2, elapsedMs: 10 });
  const end = run(timeline, start, [{ type: "tick", ms: 99_999 }]);
  assert.deepEqual([end.status, end.step, end.elapsedMs], ["ended", 2, 4800]);
  // It stays ended: more time, Space and the forward keys do nothing.
  for (const action of [{ type: "tick", ms: 5000 }, { type: "toggle" }, { type: "play" }, { type: "next" }, { type: "nextMoment" }, { type: "visible" }] as const) assert.equal(playReducer(timeline, end, action), end);
  assert.deepEqual(playReducer(timeline, end, { type: "replay" }), start);
  // Back from the last card is the last photo, waiting.
  assert.deepEqual(playReducer(timeline, end, { type: "previous" }), { ...start, status: "paused", step: 2, elapsedMs: 0 });
});

test("pausing, stepping and the forward control", () => {
  const timeline = playTimeline([moment("a", 2), moment("b", 2), moment("c", 1)]);
  const start = initialPlayState(false);
  const paused = run(timeline, start, [{ type: "tick", ms: 1000 }, { type: "toggle" }]);
  assert.deepEqual([paused.status, paused.elapsedMs], ["paused", 1000]);
  // Paused, time does not move it.
  assert.equal(playReducer(timeline, paused, { type: "tick", ms: 60_000 }), paused);
  assert.equal(run(timeline, paused, [{ type: "toggle" }]).status, "playing");
  assert.equal(run(timeline, paused, [{ type: "play" }]).status, "playing");
  assert.equal(run(timeline, start, [{ type: "pause" }]).status, "paused");
  // The arrows go one photo, start it afresh, and keep it paused or playing as it was.
  assert.deepEqual(run(timeline, paused, [{ type: "next" }]), { ...paused, step: 1, elapsedMs: 0 });
  assert.deepEqual(run(timeline, start, [{ type: "tick", ms: 900 }, { type: "next" }, { type: "next" }]), { ...start, step: 2, elapsedMs: 0 });
  assert.deepEqual(run(timeline, start, [{ type: "tick", ms: 900 }, { type: "previous" }]), start);
  assert.deepEqual(run(timeline, start, [{ type: "next" }, { type: "tick", ms: 900 }, { type: "previous" }]), start);
  // The forward control goes to the next moment's first photo, and past the last moment it ends.
  assert.equal(run(timeline, start, [{ type: "nextMoment" }]).step, 2);
  assert.equal(run(timeline, start, [{ type: "next" }, { type: "nextMoment" }]).step, 2);
  assert.equal(run(timeline, start, [{ type: "nextMoment" }, { type: "nextMoment" }]).step, 4);
  assert.equal(run(timeline, start, [{ type: "nextMoment" }, { type: "nextMoment" }, { type: "nextMoment" }]).status, "ended");
  assert.equal(run(timeline, start, [{ type: "next" }, { type: "next" }, { type: "next" }, { type: "next" }, { type: "next" }]).status, "ended");
});

test("out of sight it waits, and carries on only if that was why it stopped", () => {
  const timeline = playTimeline([moment("a", 2), moment("b", 1)]);
  const start = initialPlayState(false);
  const hidden = run(timeline, start, [{ type: "tick", ms: 500 }, { type: "hidden" }]);
  assert.deepEqual([hidden.status, hidden.hiddenPaused, hidden.elapsedMs], ["paused", true, 500]);
  assert.equal(playReducer(timeline, hidden, { type: "tick", ms: 60_000 }), hidden);
  assert.deepEqual(run(timeline, hidden, [{ type: "visible" }]), { ...start, elapsedMs: 500 });
  // Paused by hand, it stays paused when the tab comes back.
  const byHand = run(timeline, start, [{ type: "pause" }, { type: "hidden" }, { type: "visible" }]);
  assert.deepEqual([byHand.status, byHand.hiddenPaused], ["paused", false]);
  // Hidden, then paused or started by hand: coming back changes nothing more.
  assert.equal(run(timeline, hidden, [{ type: "pause" }, { type: "visible" }]).status, "paused");
  assert.equal(run(timeline, hidden, [{ type: "toggle" }, { type: "visible" }]).status, "playing");
});

test("less motion: it opens paused and never moves by itself until Play is pressed", () => {
  const timeline = playTimeline([moment("a", 2), moment("b", 1)]);
  const start = initialPlayState(true);
  assert.deepEqual(start, { status: "paused", step: 0, elapsedMs: 0, hiddenPaused: false, reduced: true });
  assert.equal(run(timeline, start, [{ type: "tick", ms: 60_000 }, { type: "visible" }, { type: "hidden" }, { type: "visible" }, { type: "tick", ms: 60_000 }]), start);
  // The arrows still step, and it is still paused.
  assert.deepEqual(run(timeline, start, [{ type: "next" }]), { ...start, step: 1 });
  assert.equal(run(timeline, start, [{ type: "play" }, { type: "tick", ms: 5000 }]).step, 1);
});

test("one moment, one photo, and none", () => {
  const one = playTimeline([moment("a", 1)]);
  assert.deepEqual([one.steps.length, one.segments.length, nextMomentTitle(one, 0)], [1, 1, null]);
  assert.equal(run(one, initialPlayState(false), [{ type: "nextMoment" }]).status, "ended");
  assert.deepEqual(run(one, initialPlayState(false), [{ type: "tick", ms: 9000 }, { type: "replay" }]), initialPlayState(false));
  const none = playTimeline([]);
  assert.equal(none.totalMs, 0);
  assert.equal(playReducer(none, initialPlayState(false), { type: "tick", ms: 16 }).status, "ended");
});

test("a step that is not there is the end, never an error: the photos changed under a playing", () => {
  const long = playTimeline([moment("a", 3), moment("b", 3)]);
  const short = playTimeline([moment("a", 1), moment("b", 1)]);
  const every: readonly PlayAction[] = [{ type: "tick", ms: 16 }, { type: "tick", ms: 99_999 }, { type: "toggle" }, { type: "play" }, { type: "pause" }, { type: "next" }, { type: "previous" }, { type: "nextMoment" }, { type: "hidden" }, { type: "visible" }];
  // Playing or paused on the fifth photo of a line that now has two.
  for (const status of ["playing", "paused"] as const) {
    const lost: PlayState = { ...run(long, initialPlayState(false), [{ type: "next" }, { type: "next" }, { type: "next" }, { type: "next" }]), status };
    assert.equal(lost.step, 4);
    for (const action of every) {
      const next = playReducer(short, lost, action);
      assert.deepEqual([next.status, next.step, next.elapsedMs, next.hiddenPaused], ["ended", 1, short.steps[1].holdMs, false], `${status} ${action.type}`);
      assert.deepEqual(segmentFills(short, next.step, next.elapsedMs), [1, 1]);
    }
    // Replay still starts again, on a photo that is there.
    assert.deepEqual(playReducer(short, lost, { type: "replay" }), initialPlayState(false));
  }
  // A step below the first, or one that is not a whole number, is no photo either.
  for (const step of [-1, 0.5, Number.NaN]) assert.equal(playReducer(short, { ...initialPlayState(false), step }, { type: "tick", ms: 16 }).status, "ended", String(step));
  // Ended on the longer line: it stays ended, back is the last photo that is there, and Replay starts again.
  const over: PlayState = { ...initialPlayState(false), status: "ended", step: 5, elapsedMs: 4000 };
  for (const action of [{ type: "tick", ms: 16 }, { type: "toggle" }, { type: "next" }, { type: "nextMoment" }] as const) assert.equal(playReducer(short, over, action), over);
  assert.deepEqual(playReducer(short, over, { type: "previous" }), { ...over, status: "paused", step: 1, elapsedMs: 0 });
  assert.deepEqual(playReducer(short, over, { type: "replay" }), initialPlayState(false));
  // A step that is there is untouched by any of this.
  assert.deepEqual(run(short, initialPlayState(false), [{ type: "tick", ms: 100 }]), { ...initialPlayState(false), elapsedMs: 100 });
});

test("the words: plain, sentence case, dates and moments, never milestones", () => {
  assert.equal(PLAY_COPY.playAll(8), "Play all 8 moments");
  assert.equal(PLAY_COPY.guestView, "Play guest view");
  assert.deepEqual([PLAY_COPY.replay, PLAY_COPY.back], ["Replay", "Back to timeline"]);
  const said = [...Object.values(PLAY_COPY).map((value) => (typeof value === "function" ? value(3) : value)), privateWords([{ id: "a" }], new Set(["a"]))!];
  for (const words of said) { assert.doesNotMatch(words, /!|milestone/i, words); assert.match(words, /^[A-Z0-9]/, words); assert.doesNotMatch(words.slice(1), /\b[A-Z][a-z]/, words); }
  // The viewer plays once, without sound, in the one dark dialog, and waits when asked for less motion.
  const viewer = readFileSync(new URL("./m4-photo-viewer.tsx", import.meta.url), "utf8");
  const play = viewer.slice(viewer.indexOf("export function PlayAllViewer"));
  assert.doesNotMatch(play, /<audio|<video|new Audio|\bloop\b|localStorage|sessionStorage/);
  assert.equal(play.match(/<dialog/g)?.length, 1);
  assert.match(play, /initialPlayState\(typeof window !== "undefined" && still\(\)\)/);
  assert.match(play, /visibilitychange/);
  assert.match(play, /if \(ready\.current\) send\(\{ type: "tick"/);
  assert.match(play, /onBroken=\{\(\) => send\(\{ type: "next" \}\)\}/);
});
