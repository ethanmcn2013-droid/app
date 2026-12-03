/**
 * Every delegated default of the venue console lives here and nowhere else
 * (DESIGN.md section 3.1). A founder answer to one of the open questions is a
 * change to one constant or one function in this file.
 *
 * Founder decisions this file carries, as given in chat:
 *   - 2 December 2026: 80 plans a year per venue, held on the organisation
 *     row; more can be bought at a reduced rate. No price is held or shown
 *     anywhere in the App.
 *   - 3 December 2026: the 80 a year replaces Studio's earlier "every booked
 *     couple, unlimited" terms. The allowance logic below did not change for
 *     that answer.
 * Everything else here (the allowance year, what counts, standing, the
 * limits, the input rules) is a delegated decision, not a founder approval.
 *
 * The term a venue is told is 548 days from the start, said as "at least".
 * ADR-009 section 5 (a wedding date extending the term) is not approved, so
 * nothing here computes a term from a wedding date.
 *
 * Pure: imports nothing from the server (pin P12 console).
 */
import { calendarDateInTimeZone, calendarDaysBetween, isCalendarDate, type CalendarDate } from "@/lib/planning/dates";
import { VENUE_EDITION_COUPLE_ACCESS_DAYS } from "@/lib/venue-access-term";
import {
  canWithdrawPlan, MAX_PLANS_PER_REQUEST, normalisePlanLabel, venueRoleCan,
  type VenuePlanState, type VenueRole, type VenueStanding,
} from "./model";
import type { VenueDay, VenuePlace, VenuePlanNext } from "./view-model";

/** Equal to `VENUE_TIME_ZONE` (`src/lib/account/instrumentation/call-site.ts:15`); `policy.test.ts` pins it. */
export const VENUE_CONSOLE_TIME_ZONE = "Europe/Dublin";

const DAY_MS = 86_400_000;

/** The Irish calendar day of an instant. "Today" for a venue is always this. */
export function irishDay(instantMs: number): VenueDay {
  return calendarDateInTimeZone(new Date(instantMs), VENUE_CONSOLE_TIME_ZONE);
}

function utcDay(instantMs: number): VenueDay {
  return new Date(instantMs).toISOString().slice(0, 10);
}

function addDays(day: VenueDay, days: number): VenueDay {
  if (!isCalendarDate(day)) throw new Error("A calendar day was expected.");
  return utcDay(Date.parse(`${day}T00:00:00.000Z`) + days * DAY_MS);
}

function requireDay(day: VenueDay, name: string): void {
  if (!isCalendarDate(day)) throw new Error(`${name} must be a calendar day.`);
}

// ── Allowance ────────────────────────────────────────────────────────────

/** Calendar days; `renews` is exclusive. */
export type AllowanceYear = Readonly<{ start: VenueDay; renews: VenueDay }>;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** The anniversary of `joinedOn` in `year`; 29 February falls back to 28 February. */
function anniversary(joinedOn: VenueDay, year: number): VenueDay {
  const month = Number(joinedOn.slice(5, 7));
  const day = Number(joinedOn.slice(8, 10));
  const shownDay = month === 2 && day === 29 && !isLeapYear(year) ? 28 : day;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(shownDay).padStart(2, "0")}`;
}

/**
 * The allowance year: it starts on the latest anniversary of the day the
 * venue joined that is not after today, and renews on the next one. Before
 * the joined day itself (which a venue never sees) the first year is used.
 */
export function allowanceYear(joinedOn: VenueDay, today: VenueDay): AllowanceYear {
  requireDay(joinedOn, "joinedOn");
  requireDay(today, "today");
  const joinedYear = Number(joinedOn.slice(0, 4));
  let year = Math.max(joinedYear, Number(today.slice(0, 4)));
  if (year > joinedYear && anniversary(joinedOn, year) > today) year -= 1;
  return { start: anniversary(joinedOn, year), renews: anniversary(joinedOn, year + 1) };
}

/**
 * A plan counts when its Irish creation day is inside the year and it has not
 * been withdrawn. A withdrawn plan was never started, so withdrawing gives it
 * back; a started plan always counts.
 */
export function countedInYear(
  plans: ReadonlyArray<{ createdAt: number; withdrawn: boolean }>, year: AllowanceYear,
): number {
  let counted = 0;
  for (const plan of plans) {
    if (plan.withdrawn) continue;
    const day = irishDay(plan.createdAt);
    if (day >= year.start && day < year.renews) counted += 1;
  }
  return counted;
}

export function allowanceLeft(allowance: number, counted: number): number {
  const limit = Number.isInteger(allowance) && allowance > 0 ? allowance : 0;
  const used = Number.isInteger(counted) && counted > 0 ? counted : 0;
  return Math.max(0, limit - used);
}

// ── Standing ─────────────────────────────────────────────────────────────

export type StandingAction = "give" | "resend" | "reveal" | "withdraw";

/**
 * Only cancelled closes anything. A cancelled venue cannot give, resend or
 * reveal, because each hands a code out; it can still withdraw, which only
 * reduces what it has outstanding. Pilot and payment due pause nothing.
 */
export function standingPermits(action: StandingAction, standing: VenueStanding): boolean {
  if (standing !== "cancelled") return true;
  return action === "withdraw";
}

/** Billing is the owner's business: everyone else sees "active" for "payment_due" and "pilot". */
export function standingShownTo(role: VenueRole, standing: VenueStanding): VenueStanding {
  if (role === "owner") return standing;
  return standing === "payment_due" || standing === "pilot" ? "active" : standing;
}

// ── Couple email (D34). The one place a founder answer to F18 lands. ─────

/** False: no email to a couple is sent anywhere, local development included. */
export const PLAN_EMAIL_ALLOWED = false;

// ── Pages ────────────────────────────────────────────────────────────────

const PLACES: Readonly<Record<VenueRole, readonly VenuePlace[]>> = {
  owner: ["home", "give", "plans", "insights", "team", "record", "account"],
  coordinator: ["home", "give", "plans", "insights", "team", "account"],
  viewer: ["home", "insights"],
};

/** Which pages a role has. The only place page visibility is decided. */
export function placesFor(role: VenueRole): readonly VenuePlace[] {
  return PLACES[role];
}

// ── Rate and cooldowns (abuse guards, counted from the venue's own rows) ─

export const RATE_WINDOW_MS = 3_600_000;
export const RATE_MAX_PLANS = 50;
export const SEND_MAX_PER_HOUR = 60;
export const REVEAL_MAX_PER_HOUR = 120;
export const INVITE_MAX_PER_HOUR = 20;
export const SEND_CLAIM_STALE_MS = 120_000;
/** Canonical confirmations per reconcile call. */
export const RECONCILE_CONFIRM_MAX = 25;
export const INVITATION_TTL_MS = 7 * 86_400_000;
export const INVITATION_RESEND_COOLDOWN_MS = 3_600_000;
/** Abuse guards, not seats: seats are an open founder question and the running default is no seat limit. */
export const MAX_MEMBERS = 50;
export const MAX_PENDING_INVITATIONS = 20;

/**
 * When `wanted` more plans fit under `RATE_MAX_PLANS` again. A plan made at
 * `t` stops counting at `t + RATE_WINDOW_MS`. Answers `now` when they fit
 * already.
 */
export function rateRetryAt(recentCreatedAt: ReadonlyArray<number>, wanted: number, now: number): number {
  const inWindow = recentCreatedAt.filter(at => at > now - RATE_WINDOW_MS && at <= now).sort((a, b) => a - b);
  const over = inWindow.length + Math.max(0, wanted) - RATE_MAX_PLANS;
  if (over <= 0) return now;
  const leaving = inWindow[Math.min(over, inWindow.length) - 1];
  return (leaving ?? now) + RATE_WINDOW_MS;
}

// ── The term a venue is told ─────────────────────────────────────────────

/**
 * The UTC calendar day of a start instant. The caller passes
 * `row.startedAt.getTime()`, milliseconds. The UTC day is never later than the
 * Irish day, so the term said from it never runs past the term the store wrote.
 */
export function startedOnFromInstant(startedAtMs: number): VenueDay {
  if (!Number.isFinite(startedAtMs)) throw new Error("A start instant was expected.");
  return utcDay(startedAtMs);
}

/** The start day plus 548 days, said to a venue as "at least". */
export function runsUntilAtLeast(startedOn: VenueDay): VenueDay {
  return addDays(startedOn, VENUE_EDITION_COUPLE_ACCESS_DAYS);
}

/** Whole days from Irish today to `runsUntilAtLeast`, never below zero. */
export function daysLeftAtLeast(startedOn: VenueDay, today: VenueDay): number {
  requireDay(today, "today");
  return Math.max(0, calendarDaysBetween(today as CalendarDate, runsUntilAtLeast(startedOn) as CalendarDate));
}

/** Calendar days from the UTC day a plan was made to the day it started, never below zero. */
export function daysToStart(createdAtMs: number, startedOn: VenueDay): number {
  requireDay(startedOn, "startedOn");
  return Math.max(0, calendarDaysBetween(utcDay(createdAtMs) as CalendarDate, startedOn as CalendarDate));
}

/**
 * The typical number of days, as a median rounded to a whole day. Callers
 * show it only from `TYPICAL_DAYS_MIN_SAMPLE` values; the list itself never
 * leaves the caller. Negative inputs are read as zero.
 */
export function medianDays(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = values.map(value => Math.max(0, value)).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return Math.round(median);
}

// ── Eligibility ──────────────────────────────────────────────────────────

/** The window includes its start and excludes its end. */
export function eligibilityOpen(window: { startsAt: number; endsAt: number }, now: number): boolean {
  return window.startsAt <= now && now < window.endsAt;
}

/** Which HQ terms a plan was given under. Matches the protocol's reference pattern for every sponsor id it allows. */
export function eligibilityReference(sponsorId: string, termsRevision: number): string {
  return `venue-console:v1:${sponsorId}:r${termsRevision}`;
}

// ── Typed address: a recommendation, not a schedule ─────────────────────

/** NOT decided. Nothing calls retention with it. */
export const RECOMMENDED_ADDRESS_RETENTION_DAYS = 30;

// ── Use insights ─────────────────────────────────────────────────────────

/** A founder question: no venue sees use marks until a couple-facing notice and control exist. */
export const USE_MARKS_SHOWN = false;
export const USE_WINDOW_DAYS = 35;
export const USE_DAY_COUPLES_MIN = 3;
export const USE_STARTED_PLANS_MIN = 5;
export const TYPICAL_DAYS_MIN_SAMPLE = 5;

// ── Input rules for giving ───────────────────────────────────────────────

export type GivePlanInput = Readonly<{ label: string; weddingDate: string | null; delivery: "email" | "code"; email: string | null }>;

export const REQUEST_KEY_SHAPE = /^[A-Za-z0-9_-]{16,128}$/;
/** The code alphabet has no 0, O, 1, I or L. */
const CODE_IN_TEXT = /VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}/;
/**
 * The label CHECK of 0048, `upper(label) NOT GLOB '*VENUE-?????-?????*'`. In
 * GLOB `?` is any one character, a code point, which is what `[\s\S]` is
 * under the `u` flag (a line break included, though a normalised label has none).
 */
const LABEL_CHECK_SHAPE = /VENUE-[\s\S]{5}-[\s\S]{5}/u;
/** The App's existing address pattern. */
const ADDRESS_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ADDRESS_MAX = 254;

/**
 * True when a code can be read in the text, in any case, written with a
 * ligature, or in compatibility forms such as full-width letters. Both the
 * plain upper case and the upper case of the NFKC form are checked, so the
 * fold only ever refuses more.
 */
function holdsCode(text: string): boolean {
  return CODE_IN_TEXT.test(text.toUpperCase()) || CODE_IN_TEXT.test(text.normalize("NFKC").toUpperCase());
}

/**
 * SQLite's built-in `upper()`: the ASCII letters a to z and nothing else.
 * Not `toUpperCase()`, which turns "ß" or "ﬀ" into two letters and so moves
 * every position after it.
 */
function sqliteUpper(text: string): string {
  return text.replace(/[a-z]/g, letter => letter.toUpperCase());
}

/**
 * True when the label CHECK would refuse the text. The validator refuses
 * everything the CHECK refuses, so a give is refused as `invalid` at its
 * first step and the CHECK stays a backstop that is never reached.
 */
function labelCheckRefuses(text: string): boolean {
  return LABEL_CHECK_SHAPE.test(sqliteUpper(text));
}

/**
 * True when the text holds "@", as written or in its compatibility form, so
 * a full-width or small "@" (U+FF20, U+FE6B) counts too. The fold only ever
 * refuses more. An address spelled out in words ("at", "dot") is not caught.
 */
function holdsAt(text: string): boolean {
  return text.includes("@") || text.normalize("NFKC").includes("@");
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

/**
 * The shape of a give. A label is refused when it holds "@" (plain, or in
 * its compatibility form), when its upper case or the upper case of its
 * compatibility form holds a venue code (this folds lower case, mixed case,
 * ligatures such as "ﬀ" and full-width letters, which SQLite's `upper()` does
 * not), or when the 0048 label CHECK would refuse it ("VENUE-" and two runs of
 * any five characters, after ASCII upper case). So the validator refuses
 * everything the CHECK refuses, and the CHECK is only a backstop. An email
 * plan needs one address, lowercased; a plan handed over keeps none. An empty
 * date is no date. The failing field never travels in an address (DESIGN.md 7.3).
 */
export function validateGiveInput(raw: unknown):
  | { ok: true; requestKey: string; plans: ReadonlyArray<GivePlanInput> }
  | { ok: false; field: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, field: "plans" };
  const input = raw as Record<string, unknown>;
  const requestKey = input.requestKey;
  if (typeof requestKey !== "string" || !REQUEST_KEY_SHAPE.test(requestKey)) return { ok: false, field: "requestKey" };
  const rows = input.plans;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > MAX_PLANS_PER_REQUEST) return { ok: false, field: "plans" };

  const plans: GivePlanInput[] = [];
  for (const [index, row] of rows.entries()) {
    const at = `plans.${index}`;
    if (!row || typeof row !== "object" || Array.isArray(row)) return { ok: false, field: at };
    const plan = row as Record<string, unknown>;

    const label = normalisePlanLabel(plan.label);
    if (label === null || holdsAt(label) || holdsCode(label) || labelCheckRefuses(label)) return { ok: false, field: `${at}.label` };

    let weddingDate: string | null = null;
    if (!isBlank(plan.weddingDate)) {
      if (typeof plan.weddingDate !== "string" || !isCalendarDate(plan.weddingDate.trim())) return { ok: false, field: `${at}.weddingDate` };
      weddingDate = plan.weddingDate.trim();
    }

    const delivery = plan.delivery;
    if (delivery !== "email" && delivery !== "code") return { ok: false, field: `${at}.delivery` };

    let email: string | null = null;
    if (delivery === "email") {
      if (typeof plan.email !== "string") return { ok: false, field: `${at}.email` };
      const address = plan.email.trim().toLowerCase();
      if (address.length > ADDRESS_MAX || !ADDRESS_SHAPE.test(address)) return { ok: false, field: `${at}.email` };
      email = address;
    }

    plans.push({ label, weddingDate, delivery, email });
  }
  return { ok: true, requestKey, plans };
}

// ── The gate (I3). The only producer of an IssuePermit. ──────────────────

declare const issuePermit: unique symbol;
export type IssuePermit = Readonly<{ [issuePermit]: true; count: number; environment: "internal_test" | "production" }>;

export type IssueFacts = Readonly<{
  role: VenueRole;
  consoleWritesAllowed: boolean;                                                         // resolveVenueConsoleGate(env).writesAllowed
  issuance: { on: false } | { on: true; environment: "internal_test" | "production" };    // resolveVenueIssuanceSwitch(env)
  organisationEnvironment: "internal_test" | "production";
  standing: VenueStanding;
  eligibility: { startsAt: number; endsAt: number };
  allowance: number;
  countedThisYear: number;
  recentCreatedAt: ReadonlyArray<number>;                                                // this venue's plans made inside RATE_WINDOW_MS
  recentSends: number;                                                                   // settled sends plus live claims inside RATE_WINDOW_MS
  count: number;
  emailPlans: number;
  emailConfigured: boolean;                                                              // createPlanMailer().configured
  now: number;
}>;

export type IssueRefusal =
  | "not_allowed" | "switched_off" | "issuing_unavailable" | "too_many" | "standing_closed" | "email_unavailable"
  | "limit_reached" | "rate_limited";

type IssuingFacts = Omit<IssueFacts, "recentCreatedAt" | "recentSends" | "count" | "emailPlans" | "emailConfigured">;
type IssueRequest = Readonly<{
  count: number; emailPlans: number; emailConfigured: boolean; recentCreatedAt: ReadonlyArray<number>; recentSends: number;
}>;
type GateAnswer =
  | Readonly<{ ok: true; environment: "internal_test" | "production" }>
  | Readonly<{ ok: false; reason: IssueRefusal; left?: number; limit?: number; retryAt?: number }>;

function wholeOrZero(value: number): number {
  return Number.isInteger(value) && value > 0 ? value : 0;
}

/**
 * The checks, in their fixed order; the first failure wins. `decideIssue`
 * passes the request; `issuingStatus` passes none, so the checks that need
 * one (count, email, rate) are skipped and the allowance asks for one plan.
 */
function runGate(facts: IssuingFacts, request: IssueRequest | null): GateAnswer {
  if (!venueRoleCan(facts.role, "plans.issue")) return { ok: false, reason: "not_allowed" };
  if (!facts.consoleWritesAllowed) return { ok: false, reason: "switched_off" };
  if (!facts.issuance.on || facts.issuance.environment !== facts.organisationEnvironment) {
    return { ok: false, reason: "issuing_unavailable" };
  }
  const environment = facts.issuance.environment;
  if (request) {
    const { count, emailPlans } = request;
    if (!Number.isInteger(count) || count < 1 || count > MAX_PLANS_PER_REQUEST ||
        !Number.isInteger(emailPlans) || emailPlans < 0 || emailPlans > count) {
      return { ok: false, reason: "too_many" };
    }
  }
  if (!standingPermits("give", facts.standing)) return { ok: false, reason: "standing_closed" };
  if (!eligibilityOpen(facts.eligibility, facts.now)) return { ok: false, reason: "issuing_unavailable" };
  if (request && request.emailPlans > 0 && !request.emailConfigured) return { ok: false, reason: "email_unavailable" };

  const limit = wholeOrZero(facts.allowance);
  const left = allowanceLeft(limit, facts.countedThisYear);
  if ((request ? request.count : 1) > left) return { ok: false, reason: "limit_reached", left, limit };

  if (request) {
    const madeInWindow = request.recentCreatedAt.filter(at => at > facts.now - RATE_WINDOW_MS && at <= facts.now).length;
    if (madeInWindow + request.count > RATE_MAX_PLANS) {
      return { ok: false, reason: "rate_limited", retryAt: rateRetryAt(request.recentCreatedAt, request.count, facts.now) };
    }
    // Only a count of sends is known, so the time named is the latest it can be.
    if (wholeOrZero(request.recentSends) + request.emailPlans > SEND_MAX_PER_HOUR) {
      return { ok: false, reason: "rate_limited", retryAt: facts.now + RATE_WINDOW_MS };
    }
  }
  return { ok: true, environment };
}

export function decideIssue(facts: IssueFacts):
  | { ok: true; permit: IssuePermit }
  | { ok: false; reason: IssueRefusal; left?: number; limit?: number; retryAt?: number } {
  const answer = runGate(facts, {
    count: facts.count, emailPlans: facts.emailPlans, emailConfigured: facts.emailConfigured,
    recentCreatedAt: facts.recentCreatedAt, recentSends: facts.recentSends,
  });
  if (!answer.ok) {
    const refusal: { ok: false; reason: IssueRefusal; left?: number; limit?: number; retryAt?: number } = { ok: false, reason: answer.reason };
    if (answer.left !== undefined) refusal.left = answer.left;
    if (answer.limit !== undefined) refusal.limit = answer.limit;
    if (answer.retryAt !== undefined) refusal.retryAt = answer.retryAt;
    return refusal;
  }
  const permit = Object.freeze({ count: facts.count, environment: answer.environment }) as IssuePermit;
  return { ok: true, permit };
}

/**
 * Why giving is or is not available, for the frame. The same checks as
 * `decideIssue`, in the same order, through the same private function; it
 * cannot produce a permit. `reason` is null when giving is available and when
 * the role cannot give at all.
 */
export function issuingStatus(facts: IssuingFacts):
  { available: boolean; reason: null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached" } {
  const answer = runGate(facts, null);
  if (answer.ok) return { available: true, reason: null };
  switch (answer.reason) {
    case "switched_off":
    case "issuing_unavailable":
    case "standing_closed":
    case "limit_reached":
      return { available: false, reason: answer.reason };
    default:
      return { available: false, reason: null };
  }
}

// ── What a plan offers (delegated; the reader and the review fixture share it) ─

export type PlanOfferFacts = Readonly<{
  role: VenueRole;
  standing: VenueStanding;
  consoleWritesAllowed: boolean;
  issuanceOn: boolean;                  // resolveVenueIssuanceSwitch(env).on: withdraw needs it, resend and reveal do not
  emailAvailable: boolean;              // frame.email.available
  state: VenuePlanState;
  delivery: "email" | "code";
  weddingDate: string | null;
  resendOpen: boolean;                  // outside the resend cooldown, with no live send claim
  sendUnconfirmed: boolean;
}>;

export type PlanOffers = Readonly<{
  canResend: boolean; canWithdraw: boolean; canHandOver: boolean; canCorrectAddress: boolean; canAddDate: boolean;
}>;

/**
 * What one plan offers its reader. Wherever email is not available nothing is
 * sent, resent or corrected (each would answer `email_unavailable`), and under
 * cancelled standing a waiting plan offers withdraw only (decisions 7 and 27).
 */
export function planOffers(facts: PlanOfferFacts): PlanOffers {
  const waiting = canWithdrawPlan(facts.state);
  const writes = facts.consoleWritesAllowed && waiting;
  const emailed = facts.delivery === "email" && facts.emailAvailable;
  const canEmail = writes && emailed && venueRoleCan(facts.role, "plans.resend") && standingPermits("resend", facts.standing);
  return {
    canResend: canEmail && (facts.state !== "sent" || facts.resendOpen),
    canWithdraw: writes && facts.issuanceOn && venueRoleCan(facts.role, "plans.withdraw") && standingPermits("withdraw", facts.standing),
    canHandOver: writes && venueRoleCan(facts.role, "plans.handover") && standingPermits("reveal", facts.standing),
    canCorrectAddress: canEmail,
    canAddDate: writes && facts.weddingDate === null && venueRoleCan(facts.role, "plans.issue") && standingPermits("give", facts.standing),
  };
}

/**
 * The one next step a plan line suggests. Nothing for a plan that is started
 * or withdrawn, nothing under cancelled standing, nothing to send while email
 * is not available, and nothing while a send could not be confirmed.
 */
export function planNext(facts: PlanOfferFacts): VenuePlanNext {
  const offers = planOffers(facts);
  if (facts.delivery === "code") return offers.canHandOver ? "copy_link" : "none";
  if (facts.state === "send_failed") return offers.canCorrectAddress ? "fix_address" : "none";
  if (facts.sendUnconfirmed) return "none";
  return offers.canResend ? "send_again" : "none";
}
