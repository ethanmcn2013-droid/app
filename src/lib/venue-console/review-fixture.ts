/**
 * Review-mode fixture for the venue console (DESIGN.md section 7.5).
 * INVENTED: no real venue, couple, address or code. This repository is public.
 *
 * Every console screen renders from this in demo and review mode, so the
 * whole surface can be opened without a database, a session or a sign-in.
 * It builds the same section 6 types a live read builds, through the same
 * `toVenue...` builders and the same policy functions, so a review screen
 * cannot show a field or an offer the live console would not.
 *
 * Glenmara House is the invented venue this repository's tests and labs
 * already use. Addresses use example.com and glenmara.example. The codes in
 * `reviewPlanHandover` have the real shape and were typed by hand for this
 * file: they were never minted and unlock nothing. They are never part of
 * `ReviewConsole`.
 *
 * The allowance is 80, the founder's 80 plans a year (2 December 2026), which
 * replaces Studio's earlier unlimited terms (answered 3 December 2026).
 *
 * Pure: imports nothing from the server (pin P12 console). Views leave this
 * file only through the `toVenue...` builders (pin P16).
 */
import {
  behaviourTotal, canWithdrawPlan, resendAvailableAtMs, venueRate, venueRoleCan,
  type VenuePlanState, type VenueRole, type VenueStanding, type VenueTotal,
} from "./model";
import {
  allowanceLeft, allowanceYear, countedInYear, daysLeftAtLeast, daysToStart, irishDay, issuingStatus, medianDays,
  PLAN_EMAIL_ALLOWED, placesFor, planNext, planOffers, runsUntilAtLeast, standingShownTo, TYPICAL_DAYS_MIN_SAMPLE,
  type PlanOfferFacts,
} from "./policy";
import {
  HQ_SUPPORT_ACTOR, shownRecipient, staffDisplayName, toVenueAccountView, toVenueAllowanceView, toVenueConsoleFrame,
  toVenueInsightsView, toVenueInvitationLine, toVenuePlanDetail, toVenuePlanLine, toVenueRecordEntry, toVenueRecordPage,
  toVenueStaffLine, toVenueTeamView, toVenueUseView, venueRecordText,
  type VenueAccountView, type VenueAllowanceView, type VenueConsoleFrame, type VenueHandover, type VenueInsightsView,
  type VenuePlace, type VenuePlanDetail, type VenuePlanLine, type VenueRecordEntry, type VenueRecordFill,
  type VenueRecordPage, type VenueTeamView, type VenueUseView,
} from "./view-model";

/** Wednesday 14 April 2027, 10:40, Irish time. */
export const REVIEW_NOW = "2027-04-14T10:40:00+01:00";
const NOW_MS = Date.parse(REVIEW_NOW);
const TODAY = irishDay(NOW_MS);

const VENUE_NAME = "Glenmara House";
const JOINED_ON = "2027-03-01";
const ALLOWANCE = 80;
/** HQ's window for these terms: the venue's first year. */
const ELIGIBILITY = { startsAt: Date.parse("2027-03-01T00:00:00Z"), endsAt: Date.parse("2028-03-01T00:00:00Z") };

const iso = (instant: string | number) => new Date(instant).toISOString();

// ── People ───────────────────────────────────────────────────────────────

type Person = Readonly<{ memberRef: string; name: string; initials: string; role: VenueRole; address: string; joinedOn: string }>;

const ROISIN: Person = { memberRef: "s-roisin", name: "Róisín Kehoe", initials: "RK", role: "owner", address: "roisin@glenmara.example", joinedOn: "2027-03-01" };
const DARA: Person = { memberRef: "s-dara", name: "Dara Flynn", initials: "DF", role: "coordinator", address: "dara@glenmara.example", joinedOn: "2027-03-02" };
const PAULINE: Person = { memberRef: "s-pauline", name: "Pauline Hayes", initials: "PH", role: "viewer", address: "accounts@glenmara.example", joinedOn: "2027-03-09" };
const STAFF: readonly Person[] = [ROISIN, DARA, PAULINE];

// ── Plans, newest first ──────────────────────────────────────────────────

type PlanRow = Readonly<{
  id: string; label: string; weddingDate: string | null; delivery: "email" | "code"; address: string | null;
  state: VenuePlanState; madeAt: string; madeBy: string;
  sentAt?: string; failedAt?: string; startedOn?: string; withdrawnAt?: string; withdrawnBy?: string; sendUnconfirmed?: true;
}>;

const PLANS: readonly PlanRow[] = [
  { id: "p-11", label: "Emma & Oisín", weddingDate: null, delivery: "email", address: "emma@example.com", state: "sent",
    madeAt: "2027-04-14T09:58:00+01:00", sentAt: "2027-04-14T09:58:00+01:00", madeBy: DARA.name },
  { id: "p-10", label: "Niamh & Ruairí", weddingDate: "2028-05-21", delivery: "code", address: null, state: "ready",
    madeAt: "2027-04-13T16:20:00+01:00", madeBy: DARA.name },
  { id: "p-09", label: "Clodagh & Marcus", weddingDate: "2027-10-16", delivery: "email", address: "clodagh@example.com", state: "send_failed",
    madeAt: "2027-04-12T11:05:00+01:00", failedAt: "2027-04-12T11:06:00+01:00", madeBy: DARA.name },
  { id: "p-08", label: "Sadhbh & Eoin", weddingDate: "2027-08-28", delivery: "email", address: "sadhbh@example.com", state: "sent",
    madeAt: "2027-04-06T14:30:00+01:00", sentAt: "2027-04-06T14:30:00+01:00", madeBy: ROISIN.name },
  // Sent, and a later send whose claim never settled: shown as unconfirmed.
  { id: "p-07", label: "Laura & Pádraig", weddingDate: "2027-07-24", delivery: "email", address: "laura@example.com", state: "sent",
    madeAt: "2027-03-29T10:15:00+01:00", sentAt: "2027-03-29T10:15:00+01:00", madeBy: DARA.name, sendUnconfirmed: true },
  { id: "p-06", label: "Kate & Daniel", weddingDate: "2027-12-05", delivery: "email", address: "kate@example.com", state: "withdrawn",
    madeAt: "2027-03-18T12:00:00+00:00", sentAt: "2027-03-18T12:00:00+00:00", withdrawnAt: "2027-03-26T09:12:00+00:00",
    madeBy: DARA.name, withdrawnBy: ROISIN.name },
  { id: "p-05", label: "Róisín & James", weddingDate: "2028-02-14", delivery: "email", address: "james@example.com", state: "redeemed",
    madeAt: "2027-03-15T15:40:00+00:00", sentAt: "2027-03-15T15:40:00+00:00", startedOn: "2027-03-17", madeBy: DARA.name },
  { id: "p-04", label: "Aisling & Tom", weddingDate: "2027-07-03", delivery: "code", address: null, state: "redeemed",
    madeAt: "2027-03-08T11:30:00+00:00", startedOn: "2027-03-08", madeBy: ROISIN.name },
  { id: "p-03", label: "Nora & Cian", weddingDate: "2027-06-12", delivery: "email", address: "nora@example.com", state: "redeemed",
    madeAt: "2027-03-05T09:20:00+00:00", sentAt: "2027-03-05T09:20:00+00:00", startedOn: "2027-03-06", madeBy: DARA.name },
  { id: "p-02", label: "Mara & Finn", weddingDate: "2027-09-19", delivery: "email", address: "mara@example.com", state: "redeemed",
    madeAt: "2027-03-03T10:12:00+00:00", sentAt: "2027-03-03T10:12:00+00:00", startedOn: "2027-03-04", madeBy: DARA.name },
  { id: "p-01", label: "Ciara & Shane", weddingDate: "2027-05-08", delivery: "email", address: "ciara@example.com", state: "redeemed",
    madeAt: "2027-03-02T13:45:00+00:00", sentAt: "2027-03-02T13:45:00+00:00", startedOn: "2027-03-02", madeBy: ROISIN.name },
];

/** The plan the given state has just made: the lab's `justGivenId`, given as a code and ready to hand over. */
const GIVEN_PLAN_ID = "p-10";

// ── Invitations and the record ───────────────────────────────────────────

const INVITATIONS = [
  { invitationRef: "i-weddings", email: "weddings@glenmara.example", role: "coordinator", sentOn: "2027-04-12", expiresOn: "2027-04-19",
    by: ROISIN.name, state: "pending" },
  { invitationRef: "i-events", email: "events@glenmara.example", role: "viewer", sentOn: "2027-03-30", expiresOn: "2027-04-06",
    by: ROISIN.name, state: "expired" },
] as const;

type EntryRow = Readonly<{ at: string; dayOnly?: true; actor: string; kind: VenueRecordEntry["kind"]; fill: VenueRecordFill; planRef?: string }>;

/** Newest first. A couple starting is recorded by its day, never its hour. */
const ENTRIES: readonly EntryRow[] = [
  { at: "2027-04-14T09:58:00+01:00", actor: DARA.name, kind: "plan_sent", fill: { label: "Emma & Oisín" }, planRef: "p-11" },
  { at: "2027-04-13T16:20:00+01:00", actor: DARA.name, kind: "plan_issued", fill: { label: "Niamh & Ruairí", delivery: "code" }, planRef: "p-10" },
  { at: "2027-04-12T14:02:00+01:00", actor: ROISIN.name, kind: "staff_invited", fill: { role: "coordinator" } },
  { at: "2027-04-12T11:06:00+01:00", actor: DARA.name, kind: "plan_send_failed", fill: { label: "Clodagh & Marcus" }, planRef: "p-09" },
  { at: "2027-04-09T15:30:00+01:00", actor: HQ_SUPPORT_ACTOR, kind: "hq_view", fill: {} },
  { at: "2027-04-06T14:30:00+01:00", actor: ROISIN.name, kind: "plan_sent", fill: { label: "Sadhbh & Eoin" }, planRef: "p-08" },
  { at: "2027-03-30T11:00:00+01:00", actor: ROISIN.name, kind: "staff_invited", fill: { role: "viewer" } },
  { at: "2027-03-29T10:15:00+01:00", actor: DARA.name, kind: "plan_sent", fill: { label: "Laura & Pádraig" }, planRef: "p-07" },
  { at: "2027-03-26T09:12:00+00:00", actor: ROISIN.name, kind: "plan_withdrawn", fill: { label: "Kate & Daniel" }, planRef: "p-06" },
  { at: "2027-03-17", dayOnly: true, actor: "Róisín & James", kind: "plan_redeemed", fill: {}, planRef: "p-05" },
  { at: "2027-03-09T10:00:00+00:00", actor: PAULINE.name, kind: "staff_joined", fill: { role: "viewer" } },
  { at: "2027-03-01T09:00:00+00:00", actor: ROISIN.name, kind: "staff_joined", fill: { role: "owner" } },
];

// ── States ───────────────────────────────────────────────────────────────

/** Every state the console must render, by name. Each has an address in `REVIEW_ADDRESSES`. */
export const REVIEW_STATES = [
  "resting", "first-run", "owner", "payment-due", "cancelled", "pilot", "issuing-unavailable",
  "email-unavailable", "email-held", "limit-reached", "use-counted", "viewer", "given", "loading",
] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

export type ReviewConsole = Readonly<{
  frame: VenueConsoleFrame;
  plans: readonly VenuePlanLine[];                       // empty for a viewer
  details: Readonly<Record<string, VenuePlanDetail>>;    // by plan id; empty for a viewer
  insights: VenueInsightsView;                           // use is "counted" only in the use-counted state
  team: VenueTeamView | null;
  account: VenueAccountView | null;
  record: VenueRecordPage | null;
  given: ReadonlyArray<VenuePlanLine> | null;            // the given page's lines, in request order; given state only
}>;

/** Has the request-key shape. In review the given page opens for this key only. */
export const REVIEW_GIVEN_KEY = "review-given-sample-key";

type Scenario = Readonly<{
  person: Person;
  standing: VenueStanding;
  issuanceOn: boolean;
  emailAvailable: boolean;
  /** Plans given this allowance year, when the list shown is not the whole year. */
  countedThisYear?: number;
  firstRun?: true;
  useCounted?: true;
  given?: true;
}>;

/**
 * Payment due, cancelled and pilot use the owner persona, because a
 * coordinator is shown "active" for payment due and pilot (decision 7, D46).
 * Couple email follows `PLAN_EMAIL_ALLOWED` everywhere but two states:
 * email-held shows the held email look, email-unavailable shows email not set up.
 */
function scenarioFor(state: ReviewState): Scenario {
  const resting: Scenario = { person: DARA, standing: "active", issuanceOn: true, emailAvailable: PLAN_EMAIL_ALLOWED };
  switch (state) {
    case "first-run": return { ...resting, person: ROISIN, firstRun: true };
    case "owner": return { ...resting, person: ROISIN };
    case "payment-due": return { ...resting, person: ROISIN, standing: "payment_due" };
    case "cancelled": return { ...resting, person: ROISIN, standing: "cancelled" };
    case "pilot": return { ...resting, person: ROISIN, standing: "pilot" };
    case "issuing-unavailable": return { ...resting, issuanceOn: false };
    case "email-unavailable": return { ...resting, emailAvailable: false };
    case "email-held": return { ...resting, emailAvailable: true };
    // A venue that has given all eighty this year; the list shows its newest eleven.
    case "limit-reached": return { ...resting, countedThisYear: ALLOWANCE };
    case "use-counted": return { ...resting, useCounted: true };
    case "viewer": return { ...resting, person: PAULINE };
    case "given": return { ...resting, given: true };
    default: return resting;
  }
}

function resendAvailableAt(row: PlanRow): string | null {
  const at = resendAvailableAtMs({ state: row.state, delivery: row.delivery, lastSentAtMs: row.sentAt ? Date.parse(row.sentAt) : null });
  return at !== null && at > NOW_MS ? iso(at) : null;
}

function offerFacts(row: PlanRow, scenario: Scenario): PlanOfferFacts {
  return {
    role: scenario.person.role,
    standing: scenario.standing,
    consoleWritesAllowed: true,
    issuanceOn: scenario.issuanceOn,
    emailAvailable: scenario.emailAvailable,
    state: row.state,
    delivery: row.delivery,
    weddingDate: row.weddingDate,
    resendOpen: resendAvailableAt(row) === null,
    sendUnconfirmed: row.sendUnconfirmed === true,
  };
}

function planLine(row: PlanRow, scenario: Scenario): VenuePlanLine {
  return toVenuePlanLine({
    id: row.id,
    label: row.label,
    weddingDate: row.weddingDate,
    delivery: row.delivery,
    state: row.state,
    madeAt: iso(row.madeAt),
    startedOn: row.startedOn ?? null,
    withdrawnAt: row.withdrawnAt ? iso(row.withdrawnAt) : null,
    resendAvailableAt: resendAvailableAt(row),
    runsUntilAtLeast: row.startedOn ? runsUntilAtLeast(row.startedOn) : null,
    daysLeftAtLeast: row.startedOn ? daysLeftAtLeast(row.startedOn, TODAY) : null,
    next: planNext(offerFacts(row, scenario)),
    sendUnconfirmed: row.sendUnconfirmed === true,
  });
}

function planDetail(row: PlanRow, scenario: Scenario): VenuePlanDetail {
  const line = planLine(row, scenario);
  const offers = planOffers(offerFacts(row, scenario));
  return toVenuePlanDetail({
    ...line,
    recipientEmail: shownRecipient({
      recipientEmail: row.address,
      startObservedAt: row.startedOn ? Date.parse(`${row.startedOn}T00:00:00Z`) : null,
      withdrawnAt: row.withdrawnAt ? Date.parse(row.withdrawnAt) : null,
    }),
    sentAt: row.sentAt ? iso(row.sentAt) : null,
    failedAt: row.failedAt ? iso(row.failedAt) : null,
    madeBy: staffDisplayName(row.madeBy),
    withdrawnBy: row.withdrawnBy ? staffDisplayName(row.withdrawnBy) : null,
    sharedTimeline: null,
    canResend: offers.canResend,
    canWithdraw: offers.canWithdraw,
    canHandOver: offers.canHandOver,
    canCorrectAddress: offers.canCorrectAddress,
    canAddDate: offers.canAddDate,
  });
}

function allowanceView(rows: readonly PlanRow[], scenario: Scenario): VenueAllowanceView {
  const year = allowanceYear(JOINED_ON, TODAY);
  const given = scenario.countedThisYear ??
    countedInYear(rows.map(row => ({ createdAt: Date.parse(row.madeAt), withdrawn: row.state === "withdrawn" })), year);
  return toVenueAllowanceView({
    limit: ALLOWANCE, given, left: allowanceLeft(ALLOWANCE, given), yearStart: year.start, renewsOn: year.renews, moreAsked: false,
  });
}

function frameFor(rows: readonly PlanRow[], lines: readonly VenuePlanLine[], scenario: Scenario): VenueConsoleFrame {
  const role = scenario.person.role;
  const allowance = allowanceView(rows, scenario);
  const count = (...states: VenuePlanState[]) => lines.filter(line => states.includes(line.state)).length;
  return toVenueConsoleFrame({
    now: iso(NOW_MS),
    sample: true,
    venue: { name: VENUE_NAME, since: JOINED_ON },
    viewer: { name: staffDisplayName(scenario.person.name), initials: scenario.person.initials, role },
    places: placesFor(role),
    standing: standingShownTo(role, scenario.standing),
    issuing: issuingStatus({
      role,
      consoleWritesAllowed: true,
      issuance: scenario.issuanceOn ? { on: true, environment: "internal_test" } : { on: false },
      organisationEnvironment: "internal_test",
      standing: scenario.standing,
      eligibility: ELIGIBILITY,
      allowance: allowance.limit,
      countedThisYear: allowance.given,
      now: NOW_MS,
    }),
    email: { available: scenario.emailAvailable },
    allowance,
    // Counted from the lines this reader is sent; never for a viewer.
    shelf: venueRoleCan(role, "plans.view")
      ? {
        made: lines.length,
        given: lines.length - count("withdrawn"),
        started: count("redeemed"),
        waiting: count("ready", "sent", "send_failed"),
        ready: count("ready"),
        sent: count("sent"),
        notDelivered: count("send_failed"),
        withdrawn: count("withdrawn"),
      }
      : null,
  });
}

/** Closed Irish days from the counted-from day through yesterday, and whole weeks, as marks only. */
function countedUse(): VenueUseView {
  const countedFrom = "2027-03-15";
  const countedThrough = "2027-04-13";
  const days: Array<{ day: string; planning: boolean }> = [];
  for (let at = Date.parse(`${countedFrom}T00:00:00Z`); at <= Date.parse(`${countedThrough}T00:00:00Z`); at += 86_400_000) {
    const day = iso(at).slice(0, 10);
    // Two quiet days a week, and the lab's quiet Thursday in the last week.
    const weekday = new Date(at).getUTCDay();
    days.push({ day, planning: weekday !== 0 && weekday !== 1 && day !== "2027-04-08" });
  }
  const weeks = ["2027-03-15", "2027-03-22", "2027-03-29", "2027-04-05"].map(weekStart => ({ weekStart, planning: true }));
  return toVenueUseView({ state: "counted", countedFrom, countedThrough, days, weeks });
}

/** The suppression rules of DESIGN.md 6.3, over the fixture's rows. */
function insightsFor(rows: readonly PlanRow[], scenario: Scenario): VenueInsightsView {
  const kept = rows.filter(row => row.state !== "withdrawn");
  const started = kept.filter(row => row.state === "redeemed");
  const email = kept.filter(row => row.delivery === "email");
  const handed = kept.filter(row => row.delivery === "code");
  const startedTotal = behaviourTotal(started.length);
  const waiting: VenueTotal = startedTotal.withheld ? { withheld: true } : { withheld: false, count: kept.length - started.length };
  const emailed = venueRate(email.filter(row => row.state === "redeemed").length, email.length);
  const handedRate = venueRate(handed.filter(row => row.state === "redeemed").length, handed.length);
  const days = started.map(row => daysToStart(Date.parse(row.madeAt), row.startedOn as string));
  return toVenueInsightsView({
    totals: { given: kept.length, withdrawn: rows.length - kept.length, started: startedTotal, waiting },
    startedRate: venueRate(started.length, kept.length),
    byDelivery: emailed.withheld || handedRate.withheld
      ? { emailed: { withheld: true }, handed: { withheld: true } }
      : { emailed, handed: handedRate },
    typicalDaysToStart: days.length < TYPICAL_DAYS_MIN_SAMPLE ? { withheld: true } : { withheld: false, days: medianDays(days) },
    use: scenario.useCounted ? countedUse() : { state: "not_counted" },
  });
}

function entryFor(row: EntryRow): VenueRecordEntry {
  return toVenueRecordEntry({
    at: row.dayOnly ? row.at : iso(row.at),
    dayOnly: row.dayOnly === true,
    actor: row.actor,
    kind: row.kind,
    text: venueRecordText(row.kind, row.fill),
    planRef: row.planRef ?? null,
  });
}

function teamFor(scenario: Scenario, entries: readonly VenueRecordEntry[]): VenueTeamView {
  const owner = scenario.person.role === "owner";
  const people = scenario.firstRun ? [ROISIN] : STAFF;
  const owners = people.filter(person => person.role === "owner").length;
  return toVenueTeamView({
    staff: people.map(person => toVenueStaffLine({
      memberRef: person.memberRef,
      name: staffDisplayName(person.name),
      initials: person.initials,
      role: person.role,
      email: owner ? person.address : null,
      joinedOn: person.joinedOn,
      you: person.memberRef === scenario.person.memberRef,
      lastOwner: person.role === "owner" && owners === 1,
    })),
    invitations: owner && !scenario.firstRun ? INVITATIONS.map(invitation => toVenueInvitationLine(invitation)) : [],
    canManage: venueRoleCan(scenario.person.role, "staff.manage"),
    recent: owner ? entries.slice(0, 10) : null,
  });
}

function accountFor(rows: readonly PlanRow[], scenario: Scenario): VenueAccountView {
  const allowance = allowanceView(rows, scenario);
  return toVenueAccountView({
    standing: standingShownTo(scenario.person.role, scenario.standing),
    since: JOINED_ON,
    allowance,
    owners: [{ name: staffDisplayName(ROISIN.name) }],
    moreAskedOn: null,
    canAsk: venueRoleCan(scenario.person.role, "billing.manage") && !allowance.moreAsked,
  });
}

export function reviewStateFrom(value: unknown): ReviewState {
  return typeof value === "string" && (REVIEW_STATES as readonly string[]).includes(value) ? value as ReviewState : "resting";
}

/**
 * What one review state receives. A viewer is not the coordinator's view with
 * the list hidden: plans, details, team, account and record are absent from
 * the data, so there is nothing for a mistake in a screen to reveal.
 */
export function reviewVenueConsole(state: ReviewState = "resting"): ReviewConsole {
  const scenario = scenarioFor(state);
  const role = scenario.person.role;
  const rows = scenario.firstRun ? [] : PLANS;
  const seesPlans = venueRoleCan(role, "plans.view");
  const lines = seesPlans ? rows.map(row => planLine(row, scenario)) : [];
  const details: Record<string, VenuePlanDetail> = {};
  if (seesPlans) for (const row of rows) details[row.id] = planDetail(row, scenario);
  const entries = (scenario.firstRun ? ENTRIES.filter(entry => entry.kind === "staff_joined" && entry.actor === ROISIN.name) : ENTRIES)
    .map(entryFor);
  const givenRow = rows.find(row => row.id === GIVEN_PLAN_ID);
  return {
    frame: frameFor(rows, lines, scenario),
    plans: lines,
    details,
    insights: insightsFor(rows, scenario),
    team: seesPlans ? teamFor(scenario, entries) : null,
    account: seesPlans ? accountFor(rows, scenario) : null,
    record: venueRoleCan(role, "record.view") ? toVenueRecordPage({ entries, older: null }) : null,
    given: scenario.given && givenRow ? [planLine(givenRow, scenario)] : null,
  };
}

// ── Addresses: every screen, by the state it renders (DESIGN.md 7.5) ────

export type ReviewAddress = Readonly<{
  path: string;                                          // what a person opens, query included
  lab: string | null;                                    // the lab state it draws; null for a server state the lab has not drawn
  state: ReviewState;
  place: VenuePlace;
  target: Readonly<{ planId?: string; requestKey?: string }> | null;
  query: Readonly<Record<string, string>>;               // the query of path, so a test need not parse it
}>;

/** The twenty-seven rows of DESIGN.md 7.5, in that order: the lab's sixteen states first. */
export const REVIEW_ADDRESSES: ReadonlyArray<ReviewAddress> = [
  { path: "/app/venue", lab: "home", state: "resting", place: "home", target: null, query: {} },
  { path: "/app/venue/give", lab: "give", state: "resting", place: "give", target: null, query: {} },
  { path: "/app/venue/give?state=email-unavailable", lab: "noemail", state: "email-unavailable", place: "give", target: null,
    query: { state: "email-unavailable" } },
  { path: `/app/venue/given/${REVIEW_GIVEN_KEY}?state=given`, lab: "given", state: "given", place: "give",
    target: { requestKey: REVIEW_GIVEN_KEY }, query: { state: "given" } },
  { path: "/app/venue/plans", lab: "plans", state: "resting", place: "plans", target: null, query: {} },
  { path: "/app/venue/plans/p-10", lab: "plan", state: "resting", place: "plans", target: { planId: "p-10" }, query: {} },
  { path: "/app/venue/plans/p-05", lab: "started", state: "resting", place: "plans", target: { planId: "p-05" }, query: {} },
  { path: "/app/venue/insights", lab: "insights", state: "resting", place: "insights", target: null, query: {} },
  { path: "/app/venue/team?state=owner", lab: "team", state: "owner", place: "team", target: null, query: { state: "owner" } },
  { path: "/app/venue/account?state=owner", lab: "account", state: "owner", place: "account", target: null, query: { state: "owner" } },
  { path: "/app/venue?state=first-run", lab: "first", state: "first-run", place: "home", target: null, query: { state: "first-run" } },
  { path: "/app/venue?state=loading", lab: "loading", state: "loading", place: "home", target: null, query: { state: "loading" } },
  { path: "/app/venue?state=payment-due", lab: "due", state: "payment-due", place: "home", target: null, query: { state: "payment-due" } },
  { path: "/app/venue?state=cancelled", lab: "cancelled", state: "cancelled", place: "home", target: null, query: { state: "cancelled" } },
  { path: "/app/venue?state=issuing-unavailable", lab: "unavailable", state: "issuing-unavailable", place: "home", target: null,
    query: { state: "issuing-unavailable" } },
  { path: "/app/venue?state=viewer", lab: "viewer", state: "viewer", place: "home", target: null, query: { state: "viewer" } },
  { path: "/app/venue/give?state=email-held", lab: null, state: "email-held", place: "give", target: null, query: { state: "email-held" } },
  { path: "/app/venue/plans/p-09?state=email-held", lab: null, state: "email-held", place: "plans", target: { planId: "p-09" },
    query: { state: "email-held" } },
  { path: "/app/venue/plans/p-07?state=email-held", lab: null, state: "email-held", place: "plans", target: { planId: "p-07" },
    query: { state: "email-held" } },
  { path: "/app/venue/give?state=limit-reached", lab: null, state: "limit-reached", place: "give", target: null,
    query: { state: "limit-reached" } },
  { path: "/app/venue/give?refused=unavailable", lab: null, state: "resting", place: "give", target: null, query: { refused: "unavailable" } },
  { path: "/app/venue/insights?state=use-counted", lab: null, state: "use-counted", place: "insights", target: null,
    query: { state: "use-counted" } },
  { path: "/app/venue/plans/p-10?state=cancelled", lab: null, state: "cancelled", place: "plans", target: { planId: "p-10" },
    query: { state: "cancelled" } },
  { path: "/app/venue/account?state=payment-due", lab: null, state: "payment-due", place: "account", target: null,
    query: { state: "payment-due" } },
  { path: "/app/venue/account?state=cancelled", lab: null, state: "cancelled", place: "account", target: null, query: { state: "cancelled" } },
  { path: "/app/venue/account?state=pilot", lab: null, state: "pilot", place: "account", target: null, query: { state: "pilot" } },
  { path: "/app/venue/team/record?state=owner", lab: null, state: "owner", place: "record", target: null, query: { state: "owner" } },
];

// ── The handover, read separately ────────────────────────────────────────

/**
 * The code and link for a waiting plan, to copy or print. Deliberately not
 * part of `ReviewConsole`: in the real console this is a separate, recorded
 * read made by a press, one plan at a time (decision 15). The one-plan page
 * passes it to the reveal island as `reviewHandover` (D62). Typed by hand,
 * never minted; the alphabet has no 0, O, 1, I or L.
 */
const REVIEW_CODES: Readonly<Record<string, string>> = {
  "p-11": "VENUE-EMMA9-QSHN4",
  "p-10": "VENUE-NHRU8-FXTR2",
  "p-09": "VENUE-CDMR7-FXTR3",
  "p-08": "VENUE-SDEN6-FXTR6",
  "p-07": "VENUE-PDRG5-FXTR8",
};

export function reviewPlanHandover(planId: string): VenueHandover | null {
  if (!Object.hasOwn(REVIEW_CODES, planId)) return null;
  const row = PLANS.find(plan => plan.id === planId);
  if (!row || !canWithdrawPlan(row.state)) return null;
  const code = REVIEW_CODES[planId];
  return { code, link: `https://app.signalstudio.ie/redeem/${code}` };
}
