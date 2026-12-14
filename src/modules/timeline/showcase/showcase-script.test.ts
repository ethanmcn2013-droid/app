import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BOW_CAP_PX, DESKTOP_SCRIPT, EASES, PEEK_COVER_UNTIL_MS, PEEK_FULL_CYCLE_MS, PEEK_HANDS_OVER_MS, PEEK_SECOND_PHOTO_MS, PHONE_SCRIPT, PRESS, SHOWCASE_DAYS, TOUCH,
  actsBetween, arcPoint, bezier, createClock, daysGoneAt, ease, entranceAt, momentOf, pointerAt, scriptFor, scriptProblems, targetsOf, turnAt, veilAt, wordsAt,
  type Cue, type Script,
} from "./showcase-script";

const scripts = [DESKTOP_SCRIPT, PHONE_SCRIPT];
const cuesOf = <K extends Cue["do"]>(script: Script, kind: K) => script.cues.filter((cue): cue is Extract<Cue, { do: K }> => cue.do === kind);

test("both scripts hold to their own rules", () => {
  for (const script of scripts) assert.deepEqual(scriptProblems(script), [], script.name);
});

test("the rules catch a script that has come apart", () => {
  const broken = (change: (cues: Cue[]) => Cue[]): string[] => scriptProblems({ ...DESKTOP_SCRIPT, cues: change([...DESKTOP_SCRIPT.cues]) });
  const said = (change: (cues: Cue[]) => Cue[]) => broken(change).join("\n");
  // A press on something the pointer is not resting on.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "press" && cue.on === "viewer:outside" ? { ...cue, on: "viewer:next" as const } : cue))), /rests on viewer:outside, not viewer:next/);
  // A move that sets off before the last has landed.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "move" && cue.to === "mark:1" ? { ...cue, at: 3100 } : cue))), /out of order|before it has landed/);
  // A mark let down part-way into its second photo.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "peek" && cue.mark === 4 ? { ...cue, at: cue.at + 600 } : cue))), /part-way into its second photo/);
  // A photo left up long after the next has come.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "drop" && cue.mark === 0 ? { ...cue, at: cue.at + 300 } : cue))), /stays up 410ms after the next is held up/);
  // The wedding day pressed while its second or third photo is the one held up.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "peek" && cue.mark === 6 ? { ...cue, at: cue.at + 1500 } : cue))), /not its cover just now/);
  // No veil at the end: the loop would cut.
  assert.match(said((cues) => cues.slice(0, -1)), /the loop has a seam/);
  // The days never go back.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "day" && cue.day === "after" ? { ...cue, day: "wedding" as const } : cue))), /the days go forward/);
  // The count still running as the day turns, and a day turned in sight by a cut.
  assert.match(said((cues) => cues.map((cue) => (cue.do === "count" ? { ...cue, ms: 1200 } : cue))), /still running as the day turns/);
  assert.match(said((cues) => cues.map((cue) => (cue.do === "day" && cue.day === "wedding" ? { ...cue, out: 0, in: 0, lag: 0 } : cue))), /a cut in plain sight/);
  // The page changed behind the viewer while its words can still be read: "Today" would become "Yesterday".
  assert.match(said((cues) => cues.filter((cue) => cue.do !== "hush")), /the viewer's words would change in sight/);
  assert.match(said((cues) => cues.filter((cue) => cue.do !== "hush")), /still up as the photo is put down/);
});

test("the laptop's beats: read, a quick pass, one date in full, quickening, the day turns, the viewer, the day after, stillness, send it", () => {
  const script = DESKTOP_SCRIPT;
  const up = cuesOf(script, "peek");
  const down = cuesOf(script, "drop");
  assert.deepEqual(up.map((cue) => cue.mark), [0, 1, 2, 3, 4, 5, 6], "every date on the line, left to right");
  assert.deepEqual(down.map((cue) => cue.mark), [0, 1, 2, 3, 4, 5, 6]);
  const held = (mark: number) => down[mark].at - up[mark].at;

  // The page as it arrived is left alone until about three seconds: no pointer over anything.
  const enter = cuesOf(script, "enter")[0];
  const firstMove = cuesOf(script, "move")[0];
  assert.ok(firstMove.at >= 2900 && firstMove.at <= 3200);
  assert.equal(firstMove.to, "mark:0");
  for (let t = enter.ms; t < firstMove.at; t += 50) assert.ok((pointerAt(script, t)?.to ?? "rest:start") === "rest:start");
  assert.deepEqual(actsBetween(script, 0, firstMove.at), []);

  // A pass over the first three: the cover only, 650 to 750ms each.
  for (const mark of [0, 1, 2]) {
    const until = up[mark + 1].at - up[mark].at;
    assert.ok(until >= 650 && until <= 750, `mark ${mark} is passed in ${until}ms`);
    assert.ok(held(mark) < PEEK_COVER_UNTIL_MS, "and never reaches its second photo");
  }
  // "Invitations sent" shows all three and comes back to the cover.
  assert.ok(held(3) >= PEEK_FULL_CYCLE_MS);
  // Then two that show their second photo whole, the second stop shorter than the first.
  assert.ok(held(4) >= PEEK_SECOND_PHOTO_MS + 200 && held(5) >= PEEK_SECOND_PHOTO_MS + 200);
  assert.ok(held(5) < held(4) - 100, "the quickening can be seen");

  // No gap anywhere along the line: the next photo is up about three fifths of the way through the hop, and the last goes just after.
  const hops = cuesOf(script, "move").filter((cue) => /^mark:[1-6]$/.test(cue.to));
  hops.forEach((hop, i) => {
    const share = (up[i + 1].at - hop.at) / hop.ms;
    assert.ok(share >= 0.55 && share <= 0.65, `the photo over mark ${i + 1} is up ${Math.round(share * 100)}% of the way there`);
    assert.equal(down[i].at - up[i + 1].at, PEEK_HANDS_OVER_MS);
  });

  // The days go by under a pointer at rest on the wedding day: the count runs down for about a second, then the page fades through.
  const count = cuesOf(script, "count")[0];
  const [wedding, after] = cuesOf(script, "day");
  assert.ok(count.ms >= 900 && count.ms <= 1100);
  assert.equal(wedding.day, "wedding");
  assert.deepEqual([wedding.out, wedding.in, wedding.lag], [160, 240, 80]);
  assert.equal(count.at + count.ms, wedding.at - wedding.out, "the fade begins as the count lands");
  const still = pointerAt(script, count.at)!;
  assert.equal(still.to, "mark:6");
  assert.equal(still.along, 1);
  assert.deepEqual(pointerAt(script, wedding.at + wedding.lag + wedding.in), still);
  assert.ok(up[6].at < count.at && down[6].at > wedding.at, "its photo is held up throughout");

  // The viewer: opened from the wedding day once its cover is back, on once, held, back once, and put down.
  const presses = cuesOf(script, "press");
  assert.deepEqual(presses.map((cue) => cue.on), ["mark:6", "viewer:next", "viewer:back", "viewer:outside", "share"]);
  assert.ok(presses[0].at - up[6].at >= PEEK_FULL_CYCLE_MS);
  const second = presses[2].at - presses[1].at;
  assert.ok(second >= 1500 && second <= 1750, `the second photo is held ${second}ms`);

  // The words go, then the page becomes the day after as a cut behind the dark, then the photo is put down.
  const hush = cuesOf(script, "hush")[0];
  assert.equal(hush.ms, 120);
  assert.equal(after.day, "after");
  assert.equal(after.out + after.in + after.lag, 0);
  assert.ok(after.at >= hush.at + hush.ms && after.at < presses[3].at);
  for (let t = presses[0].at; t < hush.at; t += 50) assert.equal(wordsAt(script, t), 1);
  assert.equal(wordsAt(script, after.at), 0);

  // Then a second and a half where nothing of the script's moves or acts.
  const putDown = presses[3].at + 240;
  const [, back] = cuesOf(script, "show");
  const [gone, atEnd] = cuesOf(script, "hide");
  assert.ok(back.at - putDown >= 1500, "a second and a half of the day after, still");
  assert.deepEqual(actsBetween(script, presses[3].at, back.at), []);
  for (let t = gone.at + gone.ms; t < back.at; t += 50) assert.equal(pointerAt(script, t)?.opacity ?? 0, 0);

  // It ends on "send it": Share is pressed, held about 1.2s, and the pointer goes with the veil. Play all is never gone to.
  const veil = cuesOf(script, "veil").at(-1)!;
  assert.equal(back.on, "rest:share");
  assert.equal(pointerAt(script, presses[4].at)?.to, "share");
  assert.ok(veil.at - presses[4].at >= 1100 && veil.at - presses[4].at <= 1300);
  assert.deepEqual([atEnd.at, atEnd.ms], [veil.at, veil.ms]);
  assert.ok(!targetsOf(script).includes("play:all"));
  assert.ok(script.durationMs <= 26000, "no longer than about 26 seconds");
});

test("the phone's script has no pointer and no hover: it taps Play all, taps on through all seven moments, holds the day, taps Close", () => {
  const script = PHONE_SCRIPT;
  assert.equal(script.pointer, "touch");
  assert.deepEqual(script.cues.filter((cue) => ["show", "hide", "move", "peek", "drop", "hover", "press", "count", "hush"].includes(cue.do)), []);
  const taps = cuesOf(script, "tap");
  assert.deepEqual(taps.map((cue) => cue.on), ["play:all", "play:next", "play:next", "play:next", "play:next", "play:next", "play:next", "play:shut"]);
  // Seven moments, six taps on: each is up about a second and a half.
  for (let i = 1; i < 7; i += 1) {
    const gap = taps[i].at - taps[i - 1].at;
    assert.ok(gap >= 1300 && gap <= 1900, `moment ${i} is up ${gap}ms`);
  }
  // The wedding day fades in over 400ms and is held about 1.8s; the day after is then left on show about a second and a half.
  const day = taps[7].at - taps[6].at - 400;
  assert.ok(day >= 1700 && day <= 2000);
  const veil = cuesOf(script, "veil").at(-1)!;
  assert.ok(veil.at - (taps[7].at + 160) >= 1500);
  assert.ok(script.durationMs >= 17500 && script.durationMs <= 20000);
  const [after] = cuesOf(script, "day");
  assert.ok(after.day === "after" && after.out + after.in === 0 && after.at > taps[0].at + 600 && after.at < taps[7].at);
  // A touch is in sight only around its tap, and every tap has one.
  assert.equal(pointerAt(script, taps[0].at - 1000), null);
  for (const tap of taps) {
    assert.ok(pointerAt(script, tap.at)!.opacity > 0.99);
    assert.equal(pointerAt(script, tap.at)!.to, tap.on);
    assert.equal(pointerAt(script, tap.at + TOUCH.tailMs + 1), null);
  }
  assert.equal(scriptFor(699).name, "phone");
  assert.equal(scriptFor(700).name, "desktop");
});

test("the day turns as a fade through: the old is gone before the new comes, the count first, and nothing is ever doubled", () => {
  const script = DESKTOP_SCRIPT;
  const wedding = cuesOf(script, "day")[0];
  assert.deepEqual(turnAt(script, wedding.at - wedding.out - 1), { hero: 1, lower: 1 });
  assert.deepEqual(turnAt(script, wedding.at), { hero: 0, lower: 0 }, "at the moment the page changes, what differs is not in sight");
  assert.equal(turnAt(script, wedding.at + wedding.lag).lower, 0);
  assert.ok(turnAt(script, wedding.at + wedding.lag).hero > 0, "the count comes first");
  assert.equal(turnAt(script, wedding.at + wedding.in).hero, 1);
  assert.ok(turnAt(script, wedding.at + wedding.in).lower < 1);
  assert.deepEqual(turnAt(script, wedding.at + wedding.lag + wedding.in), { hero: 1, lower: 1 });
  // Down, then up, and never a jump.
  let before = 1;
  for (let t = wedding.at - wedding.out; t <= wedding.at + wedding.lag + wedding.in; t += 8) {
    const now = turnAt(script, t).hero;
    assert.ok(t <= wedding.at ? now <= before : now >= before);
    assert.ok(Math.abs(now - before) < 0.12);
    before = now;
  }
  // A cut (the day after, behind the viewer) fades nothing.
  const after = cuesOf(script, "day")[1];
  assert.deepEqual(turnAt(script, after.at), { hero: 1, lower: 1 });
});

test("the count runs down to nothing by the motion it arrived with, and the line goes along with it", () => {
  const script = DESKTOP_SCRIPT;
  const enter = cuesOf(script, "enter")[0];
  const count = cuesOf(script, "count")[0];
  const wedding = cuesOf(script, "day")[0];
  // Whole from the arrival until the days go by: the page's arrival is not played twice.
  for (let t = enter.countFrom + enter.countMs; t < count.at; t += 100) assert.equal(entranceAt(script, t), 1);
  assert.equal(daysGoneAt(script, count.at - 1), null);
  // What the page shows of 429 is 429 x its own ease of what it is given: the mirror of the arrival, quick first and settling on 0.
  const pageEase = (x: number) => bezier(0.2, 0.8, 0.2, 1, x);
  const shown = (t: number) => Math.round(429 * pageEase(entranceAt(script, t)!));
  assert.equal(shown(count.at), 429);
  assert.equal(shown(count.at + count.ms), 0);
  assert.equal(shown(wedding.at - 1), 0);
  let before = 429;
  for (let ms = 0; ms <= count.ms; ms += 16) {
    const now = shown(count.at + ms);
    assert.ok(now <= before, "it only goes down");
    assert.ok(Math.abs(now - Math.round(429 * (1 - pageEase(ms / count.ms)))) <= 1, "by the arrival's own curve");
    before = now;
  }
  assert.ok(shown(count.at + count.ms * 0.25) < 429 * 0.4, "most of it goes in the first quarter");
  assert.equal(daysGoneAt(script, count.at + count.ms), 1);
  // Once the day has turned, the page says it for itself.
  assert.equal(entranceAt(script, wedding.at), null);
  assert.equal(daysGoneAt(script, wedding.at), null);
  // A phone has no count-down: its count is the page's own again once it has arrived.
  assert.equal(entranceAt(PHONE_SCRIPT, 1900), null);
  assert.equal(daysGoneAt(PHONE_SCRIPT, 9000), null);
});

test("everything drawn is a function of the clock alone", () => {
  for (const script of scripts) {
    for (let t = 0; t <= script.durationMs; t += 137) {
      assert.deepEqual(pointerAt(script, t), pointerAt(script, t));
      assert.equal(veilAt(script, t), veilAt(script, t));
      assert.equal(entranceAt(script, t), entranceAt(script, t));
      assert.deepEqual(turnAt(script, t), turnAt(script, t));
      assert.equal(wordsAt(script, t), wordsAt(script, t));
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

test("the count runs from nothing to all of it while the page arrives", () => {
  const enter = cuesOf(DESKTOP_SCRIPT, "enter")[0];
  assert.equal(entranceAt(DESKTOP_SCRIPT, 0), 0);
  assert.equal(entranceAt(DESKTOP_SCRIPT, enter.countFrom), 0);
  assert.equal(entranceAt(DESKTOP_SCRIPT, enter.countFrom + enter.countMs), 1);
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
  assert.deepEqual(targetsOf(DESKTOP_SCRIPT).sort(), ["mark:0", "mark:1", "mark:2", "mark:3", "mark:4", "mark:5", "mark:6", "rest:share", "rest:start", "share", "viewer:back", "viewer:next", "viewer:outside"]);
  assert.deepEqual(targetsOf(PHONE_SCRIPT).sort(), ["play:all", "play:next", "play:shut"]);
  assert.deepEqual(SHOWCASE_DAYS, { planning: "2026-07-16", wedding: "2027-09-18", after: "2027-09-19" });
});
