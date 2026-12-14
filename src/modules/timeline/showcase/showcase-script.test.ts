import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BOW_CAP_PX, DESKTOP_SCRIPT, EASES, PEEK_FULL_CYCLE_MS, PEEK_SECOND_PHOTO_MS, PHONE_SCRIPT, PRESS, SHOWCASE_DAYS,
  actsBetween, arcPoint, bezier, createClock, ease, entranceAt, momentOf, pointerAt, scriptFor, scriptProblems, targetsOf, veilAt,
  type Cue, type Script,
} from "./showcase-script";

const scripts = [DESKTOP_SCRIPT, PHONE_SCRIPT];
const cuesOf = <K extends Cue["do"]>(script: Script, kind: K) => script.cues.filter((cue): cue is Extract<Cue, { do: K }> => cue.do === kind);

test("both scripts hold to their own rules", () => {
  for (const script of scripts) assert.deepEqual(scriptProblems(script), [], script.name);
});

test("the rules catch a script that has come apart", () => {
  const broken = (change: (cues: Cue[]) => Cue[]): string[] => scriptProblems({ ...DESKTOP_SCRIPT, cues: change([...DESKTOP_SCRIPT.cues]) });
  // A press on something the pointer is not resting on.
  assert.match(broken((cues) => cues.map((cue) => (cue.do === "press" && cue.on === "viewer:outside" ? { ...cue, on: "viewer:next" as const } : cue))).join("\n"), /rests on viewer:outside, not viewer:next/);
  // A move that sets off before the last has landed.
  assert.match(broken((cues) => cues.map((cue) => (cue.do === "move" && cue.to === "mark:1" ? { ...cue, at: 2000 } : cue))).join("\n"), /out of order|before it has landed/);
  // A mark let down before its second photo could be seen.
  assert.match(broken((cues) => cues.map((cue) => (cue.do === "peek" && cue.mark === 3 ? { ...cue, at: cue.at + 900 } : cue))).join("\n"), /before its second photo is up/);
  // The wedding day pressed after its cover has given way.
  assert.match(broken((cues) => cues.map((cue) => (cue.do === "peek" && cue.mark === 6 ? { ...cue, at: cue.at - 400 } : cue))).join("\n"), /no longer the cover/);
  // No veil at the end: the loop would cut.
  assert.match(broken((cues) => cues.slice(0, -1)).join("\n"), /the loop has a seam/);
  // The days never go back.
  assert.match(broken((cues) => cues.map((cue) => (cue.do === "day" && cue.day === "after" ? { ...cue, day: "wedding" as const } : cue))).join("\n"), /the days go forward/);
});

test("the laptop's beats: arrive, the first date's three photos, along the line quickening, the day turns, the viewer, the day after, stillness, Play all", () => {
  const script = DESKTOP_SCRIPT;
  const peeks = cuesOf(script, "peek");
  const up = peeks.filter((cue) => cue.mark !== null);
  assert.deepEqual(up.map((cue) => cue.mark), [0, 1, 2, 3, 4, 5, 6], "every date on the line, left to right");

  // The first date is held up for its whole cycle, cover to cover.
  const down = (mark: number) => peeks[peeks.indexOf(up[mark]) + 1];
  assert.ok(down(0).at - up[0].at >= PEEK_FULL_CYCLE_MS, "the first photo held up shows all three and comes back to the cover");

  // Along the line each stop is shorter than the last, each hop quicker, and none too short for a second photo.
  const stops = [1, 2, 3, 4, 5].map((mark) => down(mark).at - up[mark].at);
  for (let i = 1; i < stops.length; i += 1) assert.ok(stops[i] < stops[i - 1], `stop ${i + 1} is shorter than stop ${i}`);
  assert.ok(Math.min(...stops) >= PEEK_SECOND_PHOTO_MS + 100, "every stop shows its second photo");
  const hops = cuesOf(script, "move").filter((cue) => /^mark:[1-5]$/.test(cue.to)).map((cue) => cue.ms);
  for (let i = 1; i < hops.length; i += 1) assert.ok(hops[i] < hops[i - 1], `hop ${i + 1} is quicker than hop ${i}`);

  // The day turns under a pointer that is not moving, with a fade.
  const [wedding, after] = cuesOf(script, "day");
  assert.equal(wedding.day, "wedding");
  assert.equal(wedding.fadeMs, 400);
  const still = pointerAt(script, wedding.at)!;
  assert.equal(still.to, "mark:6");
  assert.equal(still.along, 1);
  assert.deepEqual(pointerAt(script, wedding.at + wedding.fadeMs), still);

  // The viewer: opened from the wedding day, on twice with the real control, back twice, and put down.
  assert.deepEqual(cuesOf(script, "press").map((cue) => cue.on), ["mark:6", "viewer:next", "viewer:next", "viewer:back", "viewer:back", "viewer:outside"]);
  // The page becomes the day after only while the viewer is over it, and as a cut.
  const presses = cuesOf(script, "press");
  assert.equal(after.day, "after");
  assert.equal(after.fadeMs, 0);
  assert.ok(after.at > presses[0].at + 600 && after.at < presses.at(-1)!.at);

  // Then two full seconds where nothing of the script's moves or acts.
  const putDown = presses.at(-1)!.at;
  const hide = cuesOf(script, "hide")[0];
  const back = cuesOf(script, "show").at(-1)!;
  assert.ok(back.at - (hide.at + hide.ms) >= 2000, "two seconds with no pointer");
  assert.deepEqual(actsBetween(script, putDown, back.at), []);
  for (let t = hide.at + hide.ms; t < back.at; t += 50) assert.equal(pointerAt(script, t)?.opacity ?? 0, 0);

  // It ends resting on Play all, which shows it.
  assert.equal(pointerAt(script, script.durationMs - 1)?.to, "play:all");
  assert.equal(cuesOf(script, "hover").at(-1)?.on, "play:all");
  assert.ok(script.durationMs >= 22000 && script.durationMs <= 28000, "about 24 seconds, give or take the product's own timings");
});

test("the phone's script has no pointer and no hover: it taps Play all, lets it run, taps Close", () => {
  const script = PHONE_SCRIPT;
  assert.equal(script.pointer, "touch");
  assert.deepEqual(script.cues.filter((cue) => ["show", "hide", "move", "peek", "hover", "press"].includes(cue.do)), []);
  const [open, shut] = cuesOf(script, "tap");
  assert.deepEqual([open.on, shut.on], ["play:all", "play:shut"]);
  // The player holds its first photo 4.8s and the next ones 4s: the fourth is up before it is closed.
  assert.ok(shut.at - open.at >= 4800 + 4000 + 4000 + 400);
  const [after] = cuesOf(script, "day");
  assert.ok(after.day === "after" && after.fadeMs === 0 && after.at > open.at + 1000 && after.at < shut.at);
  // A touch is in sight only around its tap.
  assert.equal(pointerAt(script, open.at - 1000), null);
  assert.ok(pointerAt(script, open.at)!.opacity > 0.99);
  assert.equal(pointerAt(script, open.at + 1000), null);
  assert.equal(scriptFor(699).name, "phone");
  assert.equal(scriptFor(700).name, "desktop");
});

test("everything drawn is a function of the clock alone", () => {
  for (const script of scripts) {
    for (let t = 0; t <= script.durationMs; t += 137) {
      assert.deepEqual(pointerAt(script, t), pointerAt(script, t));
      assert.equal(veilAt(script, t), veilAt(script, t));
      assert.equal(entranceAt(script, t), entranceAt(script, t));
    }
  }
  // And nothing in the script or the page that plays it asks what time it is.
  for (const file of ["showcase-script.ts", "timeline-showcase.tsx"]) {
    const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /Date\.now|new Date\(|setInterval\(/, file);
  }
  const page = readFileSync(new URL("./timeline-showcase.tsx", import.meta.url), "utf8");
  // One timer only, and only when playing up to a moment: the wait for the product's own close.
  assert.equal(page.match(/setTimeout\(/g)?.length, 1);
});

test("the loop has no seam: it starts and ends under the veil, with the pointer gone at the start", () => {
  for (const script of scripts) {
    assert.equal(veilAt(script, 0), 1);
    assert.equal(veilAt(script, script.durationMs), 1);
    assert.equal(veilAt(script, 1000), 0);
    assert.equal(veilAt(script, script.durationMs - 500), 0);
    assert.equal(pointerAt(script, 0), null);
    // The veil moves one way at a time and never jumps.
    let before = veilAt(script, 0);
    for (let t = 1; t <= script.durationMs; t += 16) {
      const now = veilAt(script, t);
      assert.ok(Math.abs(now - before) < 0.12, `${script.name} veil at ${t}ms`);
      before = now;
    }
  }
});

test("the count runs from nothing to all of it while the page arrives, then is the page's own again", () => {
  const enter = cuesOf(DESKTOP_SCRIPT, "enter")[0];
  assert.equal(entranceAt(DESKTOP_SCRIPT, 0), 0);
  assert.equal(entranceAt(DESKTOP_SCRIPT, enter.countFrom), 0);
  assert.equal(entranceAt(DESKTOP_SCRIPT, enter.countFrom + enter.countMs), 1);
  assert.equal(entranceAt(DESKTOP_SCRIPT, enter.ms), null);
  let before = 0;
  for (let t = 0; t < enter.ms; t += 16) {
    const now = entranceAt(DESKTOP_SCRIPT, t)!;
    assert.ok(now >= before);
    before = now;
  }
});

test("acts happen once, in order, and the first frame takes those at zero", () => {
  for (const script of scripts) {
    const all = actsBetween(script, -1, script.durationMs);
    assert.equal(all[0].do, "enter");
    const stepped: unknown[] = [];
    let last = -1;
    for (let t = 0; t <= script.durationMs + 17; t += 1000 / 60) { stepped.push(...actsBetween(script, last, t)); last = t; }
    assert.deepEqual(stepped, all);
    assert.deepEqual(actsBetween(script, 5000, 5000), []);
  }
});

test("the pointer's path: on an arc, never a straight line at a steady pace, and exact at both ends", () => {
  const a = { x: 100, y: 500 };
  const b = { x: 900, y: 300 };
  assert.deepEqual(arcPoint(a, b, 0), a);
  const end = arcPoint(a, b, 1);
  assert.ok(Math.abs(end.x - b.x) < 1e-9 && Math.abs(end.y - b.y) < 1e-9);
  // Half way it stands off the straight line, by no more than the cap, and above it on the way right.
  const mid = arcPoint(a, b, 0.5, 0.1);
  const straight = { x: 500, y: 400 };
  const off = Math.hypot(mid.x - straight.x, mid.y - straight.y);
  assert.ok(off > 20 && off <= BOW_CAP_PX + 1e-9);
  assert.ok(mid.y < straight.y);
  // On the way back it bows the other way.
  assert.ok(arcPoint(b, a, 0.5, 0.1).y > straight.y);
  // A short hop bows in proportion.
  const hop = arcPoint({ x: 0, y: 0 }, { x: 100, y: 0 }, 0.5, 0.08);
  assert.ok(Math.abs(hop.y + 8) < 1e-9);
  // Going nowhere is being there.
  assert.deepEqual(arcPoint(a, a, 0.3), a);

  // Every move in the script is eased: its speed is not constant, and it starts and lands gently.
  for (const move of cuesOf(DESKTOP_SCRIPT, "move")) {
    const along = (ms: number) => pointerAt(DESKTOP_SCRIPT, move.at + ms)!.along;
    assert.equal(along(0), 0);
    assert.equal(along(move.ms), 1);
    const first = along(move.ms * 0.1) - along(0);
    const middle = along(move.ms * 0.55) - along(move.ms * 0.45);
    const lastTenth = along(move.ms) - along(move.ms * 0.9);
    assert.ok(middle > first * 1.5 && middle > lastTenth * 1.5, `the move to ${move.to} is eased`);
    let before = 0;
    for (let ms = 0; ms <= move.ms; ms += 8) { const now = along(ms); assert.ok(now >= before - 1e-9); before = now; }
  }
  for (const [name, [x1, y1, x2, y2]] of Object.entries(EASES)) assert.ok(!(x1 === y1 && x2 === y2), `${name} is not linear`);
});

test("a press dips before its click and comes back after it", () => {
  const press = cuesOf(DESKTOP_SCRIPT, "press")[0];
  assert.equal(pointerAt(DESKTOP_SCRIPT, press.at - PRESS.leadMs - 1)!.scale, 1);
  assert.ok(Math.abs(pointerAt(DESKTOP_SCRIPT, press.at)!.scale - (1 - PRESS.depth)) < 1e-6);
  assert.equal(pointerAt(DESKTOP_SCRIPT, press.at + PRESS.tailMs + 1)!.scale, 1);
  const half = pointerAt(DESKTOP_SCRIPT, press.at - PRESS.leadMs / 2)!.scale;
  assert.ok(half < 1 && half > 1 - PRESS.depth);
});

test("easing: a cubic bezier by time", () => {
  assert.equal(bezier(0.3, 0, 0.2, 1, 0), 0);
  assert.equal(bezier(0.3, 0, 0.2, 1, 1), 1);
  assert.ok(Math.abs(bezier(0.25, 0.25, 0.75, 0.75, 0.37) - 0.37) < 1e-4, "control points on the diagonal are linear");
  assert.ok(Math.abs(ease("fade", 0.5) - 0.5) < 1e-4, "a symmetric curve is half way at half time");
  assert.ok(ease("glide", 0.5) > 0.5, "glide lands softly: it is past half way at half time");
});

test("the clock: given its time, it plays, holds, seeks and comes round", () => {
  let now = 1000;
  const clock = createClock(() => now, 10_000);
  assert.deepEqual(clock.read(), { ms: 0, laps: 0 });
  now += 500;
  assert.deepEqual(clock.read(), { ms: 0, laps: 0 }, "held until it is played");
  clock.play();
  assert.equal(clock.playing, true);
  now += 2500;
  assert.deepEqual(clock.read(), { ms: 2500, laps: 0 });
  clock.pause();
  now += 9000;
  assert.deepEqual(clock.read(), { ms: 2500, laps: 0 }, "time out of sight is not counted");
  clock.play();
  clock.play();
  now += 100;
  assert.equal(clock.read().ms, 2600);
  clock.seek(9900);
  assert.equal(clock.playing, true);
  now += 150;
  assert.deepEqual(clock.read(), { ms: 50, laps: 1 }, "past the end it is back at the start, and says so once");
  now += 10;
  assert.deepEqual(clock.read(), { ms: 60, laps: 0 });
  clock.pause();
  clock.seek(4000);
  assert.deepEqual(clock.read(), { ms: 4000, laps: 0 });
  clock.seek(-5);
  assert.equal(clock.read().ms, 0);
});

test("?t= is a moment inside the script, or nothing", () => {
  assert.equal(momentOf("1500", 27100), 1500);
  assert.equal(momentOf("0", 27100), 0);
  assert.equal(momentOf("16.67", 27100), 16.67);
  assert.equal(momentOf("99999", 27100), 27100);
  for (const not of [undefined, null, "", "abc", "-5", "1e3", "12px"]) assert.equal(momentOf(not, 27100), null);
});

test("the script names only places the page can find", () => {
  assert.deepEqual(targetsOf(DESKTOP_SCRIPT).sort(), ["mark:0", "mark:1", "mark:2", "mark:3", "mark:4", "mark:5", "mark:6", "play:all", "rest:play", "rest:start", "viewer:back", "viewer:next", "viewer:outside"]);
  assert.deepEqual(targetsOf(PHONE_SCRIPT).sort(), ["play:all", "play:shut"]);
  assert.deepEqual(SHOWCASE_DAYS, { planning: "2026-07-16", wedding: "2027-09-18", after: "2027-09-19" });
});
