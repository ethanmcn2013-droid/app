import assert from "node:assert/strict";
import { test } from "node:test";
import { canWithdrawPlan, collectKeys, VENUE_FORBIDDEN_KEY_PATTERN, VENUE_PLAN_STATES } from "./model";
import { PLAN_EMAIL_ALLOWED, placesFor, REQUEST_KEY_SHAPE } from "./policy";
import {
  REVIEW_ADDRESSES, REVIEW_GIVEN_KEY, REVIEW_STATES, reviewPlanHandover, reviewStateFrom, reviewVenueConsole,
  type ReviewConsole,
} from "./review-fixture";
import { assertExactShape, type VenuePlace } from "./view-model";

const ALL = REVIEW_STATES.map(state => [state, reviewVenueConsole(state)] as const);
/** A code in any case, anywhere in a value. */
const ANY_CODE = /VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}/i;
/** The strict alphabet: no 0, O, 1, I or L. */
const STRICT_CODE = /^VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/;

function assertShapes(state: string, view: ReviewConsole): void {
  const at = (what: string) => `${state}: ${what}`;
  assert.doesNotThrow(() => assertExactShape("VenueConsoleFrame", view.frame), at("frame"));
  for (const line of view.plans) assert.doesNotThrow(() => assertExactShape("VenuePlanLine", line), at(line.id));
  for (const [id, detail] of Object.entries(view.details)) {
    assert.equal(detail.id, id, at(`detail ${id}`));
    assert.doesNotThrow(() => assertExactShape("VenuePlanDetail", detail), at(`detail ${id}`));
  }
  assert.doesNotThrow(() => assertExactShape("VenueInsightsView", view.insights), at("insights"));
  if (view.team) assert.doesNotThrow(() => assertExactShape("VenueTeamView", view.team), at("team"));
  if (view.account) assert.doesNotThrow(() => assertExactShape("VenueAccountView", view.account), at("account"));
  if (view.record) assert.doesNotThrow(() => assertExactShape("VenueRecordPage", view.record), at("record"));
  for (const line of view.given ?? []) assert.doesNotThrow(() => assertExactShape("VenuePlanLine", line), at(`given ${line.id}`));
}

test("every review state holds exactly the section 6 types, at every depth", () => {
  for (const [state, view] of ALL) {
    assert.deepEqual(Object.keys(view).sort(), ["account", "details", "frame", "given", "insights", "plans", "record", "team"], state);
    assertShapes(state, view);
  }
});

test("no review state carries a key a venue must never be sent", () => {
  for (const [state, view] of ALL) {
    for (const key of collectKeys(view)) assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, `${state}: ${key}`);
  }
});

test("the fixture is invented: example addresses only, and codes only in the separate handover read", () => {
  for (const [state, view] of ALL) {
    const text = JSON.stringify(view);
    assert.doesNotMatch(text, ANY_CODE, `${state} holds a code`);
    for (const address of text.match(/[^"\s]+@[^"\s]+/g) ?? []) {
      assert.match(address, /@(example\.com|glenmara\.example)$/, `${state}: ${address}`);
    }
  }
  for (const id of ["p-07", "p-08", "p-09", "p-10", "p-11"]) {
    const handover = reviewPlanHandover(id);
    assert.ok(handover, id);
    assert.match(handover.code, STRICT_CODE, `${id} has the real shape and alphabet`);
    assert.equal(handover.link, `https://app.signalstudio.ie/redeem/${handover.code}`);
    assert.deepEqual(Object.keys(handover).sort(), ["code", "link"]);
  }
});

test("reviewPlanHandover answers only for plans waiting in the resting state, and null for p-05 and an unknown id", () => {
  const resting = reviewVenueConsole("resting");
  for (const line of resting.plans) {
    assert.equal(reviewPlanHandover(line.id) !== null, canWithdrawPlan(line.state), `${line.id} (${line.state})`);
  }
  assert.equal(reviewPlanHandover("p-05"), null);
  for (const unknown of ["p-99", "", "constructor", "__proto__", "toString"]) assert.equal(reviewPlanHandover(unknown), null, unknown);
});

test("the resting fixture shows every plan state, so no screen is designed around a missing one", () => {
  const seen = new Set(reviewVenueConsole("resting").plans.map(plan => plan.state));
  assert.deepEqual([...seen].sort(), [...VENUE_PLAN_STATES].sort());
});

test("the fixture's allowance is 80 in every state", () => {
  for (const [state, view] of ALL) {
    assert.equal(view.frame.allowance.limit, 80, state);
    if (view.account) assert.deepEqual(view.account.allowance, view.frame.allowance, state);
  }
  const resting = reviewVenueConsole("resting").frame.allowance;
  assert.deepEqual(resting, { limit: 80, given: 10, left: 70, yearStart: "2027-03-01", renewsOn: "2028-03-01", moreAsked: false });
  const limit = reviewVenueConsole("limit-reached").frame;
  assert.equal(limit.allowance.left, 0);
  assert.deepEqual(limit.issuing, { available: false, reason: "limit_reached" });
});

test("the shelf agrees with the lines it summarises", () => {
  for (const [state, view] of ALL) {
    if (!view.frame.shelf) continue;
    const count = (...states: string[]) => view.plans.filter(plan => states.includes(plan.state)).length;
    assert.deepEqual(view.frame.shelf, {
      made: view.plans.length, given: view.plans.length - count("withdrawn"), started: count("redeemed"),
      waiting: count("ready", "sent", "send_failed"), ready: count("ready"), sent: count("sent"),
      notDelivered: count("send_failed"), withdrawn: count("withdrawn"),
    }, state);
  }
  assert.equal(reviewVenueConsole("first-run").frame.shelf?.made, 0, "first run is a shelf with nothing made");
});

test("a start is a day in every state, and its term is 548 days from that day", () => {
  for (const [state, view] of ALL) {
    for (const plan of [...view.plans, ...Object.values(view.details)]) {
      if (plan.state === "redeemed") {
        assert.match(plan.startedOn ?? "", /^\d{4}-\d{2}-\d{2}$/, `${state}: ${plan.id}`);
        const days = (Date.parse(`${plan.runsUntilAtLeast}T00:00:00Z`) - Date.parse(`${plan.startedOn}T00:00:00Z`)) / 86_400_000;
        assert.equal(days, 548, `${state}: ${plan.id}`);
      } else {
        assert.equal(plan.startedOn, null, `${state}: ${plan.id}`);
        assert.equal(plan.runsUntilAtLeast, null, `${state}: ${plan.id}`);
      }
    }
    for (const entry of view.record?.entries ?? []) {
      if (entry.kind === "plan_redeemed") {
        assert.equal(entry.dayOnly, true, state);
        assert.match(entry.at, /^\d{4}-\d{2}-\d{2}$/, state);
      }
    }
  }
});

test("the shared timeline is null on every plan detail", () => {
  for (const [state, view] of ALL) {
    for (const detail of Object.values(view.details)) assert.equal(detail.sharedTimeline, null, `${state}: ${detail.id}`);
  }
});

test("a viewer's fixture has no plan, staff address, invitation or record", () => {
  const view = reviewVenueConsole("viewer");
  assert.equal(view.frame.viewer.role, "viewer");
  assert.deepEqual(view.plans, []);
  assert.deepEqual(view.details, {});
  assert.equal(view.team, null);
  assert.equal(view.account, null);
  assert.equal(view.record, null);
  assert.equal(view.given, null);
  assert.equal(view.frame.shelf, null);
  assert.deepEqual(view.frame.places, ["home", "insights"]);
  const text = JSON.stringify(view);
  for (const line of reviewVenueConsole("resting").plans) assert.equal(text.includes(line.label), false, `a viewer's data names ${line.label}`);
  assert.doesNotMatch(text, /@/);
});

test("a coordinator's team has names and roles only, and no record", () => {
  const view = reviewVenueConsole("resting");
  assert.equal(view.frame.viewer.role, "coordinator");
  assert.ok(view.team);
  for (const member of view.team.staff) assert.equal(member.email, null, member.name);
  assert.deepEqual(view.team.invitations, []);
  assert.equal(view.team.recent, null);
  assert.equal(view.team.canManage, false);
  assert.equal(view.record, null);
  assert.equal(view.account?.canAsk, false);
});

test("the shown standing is payment due, cancelled and pilot in those states, each with the owner persona", () => {
  for (const [state, standing] of [["payment-due", "payment_due"], ["cancelled", "cancelled"], ["pilot", "pilot"]] as const) {
    const view = reviewVenueConsole(state);
    assert.equal(view.frame.viewer.role, "owner", state);
    assert.equal(view.frame.standing, standing, state);
    assert.equal(view.account?.standing, standing, state);
  }
  // A coordinator is shown active for both.
  assert.equal(reviewVenueConsole("resting").frame.standing, "active");
});

test("under cancelled standing a waiting plan offers withdraw only, and giving is closed", () => {
  const view = reviewVenueConsole("cancelled");
  assert.deepEqual(view.frame.issuing, { available: false, reason: "standing_closed" });
  const plan = view.details["p-10"];
  assert.ok(plan);
  assert.deepEqual(
    { canResend: plan.canResend, canWithdraw: plan.canWithdraw, canHandOver: plan.canHandOver,
      canCorrectAddress: plan.canCorrectAddress, canAddDate: plan.canAddDate },
    { canResend: false, canWithdraw: true, canHandOver: false, canCorrectAddress: false, canAddDate: false },
  );
  for (const line of view.plans) assert.equal(line.next, "none", line.id);
});

test("the resting state's email follows PLAN_EMAIL_ALLOWED, and only the email-held state sets it to true", () => {
  assert.equal(reviewVenueConsole("resting").frame.email.available, PLAN_EMAIL_ALLOWED);
  assert.equal(reviewVenueConsole("email-held").frame.email.available, true);
  assert.equal(reviewVenueConsole("email-unavailable").frame.email.available, false);
  for (const [state, view] of ALL) {
    if (state === "email-held" || state === "email-unavailable") continue;
    assert.equal(view.frame.email.available, PLAN_EMAIL_ALLOWED, state);
  }
});

test("outside email-held no plan offers to resend or correct an address; in email-held p-07 and p-09 do", () => {
  for (const [state, view] of ALL) {
    if (state === "email-held") continue;
    for (const detail of Object.values(view.details)) {
      assert.equal(detail.canResend, false, `${state}: ${detail.id}`);
      assert.equal(detail.canCorrectAddress, false, `${state}: ${detail.id}`);
    }
    for (const line of view.plans) assert.notEqual(line.next, "send_again", `${state}: ${line.id}`);
  }
  const held = reviewVenueConsole("email-held").details;
  for (const id of ["p-09", "p-07"]) {
    assert.equal(held[id].canResend, true, id);
    assert.equal(held[id].canCorrectAddress, true, id);
  }
  // Inside its cooldown, p-11 cannot be sent again yet.
  assert.equal(held["p-11"].canResend, false);
  assert.ok(held["p-11"].resendAvailableAt);
});

test("plan lines keep their delivery and state in every state", () => {
  const resting = new Map(reviewVenueConsole("resting").plans.map(line => [line.id, line]));
  for (const [state, view] of ALL) {
    for (const line of view.plans) {
      assert.equal(line.delivery, resting.get(line.id)?.delivery, `${state}: ${line.id}`);
      assert.equal(line.state, resting.get(line.id)?.state, `${state}: ${line.id}`);
      assert.equal(line.sendUnconfirmed, resting.get(line.id)?.sendUnconfirmed, `${state}: ${line.id}`);
    }
  }
  const p09 = resting.get("p-09");
  assert.equal(p09?.state, "send_failed");
  assert.equal(p09?.next, "none", "nothing is offered while email is held");
});

test("p-07 carries sendUnconfirmed and the owner's team carries an expired invitation", () => {
  const resting = reviewVenueConsole("resting");
  assert.equal(resting.plans.find(line => line.id === "p-07")?.sendUnconfirmed, true);
  assert.deepEqual(resting.plans.filter(line => line.sendUnconfirmed).map(line => line.id), ["p-07"]);
  const owner = reviewVenueConsole("owner");
  assert.ok(owner.team);
  assert.ok(owner.team.invitations.some(invitation => invitation.state === "expired"));
  assert.ok(owner.team.staff.every(member => member.email !== null), "an owner sees staff addresses");
  assert.ok(owner.team.recent && owner.team.recent.length <= 10);
  assert.ok(owner.record && owner.record.entries.length > 0);
});

test("given is set in the given state only, and REVIEW_GIVEN_KEY has the request-key shape", () => {
  assert.match(REVIEW_GIVEN_KEY, REQUEST_KEY_SHAPE);
  for (const [state, view] of ALL) {
    if (state === "given") assert.ok(view.given && view.given.length > 0, state);
    else assert.equal(view.given, null, state);
  }
});

test("the given lines are p-10 alone, each a key of the resting details", () => {
  const given = reviewVenueConsole("given").given ?? [];
  const resting = reviewVenueConsole("resting").details;
  assert.deepEqual(given.map(line => line.id), ["p-10"]);
  for (const line of given) assert.ok(Object.hasOwn(resting, line.id), line.id);
});

test("every given line has delivery code, state ready and the same made time", () => {
  const given = reviewVenueConsole("given").given ?? [];
  assert.ok(given.length > 0);
  for (const line of given) {
    assert.equal(line.delivery, "code", line.id);
    assert.equal(line.state, "ready", line.id);
    assert.equal(line.madeAt, given[0].madeAt, line.id);
  }
});

test("insights withhold what describes too few couples", () => {
  const resting = reviewVenueConsole("resting").insights;
  assert.deepEqual(resting.totals, { given: 10, withdrawn: 1, started: { withheld: false, count: 5 }, waiting: { withheld: false, count: 5 } });
  assert.deepEqual(resting.startedRate, { withheld: false, numerator: 5, denominator: 10, percent: 50 });
  // Two plans were handed over, one started: both splits are withheld together.
  assert.deepEqual(resting.byDelivery, { emailed: { withheld: true }, handed: { withheld: true } });
  assert.deepEqual(resting.typicalDaysToStart, { withheld: false, days: 1 });
  assert.deepEqual(resting.use, { state: "not_counted" });
  const first = reviewVenueConsole("first-run").insights;
  assert.deepEqual(first.totals.started, { withheld: true });
  assert.deepEqual(first.totals.waiting, { withheld: true });
  assert.deepEqual(first.startedRate, { withheld: true });
  assert.deepEqual(first.typicalDaysToStart, { withheld: true });
});

test("use is counted only in the use-counted state, as yes or no marks on closed days and whole weeks", () => {
  for (const [state, view] of ALL) assert.equal(view.insights.use.state === "counted", state === "use-counted", state);
  const use = reviewVenueConsole("use-counted").insights.use;
  assert.equal(use.state, "counted");
  if (use.state !== "counted") return;
  assert.ok(use.days.length > 0 && use.weeks.length > 0);
  for (const day of use.days) {
    assert.ok(day.day >= use.countedFrom && day.day <= use.countedThrough && day.day < "2027-04-14", day.day);
    assert.equal(typeof day.planning, "boolean");
  }
  for (const week of use.weeks) {
    assert.equal(new Date(`${week.weekStart}T00:00:00Z`).getUTCDay(), 1, `${week.weekStart} is a Monday`);
    assert.equal(typeof week.planning, "boolean");
  }
});

test("every state the lab draws has data to draw it", () => {
  assert.ok(reviewVenueConsole("resting").plans.length > 0, "home and plans");
  assert.equal(reviewVenueConsole("first-run").plans.length, 0, "first run");
  assert.deepEqual(reviewVenueConsole("issuing-unavailable").frame.issuing, { available: false, reason: "issuing_unavailable" });
  assert.deepEqual(reviewVenueConsole("resting").frame.issuing, { available: true, reason: null });
  assert.ok(reviewVenueConsole("owner").team, "team");
  assert.ok(reviewVenueConsole("owner").account?.canAsk, "account");
  assert.equal(reviewVenueConsole("pilot").account?.standing, "pilot");
  assert.ok(reviewVenueConsole("resting").details["p-05"], "started");
  assert.ok(reviewVenueConsole("resting").details["p-10"], "plan");
});

test("an unknown state reads as resting", () => {
  for (const value of [undefined, null, "", "nonsense", ["owner"], 3, "__proto__", "constructor"]) {
    assert.equal(reviewStateFrom(value), "resting", String(value));
  }
  for (const state of REVIEW_STATES) assert.equal(reviewStateFrom(state), state);
});

/** The route for a place and target, written out here rather than shared with the fixture. */
function routeFor(place: VenuePlace, target: { planId?: string; requestKey?: string } | null): string {
  if (target?.planId !== undefined) return `/app/venue/plans/${target.planId}`;
  if (target?.requestKey !== undefined) return `/app/venue/given/${target.requestKey}`;
  return {
    home: "/app/venue", give: "/app/venue/give", plans: "/app/venue/plans", insights: "/app/venue/insights",
    team: "/app/venue/team", record: "/app/venue/team/record", account: "/app/venue/account",
  }[place];
}

test("each review address is exactly the route for its place and target followed by its query, and every state has one", () => {
  assert.equal(REVIEW_ADDRESSES.length, 27);
  const paths = new Set<string>();
  for (const row of REVIEW_ADDRESSES) {
    const query = new URLSearchParams(Object.entries(row.query)).toString();
    assert.equal(row.path, routeFor(row.place, row.target) + (query ? `?${query}` : ""), row.path);
    assert.ok(!paths.has(row.path), `${row.path} appears once`);
    paths.add(row.path);
    // The state named in the query is the state the row renders; no state means resting.
    assert.equal(reviewStateFrom(row.query.state), row.state, row.path);
    if (row.target?.planId !== undefined) assert.equal(row.place, "plans", row.path);
    if (row.target?.requestKey !== undefined) assert.equal(row.place, "give", row.path);
    // And it opens: the place is the persona's, and the target resolves.
    const view = reviewVenueConsole(row.state);
    assert.ok(view.frame.places.includes(row.place), `${row.path}: ${row.place} is open to ${view.frame.viewer.role}`);
    assert.deepEqual(view.frame.places, placesFor(view.frame.viewer.role), row.path);
    if (row.target?.planId !== undefined) assert.ok(Object.hasOwn(view.details, row.target.planId), row.path);
    if (row.target?.requestKey !== undefined) {
      assert.equal(row.target.requestKey, REVIEW_GIVEN_KEY, row.path);
      assert.ok(view.given, row.path);
    }
  }
  for (const state of REVIEW_STATES) assert.ok(REVIEW_ADDRESSES.some(row => row.state === state), `${state} has an address`);
  // The lab's sixteen states come first, each once.
  const labs = REVIEW_ADDRESSES.slice(0, 16).map(row => row.lab);
  assert.ok(labs.every(lab => lab !== null));
  assert.equal(new Set(labs).size, 16);
  assert.ok(REVIEW_ADDRESSES.slice(16).every(row => row.lab === null));
});
