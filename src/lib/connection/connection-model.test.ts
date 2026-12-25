import assert from "node:assert/strict";
import test from "node:test";
import {
  INITIAL_SNAPSHOT,
  announce,
  dayWord,
  freshStamp,
  isStale,
  lockupMark,
  markFor,
  savedHead,
  slowCause,
  statusLine,
  waitPhase,
  type ConnectionSnapshot,
} from "./connection-model";
import { DEMO_SEND_STEP_MS, createConnectionStore } from "./connection-store";

const at = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(19, 10, 41);
const snap = (patch: Partial<ConnectionSnapshot>): ConnectionSnapshot => ({ ...INITIAL_SNAPSHOT, ...patch });

test("waits show after 0.4 s, are said at 5 s and held at 15 s", () => {
  assert.equal(waitPhase(0), "none");
  assert.equal(waitPhase(399), "none");
  assert.equal(waitPhase(400), "waiting");
  assert.equal(waitPhase(4999), "waiting");
  assert.equal(waitPhase(5000), "still");
  assert.equal(waitPhase(15000), "stalled");
  assert.equal(waitPhase(Number.NaN), "none");
});

test("a slow line is blamed only when the browser reports one", () => {
  assert.equal(slowCause(null), "ours");
  assert.equal(slowCause({ effectiveType: "4g", rtt: 50 }), "ours");
  assert.equal(slowCause({ effectiveType: "2g" }), "line");
  assert.equal(slowCause({ effectiveType: "slow-2g" }), "line");
  assert.equal(slowCause({ rtt: 1200 }), "line");
  assert.equal(slowCause({ downlink: 0.2 }), "line");
  assert.equal(slowCause({ downlink: 0 }), "ours");
});

test("the stamp says only how fresh the data is", () => {
  assert.equal(freshStamp(null, NOW), null);
  assert.equal(freshStamp(at(19, 10, 38), NOW), "As of 10:38 today");
  assert.equal(freshStamp(at(18, 17, 40), NOW), "As of 17:40 yesterday");
  assert.equal(freshStamp(at(12, 9, 5), NOW), "As of 09:05 12\u00a0Dec");
  assert.equal(dayWord(at(31, 23, 0) - 365 * 864e5, NOW), "31\u00a0Dec");
});

test("a saved copy's list head names when it was saved", () => {
  assert.equal(savedHead("Today", at(18, 17, 40), NOW), "Today, as saved 17:40 yesterday");
  assert.equal(savedHead("Today", at(19, 10, 38), NOW), "Today, as saved 10:38");
});

test("offline outranks a wait, and names the changes kept here", () => {
  assert.deepEqual(statusLine(snap({ online: false, kept: 2, wait: "stalled" }), NOW), { title: "Offline", detail: "2 changes kept here until this tab closes" });
  assert.deepEqual(statusLine(snap({ online: false, kept: 1 }), NOW), { title: "Offline", detail: "1 change kept here until this tab closes" });
  assert.deepEqual(statusLine(snap({ online: false, savedAt: at(19, 10, 41) }), NOW), { title: "Offline", detail: "as of 10:41" });
  assert.deepEqual(statusLine(snap({ online: false }), NOW), { title: "Offline", detail: undefined });
});

test("a reconnect sends, then keeps the proof", () => {
  assert.deepEqual(statusLine(snap({ sending: 2 }), NOW), { title: "Sending 2 changes" });
  assert.deepEqual(statusLine(snap({ sent: { count: 2, at: at(19, 10, 44) } }), NOW), { title: "2 changes sent at 10:44" });
  assert.deepEqual(statusLine(snap({ backAt: NOW - 1000 }), NOW), { title: "Back online" });
  assert.equal(statusLine(snap({ backAt: NOW - 3000 }), NOW), null);
});

test("a short wait says nothing; a held one names its cause and offers one verb", () => {
  assert.equal(statusLine(snap({ wait: "waiting" }), NOW), null);
  assert.equal(statusLine(snap({ wait: "still" }), NOW), null);
  assert.deepEqual(statusLine(snap({ wait: "stalled" }), NOW), { title: "Slow to answer", detail: "trying every 30 s", retry: true });
  assert.deepEqual(statusLine(snap({ wait: "stalled", cause: "line" }), NOW), { title: "Slow connection", detail: "trying every 30 s", retry: true });
  assert.equal(announce(statusLine(snap({ wait: "stalled" }), NOW)), "Slow to answer, trying every 30 s.");
  assert.equal(announce(null), "");
});

test("over the wedding tools the line leaves the connection to them, and still speaks of a page that doesn't come", () => {
  const over = (part: Parameters<typeof snap>[0]) => statusLine(snap(part), NOW, { tools: true });
  for (const part of [{ online: false }, { online: false, savedAt: at(19, 10, 41) }, { online: false, kept: 2 }, { backAt: NOW - 1000 }, { sending: 2 }, { sent: { count: 2, at: at(19, 10, 44) } }, { wait: "still" as const }])
    assert.equal(over(part), null, JSON.stringify(part));
  assert.deepEqual(over({ wait: "stalled" }), statusLine(snap({ wait: "stalled" }), NOW));
  assert.equal(over({ wait: "stalled" })?.retry, true);
  assert.equal(over({ wait: "stalled", online: false })?.title, "Offline");
});

test("the mark is whole only when the page is", () => {
  assert.equal(markFor(snap({})), "whole");
  assert.equal(markFor(snap({ wait: "waiting" })), "waiting");
  assert.equal(markFor(snap({ wait: "still" })), "waiting");
  assert.equal(markFor(snap({ sending: 1 })), "waiting");
  assert.equal(markFor(snap({ wait: "stalled" })), "stalled");
  assert.equal(markFor(snap({ online: false, wait: "stalled" })), "apart");
});

test("rows rest grey while the copy is not today's answer", () => {
  assert.equal(isStale(snap({})), false);
  assert.equal(isStale(snap({ online: false })), true);
  assert.equal(isStale(snap({ wait: "stalled" })), true);
  assert.equal(isStale(snap({ wait: "still" })), false);
});

/* ---------- the store, on a fake clock ---------- */

function fakeClock(start = NOW) {
  let t = start;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => t,
    setTimeout: (fn: () => void, ms: number) => { timers.set(++seq, { at: t + ms, fn }); return seq; },
    clearTimeout: (id: unknown) => { timers.delete(id as number); },
    advance(ms: number) {
      const end = t + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        t = due[1].at;
        due[1].fn();
      }
      t = end;
    },
  };
}

test("store: offline keeps changes, each task once, and demo sends them on reconnect", () => {
  const clock = fakeClock();
  const s = createConnectionStore(clock);
  s.setOnline(false);
  assert.equal(s.getSnapshot().staleAt, NOW, "the copy is stale from the moment the line drops");
  s.keep("a", { demo: true });
  s.keep("b", { demo: true });
  s.keep("c", { demo: true });
  s.keep("c", { demo: true }); // ticked back: out of the queue
  assert.equal(s.getSnapshot().kept, 2);
  assert.equal(s.isKept("a"), true);
  assert.equal(s.isKept("c"), false);

  s.setOnline(true);
  assert.equal(s.getSnapshot().sending, 2);
  assert.equal(s.getSnapshot().staleAt, null);
  clock.advance(DEMO_SEND_STEP_MS);
  assert.equal(s.getSnapshot().sending, 1);
  assert.equal(s.isKept("a"), false);
  clock.advance(DEMO_SEND_STEP_MS);
  assert.equal(s.getSnapshot().sending, 0);
  assert.deepEqual(s.getSnapshot().sent, { count: 2, at: NOW + 2 * DEMO_SEND_STEP_MS });
});

test("store: real changes are released by their own send, and a refusal is not counted as sent", () => {
  const clock = fakeClock();
  const s = createConnectionStore(clock);
  s.setOnline(false);
  s.keep("a");
  s.keep("b");
  s.setOnline(true);
  clock.advance(5000);
  assert.equal(s.getSnapshot().sending, 2, "nothing is released until the real send lands");
  s.release("a", true);
  s.release("b", false);
  assert.deepEqual(s.getSnapshot().sent, { count: 1, at: NOW + 5000 });
  s.release("b", true); // already released: no effect
  assert.deepEqual(s.getSnapshot().sent, { count: 1, at: NOW + 5000 });
});

test("store: reconnecting with nothing kept just says back online", () => {
  const clock = fakeClock();
  const s = createConnectionStore(clock);
  s.setOnline(false);
  s.setOnline(true);
  assert.equal(s.getSnapshot().backAt, NOW);
  assert.equal(s.getSnapshot().sending, 0);
});

test("store: the slowest visible wait sets the phase, and its cause is read when it stalls", () => {
  const clock = fakeClock();
  let hint: { effectiveType?: string } | null = null;
  const s = createConnectionStore({ ...clock, hint: () => hint });
  const end = s.beginWait();
  assert.equal(s.getSnapshot().wait, "none");
  clock.advance(400);
  assert.equal(s.getSnapshot().wait, "waiting");
  const endLater = s.beginWait();
  clock.advance(4600);
  assert.equal(s.getSnapshot().wait, "still");
  hint = { effectiveType: "2g" };
  clock.advance(10000);
  assert.equal(s.getSnapshot().wait, "stalled");
  assert.equal(s.getSnapshot().cause, "line");
  assert.equal(s.getSnapshot().staleAt, NOW + 15000);
  end();
  assert.equal(s.getSnapshot().wait, "still", "the later wait is younger");
  endLater();
  assert.equal(s.getSnapshot().wait, "none");
  end(); // ending twice is harmless
  assert.equal(s.getSnapshot().wait, "none");
});

test("store: a new wait clears the last proof of sending", () => {
  const clock = fakeClock();
  const s = createConnectionStore(clock);
  s.setOnline(false);
  s.keep("a", { demo: true });
  s.setOnline(true);
  clock.advance(DEMO_SEND_STEP_MS);
  assert.ok(s.getSnapshot().sent);
  s.beginWait();
  assert.equal(s.getSnapshot().sent, null);
});

test("an in-app dead end holds the lockup, but offline and waiting outrank it", () => {
  assert.equal(lockupMark("whole", null), "whole");
  assert.equal(lockupMark("whole", "broke"), "broke");
  assert.equal(lockupMark("whole", "notfound"), "notfound");
  assert.equal(lockupMark("apart", "broke"), "apart");
  assert.equal(lockupMark("waiting", "notfound"), "waiting");
  assert.equal(lockupMark("stalled", "broke"), "stalled");
});