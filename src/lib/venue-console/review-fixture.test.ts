import assert from "node:assert/strict";
import { test } from "node:test";
import { collectKeys, VENUE_FORBIDDEN_KEY_PATTERN, VENUE_PLAN_STATES, VENUE_PLAN_VIEW_KEYS } from "./model";
import { REVIEW_STATES, reviewPlanHandover, reviewVenueConsole } from "./review-fixture";

/**
 * The fixture is held to the rule a real response will be held to: nothing a
 * venue receives may carry a forbidden key, in any state, at any depth.
 */
test("no review state carries a key a venue must never be sent", () => {
  for (const state of REVIEW_STATES) {
    for (const key of collectKeys(reviewVenueConsole(state))) {
      assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, `${state}: ${key}`);
    }
  }
});

test("every plan in every state has exactly the allowed keys", () => {
  for (const state of REVIEW_STATES) {
    for (const plan of reviewVenueConsole(state).plans) {
      assert.deepEqual(Object.keys(plan).sort(), [...VENUE_PLAN_VIEW_KEYS].sort(), `${state}: ${plan.id}`);
    }
  }
});

test("no code appears anywhere in a console view", () => {
  for (const state of REVIEW_STATES) {
    assert.doesNotMatch(JSON.stringify(reviewVenueConsole(state)), /VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}/, state);
  }
});

test("the resting fixture shows every plan state, so no screen is designed around a missing one", () => {
  const seen = new Set(reviewVenueConsole("resting").plans.map(plan => plan.state));
  assert.deepEqual([...seen].sort(), [...VENUE_PLAN_STATES].sort());
});

test("the usage figures agree with the plans they summarise", () => {
  const view = reviewVenueConsole("resting");
  const count = (...states: string[]) => view.plans.filter(plan => states.includes(plan.state)).length;
  assert.equal(view.usage.total, view.plans.length);
  assert.equal(view.usage.started, count("redeemed"));
  assert.equal(view.usage.waiting, count("ready", "sent", "send_failed"));
  assert.equal(view.usage.withdrawn, count("withdrawn"));
  assert.equal(view.usage.thisMonth, view.plans.filter(plan => plan.madeAt.startsWith("2027-04")).length);
  assert.equal(view.totals.started, view.usage.started);
});

test("a started plan has the day it started and nothing finer", () => {
  for (const plan of reviewVenueConsole("resting").plans) {
    if (plan.state === "redeemed") assert.match(plan.startedOn ?? "", /^\d{4}-\d{2}-\d{2}$/, plan.id);
    else assert.equal(plan.startedOn, null, plan.id);
  }
});

test("a viewer's data holds totals and nothing else", () => {
  const view = reviewVenueConsole("viewer");
  assert.equal(view.viewer.role, "viewer");
  assert.deepEqual(view.plans, []);
  assert.deepEqual(view.staff, []);
  assert.deepEqual(view.invitations, []);
  assert.deepEqual(view.events, []);
  const text = JSON.stringify(view);
  for (const label of reviewVenueConsole("resting").plans.map(plan => plan.label)) {
    assert.equal(text.includes(label), false, `a viewer's data names ${label}`);
  }
  assert.doesNotMatch(text, /@example\.com/);
});

test("the small figure is withheld and the fixture shows no allowance", () => {
  const view = reviewVenueConsole("resting");
  assert.deepEqual(view.totals.sharedTimeline, { withheld: true });
  assert.equal(view.venue.allowance, null);
});

test("the fixture is invented: example addresses only, and codes only where a plan can still be handed over", () => {
  const view = reviewVenueConsole("owner");
  for (const address of [
    ...view.plans.map(plan => plan.recipientEmail), ...view.staff.map(member => member.email),
    ...view.invitations.map(invitation => invitation.email),
  ]) {
    if (address) assert.match(address, /@(example\.com|glenmara\.example)$/, address);
  }
  for (const plan of view.plans) {
    const handover = reviewPlanHandover(plan.id);
    const open = plan.state === "ready" || plan.state === "sent" || plan.state === "send_failed";
    assert.equal(handover !== null, open, `${plan.id} (${plan.state})`);
    if (handover) assert.match(handover.link, /^https:\/\/app\.signalstudio\.ie\/redeem\/VENUE-/);
  }
});
