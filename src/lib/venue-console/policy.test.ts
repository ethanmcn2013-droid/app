import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { VENUE_EDITION_COUPLE_ACCESS_DAYS } from "../venue-access-term";
import { parseManifest } from "../venue-issuance/protocol";
import { VENUE_ROLES, type VenueRole, type VenueStanding } from "./model";
import {
  allowanceLeft, allowanceYear, countedInYear, daysLeftAtLeast, daysToStart, decideIssue, eligibilityOpen,
  eligibilityReference, irishDay, issuingStatus, medianDays, PLAN_EMAIL_ALLOWED, placesFor, RATE_MAX_PLANS,
  RATE_WINDOW_MS, rateRetryAt, runsUntilAtLeast, SEND_MAX_PER_HOUR, standingPermits, standingShownTo,
  startedOnFromInstant, USE_MARKS_SHOWN, validateGiveInput, VENUE_CONSOLE_TIME_ZONE, type IssueFacts,
} from "./policy";

const STANDINGS: readonly VenueStanding[] = ["active", "pilot", "payment_due", "cancelled"];
const NOW = Date.parse("2027-04-14T10:00:00.000Z");

// ── Allowance ────────────────────────────────────────────────────────────

test("the allowance year starts on the joined day and renews on its anniversary", () => {
  const joined = "2027-03-15";
  assert.deepEqual(allowanceYear(joined, "2027-03-15"), { start: "2027-03-15", renews: "2028-03-15" }, "the joined day itself");
  assert.deepEqual(allowanceYear(joined, "2028-03-14"), { start: "2027-03-15", renews: "2028-03-15" }, "the day before the anniversary");
  assert.deepEqual(allowanceYear(joined, "2028-03-15"), { start: "2028-03-15", renews: "2029-03-15" }, "the anniversary itself");
  assert.deepEqual(allowanceYear(joined, "2027-03-01"), { start: "2027-03-15", renews: "2028-03-15" }, "before the joined day, the first year");

  // Joined on 29 February: the anniversary falls back to 28 February in other years.
  const leap = "2028-02-29";
  assert.deepEqual(allowanceYear(leap, "2029-02-27"), { start: "2028-02-29", renews: "2029-02-28" });
  assert.deepEqual(allowanceYear(leap, "2029-02-28"), { start: "2029-02-28", renews: "2030-02-28" });
  assert.deepEqual(allowanceYear(leap, "2032-02-28"), { start: "2031-02-28", renews: "2032-02-29" });
  assert.deepEqual(allowanceYear(leap, "2032-02-29"), { start: "2032-02-29", renews: "2033-02-28" });

  assert.throws(() => allowanceYear("2027-02-30", "2027-03-01"));
  assert.throws(() => allowanceYear(joined, "today"));
});

test("a plan counts in the year of its Irish creation day, and not once withdrawn", () => {
  const first = allowanceYear("2026-09-01", "2027-08-31");
  const second = allowanceYear("2026-09-01", "2027-09-01");
  assert.deepEqual(first, { start: "2026-09-01", renews: "2027-09-01" });

  // 23:30 UTC on the last day of the year is 00:30 on the first day of the next, in Irish summer time.
  const lateOnTheLastDay = Date.parse("2027-08-31T23:30:00.000Z");
  assert.equal(irishDay(lateOnTheLastDay), "2027-09-01");
  assert.equal(countedInYear([{ createdAt: lateOnTheLastDay, withdrawn: false }], first), 0);
  assert.equal(countedInYear([{ createdAt: lateOnTheLastDay, withdrawn: false }], second), 1);

  const earlierThatEvening = Date.parse("2027-08-31T22:30:00.000Z");
  assert.equal(countedInYear([{ createdAt: earlierThatEvening, withdrawn: false }], first), 1);

  // A withdrawn plan gives its place back.
  assert.equal(countedInYear([{ createdAt: earlierThatEvening, withdrawn: true }], first), 0);
  assert.equal(countedInYear([
    { createdAt: Date.parse("2026-09-01T08:00:00.000Z"), withdrawn: false },
    { createdAt: Date.parse("2027-01-10T12:00:00.000Z"), withdrawn: false },
    { createdAt: Date.parse("2027-01-11T12:00:00.000Z"), withdrawn: true },
    { createdAt: Date.parse("2026-08-31T22:59:00.000Z"), withdrawn: false },
  ], first), 2, "a plan made at 23:59 Irish time on the day before the year is in the year before");
});

test("what is left never goes below zero", () => {
  assert.equal(allowanceLeft(80, 10), 70);
  assert.equal(allowanceLeft(80, 80), 0);
  assert.equal(allowanceLeft(80, 85), 0);
  assert.equal(allowanceLeft(80, -5), 80);
  assert.equal(allowanceLeft(0, 0), 0);
  assert.equal(allowanceLeft(Number.NaN, 3), 0);
  assert.equal(allowanceLeft(Number.POSITIVE_INFINITY, 3), 0);
  assert.equal(allowanceLeft(80, 2.5), 80);
});

// ── The gate ─────────────────────────────────────────────────────────────

function passing(overrides: Partial<IssueFacts> = {}): IssueFacts {
  return {
    role: "owner",
    consoleWritesAllowed: true,
    issuance: { on: true, environment: "internal_test" },
    organisationEnvironment: "internal_test",
    standing: "active",
    eligibility: { startsAt: NOW - 1000, endsAt: NOW + 1000 },
    allowance: 80,
    countedThisYear: 10,
    recentCreatedAt: [],
    recentSends: 0,
    count: 3,
    emailPlans: 1,
    emailConfigured: true,
    now: NOW,
    ...overrides,
  };
}

const FULL_HOUR = Array.from({ length: RATE_MAX_PLANS }, (_, index) => NOW - RATE_WINDOW_MS + (index + 1) * 1000);

test("the gate checks in its fixed order and the first failure wins", () => {
  const breaks: ReadonlyArray<[string, Partial<IssueFacts>]> = [
    ["not_allowed", { role: "viewer" }],
    ["switched_off", { consoleWritesAllowed: false }],
    ["issuing_unavailable", { issuance: { on: false } }],
    ["too_many", { count: 26 }],
    ["standing_closed", { standing: "cancelled" }],
    ["issuing_unavailable", { eligibility: { startsAt: NOW + 1, endsAt: NOW + 2 } }],
    ["email_unavailable", { emailConfigured: false }],
    ["limit_reached", { countedThisYear: 80 }],
    ["rate_limited", { recentCreatedAt: FULL_HOUR }],
  ];

  // Everything broken at once, then mended one by one in order: each answer is the next check's.
  for (let mended = 0; mended <= breaks.length; mended += 1) {
    let facts = passing();
    for (const [, broken] of breaks.slice(mended)) facts = { ...facts, ...broken };
    const answer = decideIssue(facts);
    if (mended === breaks.length) {
      assert.equal(answer.ok, true);
    } else {
      assert.equal(answer.ok, false);
      if (!answer.ok) assert.equal(answer.reason, breaks[mended][0], `after mending ${mended}`);
    }
  }

  // Each break alone gives its own reason.
  for (const [reason, broken] of breaks) {
    const answer = decideIssue(passing(broken));
    assert.equal(answer.ok ? "ok" : answer.reason, reason, JSON.stringify(broken));
  }
});

test("the gate's other refusals and its permit", () => {
  const mismatched = decideIssue(passing({ issuance: { on: true, environment: "production" } }));
  assert.equal(mismatched.ok ? "ok" : mismatched.reason, "issuing_unavailable", "the switch's environment must be the organisation's");

  for (const [count, emailPlans] of [[0, 0], [2.5, 0], [3, 4], [3, -1], [3, 0.5]]) {
    const answer = decideIssue(passing({ count, emailPlans }));
    assert.equal(answer.ok ? "ok" : answer.reason, "too_many", `${count} with ${emailPlans}`);
  }

  const reached = decideIssue(passing({ countedThisYear: 78 }));
  assert.deepEqual(reached, { ok: false, reason: "limit_reached", left: 2, limit: 80 });

  const sends = decideIssue(passing({ recentSends: SEND_MAX_PER_HOUR }));
  assert.deepEqual(sends, { ok: false, reason: "rate_limited", retryAt: NOW + RATE_WINDOW_MS });
  assert.equal(decideIssue(passing({ recentSends: SEND_MAX_PER_HOUR, emailPlans: 0 })).ok, true, "a handed-over plan sends nothing");
  assert.equal(decideIssue(passing({ emailConfigured: false, emailPlans: 0 })).ok, true);

  const rated = decideIssue(passing({ recentCreatedAt: FULL_HOUR }));
  assert.deepEqual(rated, { ok: false, reason: "rate_limited", retryAt: rateRetryAt(FULL_HOUR, 3, NOW) });

  const allowed = decideIssue(passing({ count: 25, emailPlans: 25 }));
  assert.equal(allowed.ok, true);
  if (allowed.ok) {
    assert.equal(allowed.permit.count, 25);
    assert.equal(allowed.permit.environment, "internal_test");
    assert.equal(Object.isFrozen(allowed.permit), true);
  }
  for (const standing of ["pilot", "payment_due"] as const) assert.equal(decideIssue(passing({ standing })).ok, true, standing);
  for (const role of ["owner", "coordinator"] as const) assert.equal(decideIssue(passing({ role })).ok, true, role);
});

test("issuingStatus agrees with decideIssue for every combination of its facts", () => {
  const issuances: IssueFacts["issuance"][] = [{ on: false }, { on: true, environment: "internal_test" }, { on: true, environment: "production" }];
  let combinations = 0;
  for (const role of VENUE_ROLES) for (const consoleWritesAllowed of [true, false]) for (const issuance of issuances)
  for (const organisationEnvironment of ["internal_test", "production"] as const) for (const standing of STANDINGS)
  for (const open of [true, false]) for (const countedThisYear of [10, 79, 80, 90]) {
    combinations += 1;
    const facts = passing({
      role, consoleWritesAllowed, issuance, organisationEnvironment, standing, countedThisYear,
      eligibility: open ? { startsAt: NOW, endsAt: NOW + 1 } : { startsAt: NOW - 2, endsAt: NOW },
      count: 1, emailPlans: 0,
    });
    const decided = decideIssue(facts);
    const status = issuingStatus(facts);
    const label = JSON.stringify({ role, consoleWritesAllowed, issuance, organisationEnvironment, standing, open, countedThisYear });
    assert.equal(status.available, decided.ok, label);
    if (decided.ok) assert.equal(status.reason, null, label);
    else assert.equal(status.reason, decided.reason === "not_allowed" ? null : decided.reason, label);
  }
  assert.equal(combinations, 3 * 2 * 3 * 2 * 4 * 2 * 4);
});

// ── Standing, email, pages ───────────────────────────────────────────────

test("only cancelled closes giving, and cancelled refuses give, resend and reveal and permits withdraw", () => {
  for (const standing of ["active", "pilot", "payment_due"] as const) {
    for (const action of ["give", "resend", "reveal", "withdraw"] as const) assert.equal(standingPermits(action, standing), true, `${standing} ${action}`);
  }
  assert.equal(standingPermits("give", "cancelled"), false);
  assert.equal(standingPermits("resend", "cancelled"), false);
  assert.equal(standingPermits("reveal", "cancelled"), false);
  assert.equal(standingPermits("withdraw", "cancelled"), true);
});

test("non-owners are shown active for payment due and pilot", () => {
  for (const standing of STANDINGS) assert.equal(standingShownTo("owner", standing), standing);
  for (const role of ["coordinator", "viewer"] as const) {
    assert.equal(standingShownTo(role, "payment_due"), "active");
    assert.equal(standingShownTo(role, "pilot"), "active");
    assert.equal(standingShownTo(role, "active"), "active");
    assert.equal(standingShownTo(role, "cancelled"), "cancelled");
  }
});

test("PLAN_EMAIL_ALLOWED is false in this build", () => {
  assert.equal(PLAN_EMAIL_ALLOWED, false);
});

test("each role has exactly its pages", () => {
  const expected: Record<VenueRole, string[]> = {
    owner: ["home", "give", "plans", "insights", "team", "record", "account"],
    coordinator: ["home", "give", "plans", "insights", "team", "account"],
    viewer: ["home", "insights"],
  };
  for (const role of VENUE_ROLES) assert.deepEqual([...placesFor(role)], expected[role], role);
});

test("use marks are off in this build", () => {
  assert.equal(USE_MARKS_SHOWN, false);
});

// ── Rate ─────────────────────────────────────────────────────────────────

test("the rate limit names when it opens", () => {
  assert.equal(rateRetryAt([], 25, NOW), NOW, "room already");
  assert.equal(rateRetryAt(FULL_HOUR.slice(1), 1, NOW), NOW, "49 made, one more fits");
  // The oldest plan in the hour leaves at its time plus the window.
  assert.equal(rateRetryAt(FULL_HOUR, 1, NOW), FULL_HOUR[0] + RATE_WINDOW_MS);
  assert.equal(rateRetryAt(FULL_HOUR, 1, NOW), NOW + 1000);
  assert.equal(rateRetryAt(FULL_HOUR, 3, NOW), NOW + 3000, "three must leave for three to fit");
  // Plans made before the hour, or after now, do not count.
  const stale = [NOW - RATE_WINDOW_MS, NOW - RATE_WINDOW_MS - 5, NOW + 10];
  assert.equal(rateRetryAt([...stale, ...FULL_HOUR.slice(1)], 1, NOW), NOW);
  assert.equal(rateRetryAt([...FULL_HOUR].reverse(), 1, NOW), NOW + 1000, "order does not matter");
});

// ── The term ─────────────────────────────────────────────────────────────

test("a start instant becomes its UTC day", () => {
  assert.equal(startedOnFromInstant(1812583817000), "2027-06-09");
  assert.equal(startedOnFromInstant(Date.parse("2027-06-09T23:59:59.999Z")), "2027-06-09");
  assert.equal(startedOnFromInstant(Date.parse("2027-06-09T23:30:00.000Z")), "2027-06-09", "the UTC day, never the later Irish day");
  assert.throws(() => startedOnFromInstant(Number.NaN));
  assert.throws(() => startedOnFromInstant(Number.POSITIVE_INFINITY));
});

test("a plan runs at least 548 days from its start, and days left never go below zero", () => {
  assert.equal(VENUE_EDITION_COUPLE_ACCESS_DAYS, 548);
  assert.equal(runsUntilAtLeast("2027-06-09"), "2028-12-08");
  assert.equal(runsUntilAtLeast("2027-01-01"), "2028-07-02");
  assert.equal(daysLeftAtLeast("2027-06-09", "2027-06-09"), 548);
  assert.equal(daysLeftAtLeast("2027-06-09", "2028-12-07"), 1);
  assert.equal(daysLeftAtLeast("2027-06-09", "2028-12-08"), 0);
  assert.equal(daysLeftAtLeast("2027-06-09", "2029-01-01"), 0);
  assert.throws(() => runsUntilAtLeast("2027-06-31"));
  assert.throws(() => daysLeftAtLeast("2027-06-09", "soon"));
});

test("the days to start are never negative, and the median of any set is at least 0", () => {
  // Made at 23:10 UTC and started at 23:20 UTC the same day.
  const made = Date.parse("2027-06-09T23:10:00.000Z");
  const started = startedOnFromInstant(Date.parse("2027-06-09T23:20:00.000Z"));
  assert.equal(daysToStart(made, started), 0);
  assert.equal(daysToStart(Date.parse("2027-06-01T10:00:00.000Z"), "2027-06-09"), 8);
  assert.equal(daysToStart(Date.parse("2027-06-10T10:00:00.000Z"), "2027-06-09"), 0, "a start before the plan was made reads as 0");

  assert.equal(medianDays([]), 0);
  assert.equal(medianDays([-3, -1]), 0);
  assert.equal(medianDays([-5, 2]), 1);
  assert.equal(medianDays([1, 2]), 2);
  assert.equal(medianDays([1, 2, 3, 4, 100]), 3);
  assert.equal(medianDays([9, 1, 5]), 5);
  for (const values of [[-10], [-1, -2, -3, -4, -5], [0, 0], [-0.4]]) assert.ok(medianDays(values) >= 0, JSON.stringify(values));
});

// ── Eligibility ──────────────────────────────────────────────────────────

test("the eligibility window includes its start and excludes its end", () => {
  const window = { startsAt: 100, endsAt: 200 };
  assert.equal(eligibilityOpen(window, 99), false);
  assert.equal(eligibilityOpen(window, 100), true);
  assert.equal(eligibilityOpen(window, 199), true);
  assert.equal(eligibilityOpen(window, 200), false);
});

test("the eligibility reference parses for the widest sponsor id the protocol allows", () => {
  const widest = `${"a_B-".repeat(23)}z9_-`;
  assert.equal(widest.length, 96);
  const minted = "s-0123456789abcdef";
  for (const sponsorId of [widest, minted]) {
    for (const revision of [1, 2_147_483_647]) {
      const reference = eligibilityReference(sponsorId, revision);
      const manifest = {
        version: 1,
        issuanceId: `vi-${"a1".repeat(16)}`,
        sponsorId,
        sponsorSlug: "glenmara-house",
        sponsorName: "Glenmara House",
        environment: "internal_test",
        issuedAt: NOW,
        eligibility: { kind: "standard", reference, startsAt: NOW - 1000, endsAt: NOW + 1000 },
        tier: "wedding",
        durationDays: 548,
        codes: [{ licenseCodeId: `vlc-${"b2".repeat(16)}`, codeFingerprint: "c3".repeat(32) }],
      };
      const parsed = parseManifest(manifest);
      assert.equal(parsed.eligibility.reference, reference, `${sponsorId} r${revision}`);
      assert.equal(parsed.sponsorId, sponsorId);
    }
  }
  assert.equal(eligibilityReference(minted, 1), "venue-console:v1:s-0123456789abcdef:r1");
});

// ── Give input ───────────────────────────────────────────────────────────

const KEY = "give-request-0001";

function give(plans: unknown[], requestKey: unknown = KEY) {
  return validateGiveInput({ requestKey, plans });
}

test("give input: a label with an address or a code in it is refused", () => {
  for (const label of [
    "VENUE-ABCDE-FGHJK", "venue-abcde-fghjk", "Venue-AbCdE-fGhJk", "Mara venue-abcde-ﬀghj Finn", "mara@example.com", "Mara @ Finn",
  ]) {
    assert.deepEqual(give([{ label, delivery: "code" }]), { ok: false, field: "plans.0.label" }, label);
  }
  // The ligature folds to FF only under JavaScript's upper case.
  assert.equal("venue-abcde-ﬀghj".toUpperCase(), "VENUE-ABCDE-FFGHJ");

  // Full-width letters are not folded by upper case alone; the compatibility form catches them.
  const fullWidth = (text: string) => [...text].map(char => String.fromCharCode(char.charCodeAt(0) + 0xfee0)).join("");
  for (const label of [fullWidth("VENUE-ABCDE-FGHJK"), fullWidth("venue-abcde-fghjk"), `Mara ${fullWidth("VENUE")}-ABCDE-FGHJK`]) {
    assert.doesNotMatch(label.toUpperCase(), /VENUE-/, "upper case alone leaves full-width letters as they are");
    assert.deepEqual(give([{ label, delivery: "code" }]), { ok: false, field: "plans.0.label" }, label);
  }

  // A full-width or small "@" folds to "@" in the compatibility form, so it is refused too.
  for (const label of ["mara＠example.com", "mara﹫example.com"]) {
    assert.equal(label.includes("@"), false, "the plain test alone misses it");
    assert.equal(label.normalize("NFKC"), "mara@example.com");
    assert.deepEqual(give([{ label, delivery: "code" }]), { ok: false, field: "plans.0.label" }, label);
  }

  const accepted = give([{ label: "Ciara and Dónal, Venue hall", delivery: "code" }]);
  assert.equal(accepted.ok, true);
  if (accepted.ok) assert.equal(accepted.plans[0].label, "Ciara and Dónal, Venue hall");
  assert.deepEqual(give([{ label: "   ", delivery: "code" }]), { ok: false, field: "plans.0.label" });
});

test("give input: a label the 0048 CHECK would refuse is refused first", () => {
  // The CHECK is upper(label) NOT GLOB '*VENUE-?????-?????*': SQLite's upper() folds ASCII only, and each ? is any one
  // character. So letters outside the code alphabet still match it, and the validator refuses them before the insert.
  for (const label of ["VENUE-ABCDE-FGHJ1", "venue-hotel-suite", "Venue-north-lawns", "venue-hello-world", "VENUE-ÑÑÑÑÑ-ÑÑÑÑÑ", "Mara venue-12345-67890 Finn"]) {
    assert.deepEqual(give([{ label, delivery: "code" }]), { ok: false, field: "plans.0.label" }, label);
  }
  // SQLite keeps "ß" as one character, so "VENUE-ßABCD-EFGHI" matches the CHECK. JavaScript's upper case would make it
  // "SS" and move every position after it, which is why the mirror folds ASCII letters only.
  assert.equal("venue-ßabcd-efghi".toUpperCase(), "VENUE-SSABCD-EFGHI");
  assert.deepEqual(give([{ label: "venue-ßabcd-efghi", delivery: "code" }]), { ok: false, field: "plans.0.label" });

  // Close to the shape, but not it: these reach the insert, and the CHECK accepts them.
  for (const label of ["Venue hall", "Venue-Grand-Hall", "VENUE-ABCD-EFGHI", "Ciara and Dónal, Venue hall", "Orla and Sean"]) {
    assert.equal(give([{ label, delivery: "code" }]).ok, true, label);
  }
});

test("give input: twenty-six plans are refused, an email plan needs an address, a date must be a real day", () => {
  const one = { label: "Mara & Finn", delivery: "code" };
  assert.equal(give(Array.from({ length: 25 }, () => one)).ok, true);
  assert.deepEqual(give(Array.from({ length: 26 }, () => one)), { ok: false, field: "plans" });
  assert.deepEqual(give([]), { ok: false, field: "plans" });
  assert.deepEqual(give("plans" as unknown as unknown[]), { ok: false, field: "plans" });

  assert.deepEqual(give([{ label: "Mara & Finn", delivery: "email" }]), { ok: false, field: "plans.0.email" });
  assert.deepEqual(give([one, { label: "Mara & Finn", delivery: "email", email: "not an address" }]), { ok: false, field: "plans.1.email" });
  assert.deepEqual(give([{ label: "Mara & Finn", delivery: "email", email: `${"m".repeat(250)}@example.com` }]), { ok: false, field: "plans.0.email" });
  const emailed = give([{ label: "Mara & Finn", delivery: "email", email: "  Mara.Finn@Example.COM " }]);
  assert.equal(emailed.ok, true);
  if (emailed.ok) assert.equal(emailed.plans[0].email, "mara.finn@example.com");
  const handed = give([{ label: "Mara & Finn", delivery: "code", email: "mara@example.com" }]);
  assert.equal(handed.ok, true);
  if (handed.ok) assert.equal(handed.plans[0].email, null, "a plan handed over keeps no address");

  assert.deepEqual(give([{ ...one, weddingDate: "2027-02-30" }]), { ok: false, field: "plans.0.weddingDate" });
  assert.deepEqual(give([{ ...one, weddingDate: "19 September" }]), { ok: false, field: "plans.0.weddingDate" });
  assert.deepEqual(give([{ ...one, weddingDate: 20270919 }]), { ok: false, field: "plans.0.weddingDate" });
  const dated = give([{ ...one, weddingDate: " 2027-09-19 " }, { ...one, weddingDate: "" }, { ...one, weddingDate: null }]);
  assert.equal(dated.ok, true);
  if (dated.ok) assert.deepEqual(dated.plans.map(plan => plan.weddingDate), ["2027-09-19", null, null]);

  assert.deepEqual(give([{ label: "Mara & Finn", delivery: "post" }]), { ok: false, field: "plans.0.delivery" });
  assert.deepEqual(give([null]), { ok: false, field: "plans.0" });
  for (const requestKey of [undefined, "short", "x".repeat(129), "has space in it 0001", 42]) {
    assert.deepEqual(validateGiveInput({ requestKey, plans: [one] }), { ok: false, field: "requestKey" }, String(requestKey));
  }
  assert.deepEqual(validateGiveInput(null), { ok: false, field: "plans" });
  assert.deepEqual(validateGiveInput([]), { ok: false, field: "plans" });
});

// ── Time zone ────────────────────────────────────────────────────────────

test("the console's time zone is the venue time zone", () => {
  const source = readFileSync(new URL("../account/instrumentation/call-site.ts", import.meta.url), "utf8");
  const match = /export const VENUE_TIME_ZONE = "([^"]+)";/.exec(source);
  assert.ok(match, "VENUE_TIME_ZONE is declared in call-site.ts");
  assert.equal(VENUE_CONSOLE_TIME_ZONE, match[1]);
});
