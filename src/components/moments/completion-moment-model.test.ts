import { test } from "node:test";
import assert from "node:assert/strict";
import { fractionDone, lastDoneAt, momentCopy, momentStep, whenWords, type MomentSnapshot } from "./completion-moment-model";

const snap = (scopeKey: string, done: boolean[]): MomentSnapshot => ({
  scopeKey,
  tasks: done.map((d, i) => ({ id: `t${i}`, done: d })),
});

test("ticking the last open task completes the scope", () => {
  assert.equal(momentStep(snap("p", [true, true, false]), snap("p", [true, true, true])), "complete");
});

test("unticking reopens it, and ticking again completes again", () => {
  assert.equal(momentStep(snap("p", [true, true, true]), snap("p", [true, true, false])), "reopen");
  assert.equal(momentStep(snap("p", [true, true, false]), snap("p", [true, true, true])), "complete");
});

test("a tick that leaves work open is progress", () => {
  assert.equal(momentStep(snap("p", [true, false, false]), snap("p", [true, true, false])), "progress");
});

test("arriving at a done scope is settled, not a moment", () => {
  assert.equal(momentStep(null, snap("p", [true, true])), "settled");
  assert.equal(momentStep(snap("a", [false]), snap("b", [true, true])), "settled");
  assert.equal(momentStep(null, snap("p", [true, false])), "none");
});

test("deleting the last open task is not a completion", () => {
  const before: MomentSnapshot = { scopeKey: "p", tasks: [{ id: "a", done: true }, { id: "b", done: false }] };
  const after: MomentSnapshot = { scopeKey: "p", tasks: [{ id: "a", done: true }] };
  assert.equal(momentStep(before, after), "settled");
});

test("an empty scope never completes", () => {
  assert.equal(momentStep(snap("p", [false]), snap("p", [])), "none");
  assert.equal(momentStep(null, snap("p", [])), "none");
});

test("adding a task to a done scope reopens it", () => {
  const before: MomentSnapshot = { scopeKey: "p", tasks: [{ id: "a", done: true }] };
  const after: MomentSnapshot = { scopeKey: "p", tasks: [{ id: "a", done: true }, { id: "n", done: false }] };
  assert.equal(momentStep(before, after), "reopen");
});

test("the ring draws as the work is done", () => {
  assert.equal(fractionDone(snap("p", [true, false, false, false]).tasks), 0.25);
  assert.equal(fractionDone([]), 0);
});

test("the headline says what is done, the sub says when and who, one next step", () => {
  const now = new Date(2027, 7, 21, 16, 42);
  const live = momentCopy({ scope: "project", projectName: "Mara and Finn", total: 8, at: now, now, live: true });
  assert.equal(live.headline, "Everything for Mara and Finn is done.");
  assert.equal(live.sub, "All 8 tasks, finished today at\u00a016:42. You ticked the last one.");
  assert.equal(live.next, "Add a task");
  assert.match(live.say, /8 tasks finished\.$/);
  const view = momentCopy({ scope: "view", projectName: "Mara and Finn", total: 3, at: now, now, live: true });
  assert.equal(view.headline, "Everything in this view is done.");
  assert.equal(view.next, "Show everything");
});

test("a later visit says when the last one was ticked", () => {
  const now = new Date(2027, 7, 21, 9, 0);
  const at = new Date(2027, 7, 18, 16, 42);
  assert.equal(momentCopy({ scope: "project", projectName: "The Orchard", total: 112, at, now, live: false }).sub,
    "All 112 tasks. The last one was ticked on 18\u00a0Aug at\u00a016:42.");
  assert.equal(whenWords(new Date(2027, 7, 20, 9, 5), now), "yesterday at\u00a009:05");
});

test("copy follows the house rules", () => {
  const now = new Date(2027, 7, 21, 16, 42);
  for (const scope of ["project", "view"] as const) {
    for (const live of [true, false]) {
      for (const total of [1, 8]) {
        const c = momentCopy({ scope, projectName: "Mara and Finn", total, at: now, now, live });
        const all = Object.values(c).join(" ");
        assert.doesNotMatch(all, /!|\u2014|\b(AI|smart|intelligent|recommends|seamless|delight|knows)\b/i);
        assert.ok(c.headline.length > 0 && c.sub.length > 0 && c.next.length > 0);
      }
    }
  }
});

test("the latest completion time wins", () => {
  assert.deepEqual(lastDoneAt(["2027-08-18T10:00:00Z", undefined, "2027-08-19T10:00:00Z", "nope"]), new Date("2027-08-19T10:00:00Z"));
  assert.equal(lastDoneAt([]), null);
});

test("a project name that would read badly is never put in the sentence", async () => {
  const { nameForSentence } = await import("./completion-moment-model");
  const at = new Date(2027, 5, 3, 16, 42);
  const copy = (projectName: string) => momentCopy({ scope: "project", projectName, total: 3, at, now: at, live: false }).headline;
  assert.equal(copy("The Orchard, events"), "Every task in this project is done.");
  assert.equal(copy("Q3: venue"), "Every task in this project is done.");
  assert.equal(copy("   "), "Every task in this project is done.");
  assert.equal(copy("A".repeat(60)), "Every task in this project is done.");
  assert.equal(copy("Aoife and Orla"), "Everything for Aoife and Orla is done.");
  assert.equal(nameForSentence("  The   Orchard "), "The Orchard");
});
