import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_VENUE_CODES } from "../venue-issuance/protocol";
import {
  behaviourTotal, canWithdrawPlan, collectKeys, deriveVenuePlanState, MAX_PLANS_PER_REQUEST, normalisePlanLabel,
  RESEND_COOLDOWN_MS, resendAvailableAtMs, safeVenueEventPayload, shownAllowance, toVenuePlanView, VENUE_ACTIONS,
  VENUE_EVENT_KINDS, VENUE_FORBIDDEN_KEY_PATTERN, VENUE_PLAN_VIEW_KEYS, venueEventPayloadKeys, venueRate, venueRoleCan,
  wouldLeaveNoOwner, type VenuePlanView,
} from "./model";

test("an owner can do everything, a coordinator runs plans, a viewer sees totals only", () => {
  for (const action of VENUE_ACTIONS) assert.equal(venueRoleCan("owner", action), true, action);

  const coordinator = VENUE_ACTIONS.filter(action => venueRoleCan("coordinator", action));
  assert.deepEqual(coordinator, ["plans.view", "plans.issue", "plans.resend", "plans.withdraw", "plans.handover", "totals.view"]);

  const viewer = VENUE_ACTIONS.filter(action => venueRoleCan("viewer", action));
  assert.deepEqual(viewer, ["totals.view"]);
});

test("no venue action reads inside a couple's plan", () => {
  // The list of actions is the list of things a venue can ever do. If one
  // that opens a plan's contents is added, this fails before it ships.
  for (const action of VENUE_ACTIONS) {
    assert.doesNotMatch(action, /task|note|guest|budget|file|chat|collaborator|project|workspace/i);
  }
});

test("a venue always keeps one owner", () => {
  const members = [
    { userId: "a", role: "owner" as const },
    { userId: "b", role: "coordinator" as const },
  ];
  assert.equal(wouldLeaveNoOwner(members, { userId: "a", nextRole: null }), true, "removing the only owner");
  assert.equal(wouldLeaveNoOwner(members, { userId: "a", nextRole: "viewer" }), true, "demoting the only owner");
  assert.equal(wouldLeaveNoOwner(members, { userId: "a", nextRole: "owner" }), false);
  assert.equal(wouldLeaveNoOwner(members, { userId: "b", nextRole: null }), false);

  const two = [...members, { userId: "c", role: "owner" as const }];
  assert.equal(wouldLeaveNoOwner(two, { userId: "a", nextRole: null }), false, "a second owner remains");
});

test("the allowance is shown only when it is a number", () => {
  assert.equal(shownAllowance(null), null);
  assert.equal(shownAllowance(undefined), null);
  assert.equal(shownAllowance(0), null);
  assert.equal(shownAllowance(Number.POSITIVE_INFINITY), null);
  assert.equal(shownAllowance(80), 80);
});

test("capacity decides whether a plan is started or withdrawn; the plan's own row decides the rest", () => {
  assert.equal(deriveVenuePlanState({ capacity: "available", send: "none" }), "ready");
  assert.equal(deriveVenuePlanState({ capacity: "available", send: "sent" }), "sent");
  assert.equal(deriveVenuePlanState({ capacity: "available", send: "failed" }), "send_failed");
  // A plan that was sent and then started is started.
  assert.equal(deriveVenuePlanState({ capacity: "claimed", send: "sent" }), "redeemed");
  assert.equal(deriveVenuePlanState({ capacity: "claimed", send: "failed" }), "redeemed");
  assert.equal(deriveVenuePlanState({ capacity: "withdrawn", send: "sent" }), "withdrawn");
});

test("a venue cannot withdraw a plan a couple has started", () => {
  assert.equal(canWithdrawPlan("ready"), true);
  assert.equal(canWithdrawPlan("sent"), true);
  assert.equal(canWithdrawPlan("send_failed"), true);
  assert.equal(canWithdrawPlan("redeemed"), false);
  assert.equal(canWithdrawPlan("withdrawn"), false);
});

test("sending again waits out the cooldown, except after a failed send", () => {
  const sent = Date.parse("2027-04-14T09:58:00+01:00");
  assert.equal(resendAvailableAtMs({ state: "sent", delivery: "email", lastSentAtMs: sent }), sent + RESEND_COOLDOWN_MS);
  assert.equal(resendAvailableAtMs({ state: "send_failed", delivery: "email", lastSentAtMs: sent }), 0);
  assert.equal(resendAvailableAtMs({ state: "ready", delivery: "code", lastSentAtMs: null }), null);
  assert.equal(resendAvailableAtMs({ state: "redeemed", delivery: "email", lastSentAtMs: sent }), null);
  assert.equal(resendAvailableAtMs({ state: "withdrawn", delivery: "email", lastSentAtMs: sent }), null);
});

test("the batch limit is the issuance protocol's limit", () => {
  assert.equal(MAX_PLANS_PER_REQUEST, MAX_VENUE_CODES);
});

test("a label is one plain line", () => {
  assert.equal(normalisePlanLabel("  Mara  &   Finn "), "Mara & Finn");
  assert.equal(normalisePlanLabel("Róisín & James"), "Róisín & James");
  assert.equal(normalisePlanLabel(""), null);
  assert.equal(normalisePlanLabel("   "), null);
  assert.equal(normalisePlanLabel("<b>Mara</b>"), null);
  assert.equal(normalisePlanLabel("Mara\u0000Finn"), null);
  assert.equal(normalisePlanLabel("x".repeat(81)), null);
  assert.equal(normalisePlanLabel(42), null);
});

test("a plan view carries exactly the allowed keys, whatever it is built from", () => {
  // A row as wide as a careless join might produce.
  const hostile = {
    id: "p-1", label: "Mara & Finn", weddingDate: "2027-09-19", delivery: "email", recipientEmail: "mara@example.com",
    state: "redeemed", madeAt: "2027-03-03T10:12:00Z", sentAt: "2027-03-03T10:12:00Z", startedOn: "2027-03-04",
    withdrawnAt: null, resendAvailableAt: null, sharedTimeline: true,
    code: "VENUE-AAAAA-BBBBB", codeFingerprint: "f".repeat(64), userId: "u-1", workspaceId: "ws-1", projectId: "ws-1",
    redeemedBy: "u-1", accountEmail: "someone-else@example.com", lastActiveAt: "2027-04-13T20:00:00Z",
    tasks: [{ title: "Book the band" }], guests: 140, budget: 30000, notes: "private",
  } as unknown as VenuePlanView;

  const view = toVenuePlanView(hostile);
  assert.deepEqual(Object.keys(view).sort(), [...VENUE_PLAN_VIEW_KEYS].sort());
  assert.equal(JSON.stringify(view).includes("someone-else@example.com"), false);
  assert.equal(JSON.stringify(view).includes("VENUE-AAAAA-BBBBB"), false);
  for (const key of collectKeys(view)) assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, key);
});

test("the allowlist itself names nothing forbidden", () => {
  for (const key of VENUE_PLAN_VIEW_KEYS) assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, key);
});

test("the forbidden pattern catches what a venue must never be sent", () => {
  for (const key of [
    "code", "codeFingerprint", "userId", "user_id", "clerkId", "workspaceId", "projectId", "redeemedBy", "redeemer",
    "accountEmail", "lastActiveAt", "last_seen", "activityCount", "rank", "tasks", "notes", "guests", "budget",
    "files", "chat", "messages", "collaborators", "token",
  ]) assert.match(key, VENUE_FORBIDDEN_KEY_PATTERN, key);
});

test("a figure about fewer than three couples is withheld", () => {
  assert.deepEqual(behaviourTotal(0), { withheld: true });
  assert.deepEqual(behaviourTotal(2), { withheld: true });
  assert.deepEqual(behaviourTotal(3), { withheld: false, count: 3 });
  assert.deepEqual(behaviourTotal(2.5), { withheld: true });
});

test("a rate over fewer than five couples is withheld", () => {
  assert.deepEqual(venueRate(2, 4), { withheld: true });
  assert.deepEqual(venueRate(5, 10), { withheld: false, numerator: 5, denominator: 10, percent: 50 });
  assert.deepEqual(venueRate(6, 5), { withheld: true }, "an impossible rate is not shown");
  assert.deepEqual(venueRate(0, 0), { withheld: true });
});

test("a rate that describes fewer than three couples is withheld", () => {
  assert.deepEqual(venueRate(2, 10), { withheld: true });
  assert.deepEqual(venueRate(0, 10), { withheld: true });
  assert.deepEqual(venueRate(-1, 10), { withheld: true }, "a negative numerator is under three");
  assert.deepEqual(venueRate(3, 10), { withheld: false, numerator: 3, denominator: 10, percent: 30 });
});

test("the six new entry kinds have payload lists, and none allows an address", () => {
  const added = [
    "plan_handover_read", "plan_address_corrected", "plan_date_added", "staff_invitation_cancelled", "more_plans_asked", "terms_changed",
  ] as const;
  for (const kind of added) assert.ok(VENUE_EVENT_KINDS.includes(kind), kind);
  assert.deepEqual(venueEventPayloadKeys("staff_invitation_cancelled"), ["role"]);
  for (const kind of added.filter(kind => kind !== "staff_invitation_cancelled")) assert.deepEqual(venueEventPayloadKeys(kind), [], kind);
  for (const kind of VENUE_EVENT_KINDS) {
    for (const key of venueEventPayloadKeys(kind)) {
      assert.doesNotMatch(key, /mail|address|label|name|code|token|fingerprint|allowance|limit/i, `${kind}: ${key}`);
      assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, `${kind}: ${key}`);
    }
    // Whatever is offered under an allowed key, an address or a code is dropped.
    const offered = Object.fromEntries(venueEventPayloadKeys(kind).map(key => [key, "mara@example.com"]));
    assert.deepEqual(safeVenueEventPayload(kind, { ...offered, email: "mara@example.com", code: "VENUE-AAAAA-BBBBB" }), {}, kind);
  }
  // No allowance number can ride in a payload: the value filter keeps integers 0 to 25 only.
  assert.deepEqual(safeVenueEventPayload("plan_issued", { batchSize: 80 }), {});
});

test("the shared timeline is null on every plan view", () => {
  for (const sharedTimeline of [true, false, null, "yes", 1]) {
    const view = toVenuePlanView({
      id: "p-1", label: "Mara & Finn", weddingDate: null, delivery: "code", recipientEmail: null, state: "ready",
      madeAt: "2027-03-03T10:12:00Z", sentAt: null, startedOn: null, withdrawnAt: null, resendAvailableAt: null,
      sharedTimeline,
    } as unknown as VenuePlanView);
    assert.equal(view.sharedTimeline, null, String(sharedTimeline));
  }
});

test("an event payload keeps only its allowed keys and only short plain values", () => {
  assert.deepEqual(
    safeVenueEventPayload("plan_issued", {
      delivery: "email", batchSize: 6, email: "mara@example.com", code: "VENUE-AAAAA-BBBBB", label: "Mara & Finn",
    }),
    { delivery: "email", batchSize: 6 },
  );
  // An address or a code cannot ride in under an allowed key.
  assert.deepEqual(safeVenueEventPayload("staff_invited", { role: "mara@example.com" }), {});
  assert.deepEqual(safeVenueEventPayload("staff_role_changed", { from: "viewer", to: "coordinator" }), { from: "viewer", to: "coordinator" });
  assert.deepEqual(safeVenueEventPayload("plan_issued", { batchSize: 26 }), {}, "over the batch limit is not a real batch");
  assert.deepEqual(safeVenueEventPayload("hq_view", { operator: "someone" }), {});
});
