import assert from "node:assert/strict";
import { test } from "node:test";
import { collectKeys, VENUE_EVENT_KINDS, VENUE_FORBIDDEN_KEY_PATTERN } from "./model";
import * as viewModel from "./view-model";
import {
  assertExactShape, FORMER_MEMBER, shownRecipient, STAFF_NAME_UNKNOWN, staffDisplayName, toGiveOutcome, toVenueAccountView,
  toVenueConsoleFrame, toVenueInsightsView, toVenueInvitationLine, toVenuePlanDetail, toVenuePlanLine, toVenueRecordEntry,
  toVenueRecordPage, toVenueStaffLine, toVenueTeamView, VENUE_HANDOVER_KEYS, VENUE_RECORD_PHRASES, VENUE_VIEW_SHAPE_NAMES,
  VENUE_VIEW_SHAPES, venueRecordText,
  type GiveOutcome, type VenueAccountView, type VenueConsoleFrame, type VenueInsightsView, type VenuePlanDetail,
  type VenuePlanLine, type VenueRecordEntry, type VenueRecordPage, type VenueShapeName, type VenueTeamView,
} from "./view-model";

// Invented values only.
const LINE: VenuePlanLine = {
  id: "op_0123456789abcdef01234567", label: "Mara & Finn", weddingDate: "2027-09-19", delivery: "code", state: "redeemed",
  madeAt: "2027-03-03T10:12:00.000Z", startedOn: "2027-03-04", withdrawnAt: null, resendAvailableAt: null,
  runsUntilAtLeast: "2028-09-03", daysLeftAtLeast: 508, next: "none", sendUnconfirmed: false,
};
const DETAIL: VenuePlanDetail = {
  ...LINE, recipientEmail: null, sentAt: null, failedAt: null, madeBy: "Dara Flynn", withdrawnBy: null, sharedTimeline: null,
  canResend: false, canWithdraw: false, canHandOver: false, canCorrectAddress: false, canAddDate: false,
};
const ALLOWANCE = { limit: 80, given: 10, left: 70, yearStart: "2027-03-01", renewsOn: "2028-03-01", moreAsked: false };
const FRAME: VenueConsoleFrame = {
  now: "2027-04-14T09:40:00.000Z", sample: false, venue: { name: "Glenmara House", since: "2027-03-01" },
  viewer: { name: "Dara Flynn", initials: "DF", role: "coordinator" }, places: ["home", "give", "plans"], standing: "active",
  issuing: { available: true, reason: null }, email: { available: false }, allowance: ALLOWANCE,
  shelf: { made: 11, given: 10, started: 5, waiting: 5, ready: 1, sent: 3, notDelivered: 1, withdrawn: 1 },
};
const INSIGHTS: VenueInsightsView = {
  totals: { given: 10, withdrawn: 1, started: { withheld: false, count: 5 }, waiting: { withheld: true } },
  startedRate: { withheld: false, numerator: 5, denominator: 10, percent: 50 },
  byDelivery: { emailed: { withheld: false, numerator: 4, denominator: 8, percent: 50 }, handed: { withheld: true } },
  typicalDaysToStart: { withheld: false, days: 1 },
  use: { state: "counted", countedFrom: "2027-03-15", countedThrough: "2027-04-13",
    days: [{ day: "2027-04-13", planning: true }], weeks: [{ weekStart: "2027-04-05", planning: false }] },
};
const ENTRY: VenueRecordEntry = {
  at: "2027-03-17", dayOnly: true, actor: "Mara & Finn", kind: "plan_redeemed", text: "started their plan", planRef: LINE.id,
};
const TEAM: VenueTeamView = {
  staff: [{ memberRef: "om_0123456789abcdef01234567", name: "Róisín Kehoe", initials: "RK", role: "owner",
    email: "roisin@glenmara.example", joinedOn: "2027-03-01", you: true, lastOwner: true }],
  invitations: [{ invitationRef: "oi_0123456789abcdef01234567", email: "weddings@glenmara.example", role: "coordinator",
    sentOn: "2027-04-12", expiresOn: "2027-04-19", by: "Róisín Kehoe", state: "pending" }],
  canManage: true,
  recent: [ENTRY],
};
const ACCOUNT: VenueAccountView = {
  standing: "payment_due", since: "2027-03-01", allowance: ALLOWANCE, owners: [{ name: "Róisín Kehoe" }], moreAskedOn: null, canAsk: true,
};
const RECORD: VenueRecordPage = { entries: [ENTRY], older: "oe_0123456789abcdef01234567" };
const GIVE: GiveOutcome = { plans: [{ ...LINE, state: "ready", startedOn: null, runsUntilAtLeast: null, daysLeftAtLeast: null }], replayed: false };

/** A copy of a value with a stray key added to it and to every object inside it, as a careless join might produce. */
function widened<T>(value: T): T {
  if (Array.isArray(value)) return value.map(item => widened(item)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) out[key] = widened(child);
    out.code = "VENUE-AAAAA-BBBBB";
    out.userId = "u-invented";
    out.accountEmail = "someone-else@example.com";
    return out as T;
  }
  return value;
}

const CASES: ReadonlyArray<readonly [VenueShapeName, unknown, (input: never) => unknown]> = [
  ["VenueConsoleFrame", FRAME, toVenueConsoleFrame],
  ["VenuePlanLine", LINE, toVenuePlanLine],
  ["VenuePlanDetail", DETAIL, toVenuePlanDetail],
  ["VenueInsightsView", INSIGHTS, toVenueInsightsView],
  ["VenueStaffLine", TEAM.staff[0], toVenueStaffLine],
  ["VenueInvitationLine", TEAM.invitations[0], toVenueInvitationLine],
  ["VenueTeamView", TEAM, toVenueTeamView],
  ["VenueAccountView", ACCOUNT, toVenueAccountView],
  ["VenueRecordEntry", ENTRY, toVenueRecordEntry],
  ["VenueRecordPage", RECORD, toVenueRecordPage],
  ["GiveOutcome", GIVE, toGiveOutcome],
];

test("each builder returns exactly its key list at every depth whatever it is handed", () => {
  for (const [shape, input, build] of CASES) {
    // The clean input already has the shape, and building it changes nothing.
    assert.doesNotThrow(() => assertExactShape(shape, input), shape);
    assert.deepEqual(build(input as never), input, shape);
    // A widened input at every depth is cut back to the shape.
    const hostile = widened(input);
    assert.throws(() => assertExactShape(shape, hostile), /is not an allowed key/, `${shape}: the widened input is caught`);
    const built = build(hostile as never);
    assert.doesNotThrow(() => assertExactShape(shape, built), shape);
    assert.deepEqual(built, input, shape);
    const text = JSON.stringify(built);
    assert.equal(text.includes("VENUE-AAAAA-BBBBB"), false, shape);
    assert.equal(text.includes("someone-else@example.com"), false, shape);
    for (const key of collectKeys(built)) assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, `${shape}: ${key}`);
  }
});

test("a builder handed an object where a plain value belongs fails closed", () => {
  assert.throws(() => toVenuePlanLine({ ...LINE, label: { code: "VENUE-AAAAA-BBBBB" } } as unknown as VenuePlanLine), TypeError);
  assert.throws(() => toVenueConsoleFrame({ ...FRAME, places: "home" } as unknown as VenueConsoleFrame), TypeError);
  // The shared timeline is null whatever the input says.
  assert.equal(toVenuePlanDetail({ ...DETAIL, sharedTimeline: true } as unknown as VenuePlanDetail).sharedTimeline, null);
});

test("assertExactShape fails on a missing key, an extra key, a wrong variant and a nested object in a plain slot", () => {
  const missing = Object.fromEntries(Object.entries(LINE).filter(([key]) => key !== "label"));
  assert.throws(() => assertExactShape("VenuePlanLine", missing), /VenuePlanLine\.label is missing/);
  assert.throws(() => assertExactShape("VenuePlanLine", { ...LINE, extra: 1 }), /VenuePlanLine\.extra is not an allowed key/);
  assert.throws(() => assertExactShape("VenueRate", { withheld: true, percent: 40 }), /percent is not an allowed key/);
  assert.throws(() => assertExactShape("VenueRate", { withheld: "no" }), /names no variant/);
  assert.throws(() => assertExactShape("VenuePlanLine", { ...LINE, label: { nested: true } }), /is not a plain value/);
  assert.throws(() => assertExactShape("VenueRecordPage", { entries: {}, older: null }), /is not a list/);
  assert.throws(() => assertExactShape("VenueConsoleFrame", { ...FRAME, shelf: undefined }), /shelf is not a plain object/);
  assert.doesNotThrow(() => assertExactShape("VenueConsoleFrame", { ...FRAME, shelf: null }), "a viewer's frame has no shelf");
  assert.throws(() => assertExactShape("VenueTeamView", { ...TEAM, staff: [{ ...TEAM.staff[0], userId: "u-1" }] }), /staff\[0\]\.userId/);
});

test("VENUE_VIEW_SHAPES names every exported view type and every nested key list", () => {
  assert.deepEqual(Object.keys(VENUE_VIEW_SHAPES).sort(), [...VENUE_VIEW_SHAPE_NAMES].sort());
  // Every nested shape a slot names is itself a shape.
  for (const [name, shape] of Object.entries(VENUE_VIEW_SHAPES)) {
    const objects = shape.kind === "object" ? [shape] : shape.variants.map(option => option.shape);
    for (const object of objects) {
      for (const [key, slot] of Object.entries(object.slots)) {
        assert.ok(object.keys.includes(key), `${name}.${key} is a slot for a listed key`);
        assert.ok(slot.shape === "value" || Object.hasOwn(VENUE_VIEW_SHAPES, slot.shape), `${name}.${key}`);
      }
    }
  }
  // Every exported key list is used by a shape, the handover's alone excepted.
  const used: unknown[] = [];
  for (const shape of Object.values(VENUE_VIEW_SHAPES)) {
    if (shape.kind === "object") used.push(shape.keys);
    else for (const option of shape.variants) used.push(option.shape.keys);
  }
  const lists = Object.entries(viewModel).filter(([name]) => /^VENUE_.*_KEYS$/.test(name));
  assert.ok(lists.length >= 25, `${lists.length} key lists were found`);
  for (const [name, value] of lists) {
    if (name === "VENUE_HANDOVER_KEYS") continue;
    const variants = Array.isArray(value) ? [value] : Object.values(value as Record<string, unknown>);
    for (const keys of variants) assert.ok(used.includes(keys), `${name} is used by a shape`);
  }
  // Every key a view may carry passes the forbidden pattern; the handover is the one exception.
  for (const keys of used) for (const key of keys as string[]) assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, key);
  assert.ok(VENUE_HANDOVER_KEYS.some(key => VENUE_FORBIDDEN_KEY_PATTERN.test(key)), "the handover is the exempt response");
});

test("a staff member with no name reads as a team member, never an address", () => {
  assert.equal(staffDisplayName("Dara Flynn"), "Dara Flynn");
  assert.equal(staffDisplayName("  Dara   Flynn "), "Dara Flynn");
  assert.equal(staffDisplayName(null), STAFF_NAME_UNKNOWN);
  assert.equal(staffDisplayName(""), STAFF_NAME_UNKNOWN);
  assert.equal(staffDisplayName("   "), STAFF_NAME_UNKNOWN);
  assert.equal(STAFF_NAME_UNKNOWN, "A team member");
});

test("the typed address is shown only while the plan can still be emailed", () => {
  const waiting = { recipientEmail: "mara@example.com", startObservedAt: null, withdrawnAt: null };
  assert.equal(shownRecipient(waiting), "mara@example.com");
  assert.equal(shownRecipient({ ...waiting, startObservedAt: Date.parse("2027-03-04T09:00:00Z") }), null, "started");
  assert.equal(shownRecipient({ ...waiting, withdrawnAt: Date.parse("2027-03-26T09:12:00Z") }), null, "withdrawn");
  assert.equal(shownRecipient({ ...waiting, recipientEmail: null }), null, "handed over or removed");
  assert.equal(shownRecipient({ ...waiting, recipientEmail: "" }), null);
});

test("the record reads from fixed phrases, and an unknown kind reads as a change", () => {
  assert.equal(venueRecordText("plan_issued", { label: "Mara & Finn", delivery: "email" }), "made a plan for Mara & Finn to send by email");
  assert.equal(venueRecordText("plan_issued", { label: "Mara & Finn", delivery: "code" }), "made a plan for Mara & Finn to hand over");
  assert.equal(venueRecordText("plan_redeemed", { label: "Mara & Finn" }), "started their plan");
  assert.equal(venueRecordText("staff_invited", { role: "owner" }), "invited a new owner");
  assert.equal(venueRecordText("staff_invitation_cancelled", { role: "owner" }), "cancelled an invitation for an owner");
  assert.equal(venueRecordText("staff_invitation_cancelled", { role: "viewer" }), "cancelled an invitation for a viewer");
  assert.equal(venueRecordText("staff_role_changed", { subject: "Dara Flynn", from: "viewer", to: "coordinator" }),
    "changed Dara Flynn from viewer to coordinator");
  assert.equal(venueRecordText("staff_removed", { subject: null }), `removed ${FORMER_MEMBER}`);
  assert.equal(venueRecordText("hq_view"), "looked at this venue's plans");
  assert.equal(venueRecordText("something_newer"), "made a change");
  for (const odd of ["unknown", "plan_issued_email", "constructor", "__proto__"]) assert.equal(venueRecordText(odd), "made a change", odd);
  // A stored role outside the three, or a label with replacement marks, is never read as written.
  assert.equal(venueRecordText("staff_invited", { role: "mara@example.com" }), "invited a new member");
  assert.equal(venueRecordText("plan_withdrawn", { label: "Mara $& {role}" }), "withdrew the plan for Mara $& {role}");
  assert.equal(venueRecordText("plan_withdrawn", {}), "withdrew the plan for a couple");
  // Every entry kind of the model has its own phrase.
  for (const kind of VENUE_EVENT_KINDS) {
    assert.notEqual(venueRecordText(kind, { label: "Mara & Finn", role: "viewer", subject: "Dara Flynn" }), VENUE_RECORD_PHRASES.unknown, kind);
  }
});
