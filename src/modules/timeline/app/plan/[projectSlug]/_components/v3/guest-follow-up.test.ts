import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createGuestFollowUp } from "./guest-follow-up";

const CAKE = "manual:plan:cake";
const took = { status: "updated", removed: [CAKE] };
const updated = { status: "updated", removed: [] };
const stale = { status: "stale" };

test("an undo that could not reach guests is owed until a retry shows the date", () => {
  const guests = createGuestFollowUp();
  guests.removed(CAKE, took);
  assert.equal(guests.wasTaken(CAKE), true, "the undo shows it to guests again");
  guests.putBack(CAKE, true, stale);
  assert.equal(guests.isOwed(CAKE), true);
  assert.equal(guests.wasTaken(CAKE), false);
  guests.retried(CAKE, updated);
  assert.equal(guests.isOwed(CAKE), false);
});

test("a removal finished by a retry is still undone for guests", () => {
  const guests = createGuestFollowUp();
  guests.removed(CAKE, stale);
  assert.equal(guests.wasTaken(CAKE), false);
  guests.retried(CAKE, took);
  assert.equal(guests.wasTaken(CAKE), true);
});

test("a private date, a plain undo and a fresh choice owe guests nothing", () => {
  const guests = createGuestFollowUp();
  guests.removed(CAKE, undefined);
  assert.equal(guests.wasTaken(CAKE), false);
  guests.putBack(CAKE, false, stale);
  assert.equal(guests.isOwed(CAKE), false, "it was never theirs, so a retry must not show it");
  for (const settle of [() => guests.chosen(CAKE), () => guests.removed(CAKE, undefined)]) {
    guests.putBack(CAKE, true, stale);
    settle();
    assert.equal(guests.isOwed(CAKE), false);
  }
});

test("Try again asks to show a date that is owed, and a later save does not hide the warning", () => {
  const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const card = source("../use-date-card.ts");
  assert.match(card, /retrySharedPageAction\(workspaceSlug, planSlug, id, \{ show: [^}]*isOwedToGuests\(id\) \}\)/);
  assert.match(card, /pageRetried\(id, result\.sharedPage\)/);
  assert.match(card, /onSharedPage\(id, isStale \|\| isOwedToGuests\(id\)\)/);
  assert.match(source("./use-milestone-edits.ts"), /onSharedPage\?\.\(node\.id, result\.sharedPage\?\.status === "stale" \|\| guests\.isOwed\(node\.id\)\)/);
});
