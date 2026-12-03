/**
 * Everything a venue receives, as types, key lists and builders
 * (DESIGN.md section 6).
 *
 * The rules this file keeps:
 *   1. Every object a venue receives is built here by a builder that copies
 *      named keys one at a time. Each nested object is rebuilt key by key
 *      too, so a wider row handed in can never carry an extra field out.
 *      No builder spreads its input.
 *   2. Each type has an exported key list, and so does every nested object
 *      and every variant of a union. `VENUE_VIEW_SHAPES` maps each type to
 *      its keys and, per key, the shape of a nested value, and
 *      `assertExactShape` walks a value against it at every depth.
 *   3. The one exempt response is the `{ code, link }` that reveal returns
 *      (`VenueHandover`). It has a key list and a type, and no builder and no
 *      entry in `VENUE_VIEW_SHAPES`, because it is never part of a list, a
 *      page render or another view.
 *   4. No view holds a user id. Staff are named by `memberRef`, invitations
 *      by `invitationRef`, plans by `id`.
 *
 * Pure: imports nothing from the server (pin P12 console).
 */
import type { VenueEventKind, VenuePlanState, VenueRate, VenueRole, VenueStanding, VenueTotal } from "./model";

export type VenueDay = string;       // a calendar day, "2027-04-14"
export type VenueInstant = string;   // an ISO instant

export const VENUE_PLACES = ["home", "give", "plans", "insights", "team", "record", "account"] as const;
export type VenuePlace = (typeof VENUE_PLACES)[number];

// ── The frame: on every page ─────────────────────────────────────────────

export const VENUE_ALLOWANCE_KEYS = ["limit", "given", "left", "yearStart", "renewsOn", "moreAsked"] as const;
export type VenueAllowanceView = Readonly<{
  limit: number;            // organisations.allowance
  given: number;            // countedInYear (policy)
  left: number;             // allowanceLeft (policy)
  yearStart: VenueDay;      // allowanceYear(joined_on, Irish today).start
  renewsOn: VenueDay;       // allowanceYear(...).renews
  moreAsked: boolean;       // a more_plans_asked entry exists in this allowance year
}>;

export const VENUE_SHELF_KEYS = ["made", "given", "started", "waiting", "ready", "sent", "notDelivered", "withdrawn"] as const;
/** All time, counted from the same lines the reader is sent. Only for a role that holds plans.view. */
export type VenueShelfView = Readonly<{
  made: number; given: number; started: number; waiting: number;
  ready: number; sent: number; notDelivered: number; withdrawn: number;
}>;

export const VENUE_FRAME_KEYS = ["now", "sample", "venue", "viewer", "places", "standing", "issuing", "email", "allowance", "shelf"] as const;
export const VENUE_FRAME_VENUE_KEYS = ["name", "since"] as const;
export const VENUE_FRAME_VIEWER_KEYS = ["name", "initials", "role"] as const;
export const VENUE_ISSUING_KEYS = ["available", "reason"] as const;
export const VENUE_EMAIL_KEYS = ["available"] as const;
export type VenueIssuingReason = null | "switched_off" | "issuing_unavailable" | "standing_closed" | "limit_reached";
export type VenueConsoleFrame = Readonly<{
  now: VenueInstant;
  sample: boolean;                                              // review and demo
  venue: Readonly<{ name: string; since: VenueDay }>;           // organisations.name, joined_on
  viewer: Readonly<{ name: string; initials: string; role: VenueRole }>;
  places: readonly VenuePlace[];                                // placesFor(role) (policy)
  standing: VenueStanding;                                      // standingShownTo(role, standing) (policy)
  issuing: Readonly<{ available: boolean; reason: VenueIssuingReason }>;
  email: Readonly<{ available: boolean }>;                      // createPlanMailer().configured; false while PLAN_EMAIL_ALLOWED is false
  allowance: VenueAllowanceView;
  shelf: VenueShelfView | null;                                 // null for a viewer
}>;

// ── A plan in a list ─────────────────────────────────────────────────────

export const VENUE_PLAN_LINE_KEYS = ["id", "label", "weddingDate", "delivery", "state", "madeAt", "startedOn", "withdrawnAt",
  "resendAvailableAt", "runsUntilAtLeast", "daysLeftAtLeast", "next", "sendUnconfirmed"] as const;
export type VenuePlanNext = "fix_address" | "copy_link" | "send_again" | "none";
export type VenuePlanLine = Readonly<{
  id: string;
  label: string;
  weddingDate: VenueDay | null;
  delivery: "email" | "code";
  state: VenuePlanState;
  madeAt: VenueInstant;
  startedOn: VenueDay | null;              // started_on, or the UTC day of start_observed_at when started_on is null (D35)
  withdrawnAt: VenueInstant | null;
  resendAvailableAt: VenueInstant | null;  // only while a sent plan is inside its cooldown; otherwise null
  runsUntilAtLeast: VenueDay | null;       // from startedOn as shown; null until started
  daysLeftAtLeast: number | null;
  next: VenuePlanNext;
  sendUnconfirmed: boolean;                // a send claim older than SEND_CLAIM_STALE_MS that never settled
}>;

// ── One plan ─────────────────────────────────────────────────────────────

export const VENUE_PLAN_DETAIL_KEYS = [...VENUE_PLAN_LINE_KEYS, "recipientEmail", "sentAt", "failedAt", "madeBy", "withdrawnBy",
  "sharedTimeline", "canResend", "canWithdraw", "canHandOver", "canCorrectAddress", "canAddDate"] as const;
export type VenuePlanDetail = VenuePlanLine & Readonly<{
  recipientEmail: string | null;           // shownRecipient: only while the plan can still be emailed
  sentAt: VenueInstant | null;             // accepted for sending. Never "delivered"
  failedAt: VenueInstant | null;
  madeBy: string;                          // a staff name, or "A former member"
  withdrawnBy: string | null;              // a staff name, "Signal Studio", or "A former member"
  sharedTimeline: null;                    // no consent model exists; the field cannot be anything else
  canResend: boolean; canWithdraw: boolean; canHandOver: boolean; canCorrectAddress: boolean; canAddDate: boolean;
}>;

// ── Insights (all a viewer is sent besides the frame) ────────────────────

export const VENUE_TOTAL_KEYS = { withheld: ["withheld"], shown: ["withheld", "count"] } as const;
export const VENUE_RATE_KEYS = { withheld: ["withheld"], shown: ["withheld", "numerator", "denominator", "percent"] } as const;
export const VENUE_DAYS_MEASURE_KEYS = { withheld: ["withheld"], shown: ["withheld", "days"] } as const;
export type VenueDaysMeasure = Readonly<{ withheld: true } | { withheld: false; days: number }>;

export const VENUE_USE_VIEW_KEYS = {
  not_counted: ["state"], too_few: ["state"], counted: ["state", "countedFrom", "countedThrough", "days", "weeks"],
} as const;
export const VENUE_USE_DAY_KEYS = ["day", "planning"] as const;
export const VENUE_USE_WEEK_KEYS = ["weekStart", "planning"] as const;
export type VenueUseDay = Readonly<{ day: VenueDay; planning: boolean }>;
export type VenueUseWeek = Readonly<{ weekStart: VenueDay; planning: boolean }>;
export type VenueUseView =
  | Readonly<{ state: "not_counted" }>     // capture is off, or no counted-from day is set
  | Readonly<{ state: "too_few" }>         // fewer than USE_STARTED_PLANS_MIN started plans
  | Readonly<{ state: "counted"; countedFrom: VenueDay; countedThrough: VenueDay;
      days: ReadonlyArray<VenueUseDay>;    // closed Irish days only
      weeks: ReadonlyArray<VenueUseWeek>;  // whole Irish weeks only
    }>;

export const VENUE_INSIGHTS_KEYS = ["totals", "startedRate", "byDelivery", "typicalDaysToStart", "use"] as const;
export const VENUE_INSIGHT_TOTALS_KEYS = ["given", "withdrawn", "started", "waiting"] as const;
export const VENUE_BY_DELIVERY_KEYS = ["emailed", "handed"] as const;
export type VenueInsightsView = Readonly<{
  totals: Readonly<{ given: number; withdrawn: number; started: VenueTotal; waiting: VenueTotal }>;
  startedRate: VenueRate;
  byDelivery: Readonly<{ emailed: VenueRate; handed: VenueRate }>;
  typicalDaysToStart: VenueDaysMeasure;
  use: VenueUseView;
}>;

// ── Team, account, record ────────────────────────────────────────────────

export const VENUE_STAFF_LINE_KEYS = ["memberRef", "name", "initials", "role", "email", "joinedOn", "you", "lastOwner"] as const;
export type VenueStaffLine = Readonly<{
  memberRef: string; name: string; initials: string; role: VenueRole;
  email: string | null;                    // the member's own account address, sent to owners only; null for everyone else
  joinedOn: VenueDay; you: boolean; lastOwner: boolean;
}>;

export const VENUE_INVITATION_LINE_KEYS = ["invitationRef", "email", "role", "sentOn", "expiresOn", "by", "state"] as const;
export type VenueInvitationLine = Readonly<{
  invitationRef: string; email: string; role: VenueRole; sentOn: VenueDay | null; expiresOn: VenueDay;
  by: string;                              // a staff name, "Signal Studio", or "A former member"
  state: "pending" | "unsent" | "expired";
}>;

export const VENUE_RECORD_ENTRY_KEYS = ["at", "dayOnly", "actor", "kind", "text", "planRef"] as const;
export type VenueRecordEntry = Readonly<{
  at: VenueInstant | VenueDay; dayOnly: boolean; actor: string; kind: VenueEventKind; text: string; planRef: string | null;
}>;

export const VENUE_TEAM_KEYS = ["staff", "invitations", "canManage", "recent"] as const;
export type VenueTeamView = Readonly<{
  staff: readonly VenueStaffLine[];
  invitations: readonly VenueInvitationLine[];       // owners only; empty for everyone else
  canManage: boolean;
  recent: readonly VenueRecordEntry[] | null;        // the newest ten entries, owners only; null for everyone else
}>;

export const VENUE_ACCOUNT_KEYS = ["standing", "since", "allowance", "owners", "moreAskedOn", "canAsk"] as const;
export const VENUE_OWNER_KEYS = ["name"] as const;
export type VenueAccountView = Readonly<{
  standing: VenueStanding; since: VenueDay; allowance: VenueAllowanceView;
  owners: ReadonlyArray<Readonly<{ name: string }>>; moreAskedOn: VenueDay | null; canAsk: boolean;
}>;

export const VENUE_RECORD_PAGE_KEYS = ["entries", "older"] as const;
/**
 * `older` is the `oe_` id of the last entry shown when an older page exists,
 * else null. Never a time: a time cursor would let a reader page to the
 * instant of a start and learn the console's clock for a couple (privacy-3).
 */
export type VenueRecordPage = Readonly<{ entries: readonly VenueRecordEntry[]; older: string | null }>;

// ── Action results ───────────────────────────────────────────────────────

export const VENUE_GIVE_OUTCOME_KEYS = ["plans", "replayed"] as const;
export type GiveOutcome = Readonly<{ plans: ReadonlyArray<VenuePlanLine>; replayed: boolean }>;

/** The one exception to the forbidden-key rule (DESIGN.md 6.1, rule 2). No builder, no shape entry. */
export const VENUE_HANDOVER_KEYS = ["code", "link"] as const;
export type VenueHandover = Readonly<{ code: string; link: string }>;

// ── Shapes ───────────────────────────────────────────────────────────────

export const VENUE_VIEW_SHAPE_NAMES = [
  "VenueConsoleFrame", "VenueFrameVenue", "VenueFrameViewer", "VenueIssuing", "VenueEmail", "VenueAllowanceView",
  "VenueShelfView", "VenuePlanLine", "VenuePlanDetail", "VenueTotal", "VenueRate", "VenueDaysMeasure", "VenueUseView",
  "VenueUseDay", "VenueUseWeek", "VenueInsightsView", "VenueInsightTotals", "VenueByDelivery", "VenueStaffLine",
  "VenueInvitationLine", "VenueTeamView", "VenueAccountView", "VenueOwner", "VenueRecordEntry", "VenueRecordPage",
  "GiveOutcome",
] as const;
export type VenueShapeName = (typeof VENUE_VIEW_SHAPE_NAMES)[number];

/**
 * What a key holds when it is not a plain value: another shape, a list of
 * them, or a list of plain values (`shape: "value"`). A key with no slot
 * holds one plain value: a string, a finite number, a boolean or null.
 */
export type VenueShapeSlot = Readonly<{ shape: VenueShapeName | "value"; list?: true; nullable?: true }>;
export type VenueObjectShape = Readonly<{ keys: readonly string[]; slots: Readonly<Record<string, VenueShapeSlot>> }>;
export type VenueViewShape =
  | Readonly<{ kind: "object"; keys: readonly string[]; slots: Readonly<Record<string, VenueShapeSlot>> }>
  | Readonly<{ kind: "union"; by: string; variants: ReadonlyArray<Readonly<{ when: string | boolean; shape: VenueObjectShape }>> }>;

const object = (keys: readonly string[], slots: Readonly<Record<string, VenueShapeSlot>> = {}): VenueViewShape =>
  ({ kind: "object", keys, slots });
const variant = (when: string | boolean, keys: readonly string[], slots: Readonly<Record<string, VenueShapeSlot>> = {}) =>
  ({ when, shape: { keys, slots } });

export const VENUE_VIEW_SHAPES: Readonly<Record<VenueShapeName, VenueViewShape>> = {
  VenueConsoleFrame: object(VENUE_FRAME_KEYS, {
    venue: { shape: "VenueFrameVenue" },
    viewer: { shape: "VenueFrameViewer" },
    places: { shape: "value", list: true },
    issuing: { shape: "VenueIssuing" },
    email: { shape: "VenueEmail" },
    allowance: { shape: "VenueAllowanceView" },
    shelf: { shape: "VenueShelfView", nullable: true },
  }),
  VenueFrameVenue: object(VENUE_FRAME_VENUE_KEYS),
  VenueFrameViewer: object(VENUE_FRAME_VIEWER_KEYS),
  VenueIssuing: object(VENUE_ISSUING_KEYS),
  VenueEmail: object(VENUE_EMAIL_KEYS),
  VenueAllowanceView: object(VENUE_ALLOWANCE_KEYS),
  VenueShelfView: object(VENUE_SHELF_KEYS),
  VenuePlanLine: object(VENUE_PLAN_LINE_KEYS),
  VenuePlanDetail: object(VENUE_PLAN_DETAIL_KEYS),
  VenueTotal: { kind: "union", by: "withheld", variants: [
    variant(true, VENUE_TOTAL_KEYS.withheld), variant(false, VENUE_TOTAL_KEYS.shown)] },
  VenueRate: { kind: "union", by: "withheld", variants: [
    variant(true, VENUE_RATE_KEYS.withheld), variant(false, VENUE_RATE_KEYS.shown)] },
  VenueDaysMeasure: { kind: "union", by: "withheld", variants: [
    variant(true, VENUE_DAYS_MEASURE_KEYS.withheld), variant(false, VENUE_DAYS_MEASURE_KEYS.shown)] },
  VenueUseView: { kind: "union", by: "state", variants: [
    variant("not_counted", VENUE_USE_VIEW_KEYS.not_counted),
    variant("too_few", VENUE_USE_VIEW_KEYS.too_few),
    variant("counted", VENUE_USE_VIEW_KEYS.counted, {
      days: { shape: "VenueUseDay", list: true }, weeks: { shape: "VenueUseWeek", list: true } }),
  ] },
  VenueUseDay: object(VENUE_USE_DAY_KEYS),
  VenueUseWeek: object(VENUE_USE_WEEK_KEYS),
  VenueInsightsView: object(VENUE_INSIGHTS_KEYS, {
    totals: { shape: "VenueInsightTotals" },
    startedRate: { shape: "VenueRate" },
    byDelivery: { shape: "VenueByDelivery" },
    typicalDaysToStart: { shape: "VenueDaysMeasure" },
    use: { shape: "VenueUseView" },
  }),
  VenueInsightTotals: object(VENUE_INSIGHT_TOTALS_KEYS, { started: { shape: "VenueTotal" }, waiting: { shape: "VenueTotal" } }),
  VenueByDelivery: object(VENUE_BY_DELIVERY_KEYS, { emailed: { shape: "VenueRate" }, handed: { shape: "VenueRate" } }),
  VenueStaffLine: object(VENUE_STAFF_LINE_KEYS),
  VenueInvitationLine: object(VENUE_INVITATION_LINE_KEYS),
  VenueTeamView: object(VENUE_TEAM_KEYS, {
    staff: { shape: "VenueStaffLine", list: true },
    invitations: { shape: "VenueInvitationLine", list: true },
    recent: { shape: "VenueRecordEntry", list: true, nullable: true },
  }),
  VenueAccountView: object(VENUE_ACCOUNT_KEYS, {
    allowance: { shape: "VenueAllowanceView" },
    owners: { shape: "VenueOwner", list: true },
  }),
  VenueOwner: object(VENUE_OWNER_KEYS),
  VenueRecordEntry: object(VENUE_RECORD_ENTRY_KEYS),
  VenueRecordPage: object(VENUE_RECORD_PAGE_KEYS, { entries: { shape: "VenueRecordEntry", list: true } }),
  GiveOutcome: object(VENUE_GIVE_OUTCOME_KEYS, { plans: { shape: "VenuePlanLine", list: true } }),
};

function isScalar(value: unknown): boolean {
  return value === null || typeof value === "string" || typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function shapeFail(path: string, problem: string): never {
  throw new Error(`${path} ${problem}`);
}

function checkSlot(slot: VenueShapeSlot, value: unknown, path: string): void {
  if (slot.nullable && value === null) return;
  if (slot.list) {
    if (!Array.isArray(value)) shapeFail(path, "is not a list");
    value.forEach((item, index) => checkOne(slot.shape, item, `${path}[${index}]`));
    return;
  }
  checkOne(slot.shape, value, path);
}

function checkOne(shape: VenueShapeName | "value", value: unknown, path: string): void {
  if (shape === "value") {
    if (!isScalar(value)) shapeFail(path, "is not a plain value");
    return;
  }
  if (!isPlainObject(value)) shapeFail(path, "is not a plain object");
  const definition = VENUE_VIEW_SHAPES[shape];
  let fields: VenueObjectShape;
  if (definition.kind === "object") fields = definition;
  else {
    const chosen = definition.variants.find(option => option.when === value[definition.by]);
    if (!chosen) shapeFail(`${path}.${definition.by}`, "names no variant");
    fields = chosen.shape;
  }
  for (const key of Object.keys(value)) {
    if (!fields.keys.includes(key)) shapeFail(`${path}.${key}`, "is not an allowed key");
  }
  for (const key of fields.keys) {
    if (!Object.hasOwn(value, key)) shapeFail(`${path}.${key}`, "is missing");
    checkSlot(fields.slots[key] ?? { shape: "value" }, value[key], `${path}.${key}`);
  }
}

/**
 * Fails on any missing or extra key at any depth, on a nested object where a
 * plain value belongs, and on a plain value where an object or a list
 * belongs. Used by `view-model.test.ts`, `review-fixture.test.ts` and the
 * server's `payload-allowlist.test.ts`.
 */
export function assertExactShape(shapeName: VenueShapeName, value: unknown): void {
  checkOne(shapeName, value, shapeName);
}

// ── Builders ─────────────────────────────────────────────────────────────

/**
 * A plain value, or a thrown error. A builder that is handed an object where
 * a string belongs fails closed instead of passing the object through.
 */
function plain<T>(value: T): T {
  if (!isScalar(value)) throw new TypeError("A venue view holds a plain value here.");
  return value;
}

function listOf<T, R>(value: ReadonlyArray<T>, build: (item: T) => R): R[] {
  if (!Array.isArray(value)) throw new TypeError("A venue view holds a list here.");
  return value.map(item => build(item));
}

export function toVenueAllowanceView(input: VenueAllowanceView): VenueAllowanceView {
  return {
    limit: plain(input.limit),
    given: plain(input.given),
    left: plain(input.left),
    yearStart: plain(input.yearStart),
    renewsOn: plain(input.renewsOn),
    moreAsked: plain(input.moreAsked),
  };
}

export function toVenueShelfView(input: VenueShelfView): VenueShelfView {
  return {
    made: plain(input.made),
    given: plain(input.given),
    started: plain(input.started),
    waiting: plain(input.waiting),
    ready: plain(input.ready),
    sent: plain(input.sent),
    notDelivered: plain(input.notDelivered),
    withdrawn: plain(input.withdrawn),
  };
}

export function toVenueConsoleFrame(input: VenueConsoleFrame): VenueConsoleFrame {
  return {
    now: plain(input.now),
    sample: plain(input.sample),
    venue: { name: plain(input.venue.name), since: plain(input.venue.since) },
    viewer: { name: plain(input.viewer.name), initials: plain(input.viewer.initials), role: plain(input.viewer.role) },
    places: listOf(input.places, place => plain(place)),
    standing: plain(input.standing),
    issuing: { available: plain(input.issuing.available), reason: plain(input.issuing.reason) },
    email: { available: plain(input.email.available) },
    allowance: toVenueAllowanceView(input.allowance),
    shelf: input.shelf === null ? null : toVenueShelfView(input.shelf),
  };
}

export function toVenuePlanLine(input: VenuePlanLine): VenuePlanLine {
  return {
    id: plain(input.id),
    label: plain(input.label),
    weddingDate: plain(input.weddingDate),
    delivery: plain(input.delivery),
    state: plain(input.state),
    madeAt: plain(input.madeAt),
    startedOn: plain(input.startedOn),
    withdrawnAt: plain(input.withdrawnAt),
    resendAvailableAt: plain(input.resendAvailableAt),
    runsUntilAtLeast: plain(input.runsUntilAtLeast),
    daysLeftAtLeast: plain(input.daysLeftAtLeast),
    next: plain(input.next),
    sendUnconfirmed: plain(input.sendUnconfirmed),
  };
}

export function toVenuePlanDetail(input: VenuePlanDetail): VenuePlanDetail {
  return {
    id: plain(input.id),
    label: plain(input.label),
    weddingDate: plain(input.weddingDate),
    delivery: plain(input.delivery),
    state: plain(input.state),
    madeAt: plain(input.madeAt),
    startedOn: plain(input.startedOn),
    withdrawnAt: plain(input.withdrawnAt),
    resendAvailableAt: plain(input.resendAvailableAt),
    runsUntilAtLeast: plain(input.runsUntilAtLeast),
    daysLeftAtLeast: plain(input.daysLeftAtLeast),
    next: plain(input.next),
    sendUnconfirmed: plain(input.sendUnconfirmed),
    recipientEmail: plain(input.recipientEmail),
    sentAt: plain(input.sentAt),
    failedAt: plain(input.failedAt),
    madeBy: plain(input.madeBy),
    withdrawnBy: plain(input.withdrawnBy),
    sharedTimeline: null,
    canResend: plain(input.canResend),
    canWithdraw: plain(input.canWithdraw),
    canHandOver: plain(input.canHandOver),
    canCorrectAddress: plain(input.canCorrectAddress),
    canAddDate: plain(input.canAddDate),
  };
}

export function toVenueTotal(input: VenueTotal): VenueTotal {
  return input.withheld === true ? { withheld: true } : { withheld: false, count: plain(input.count) };
}

export function toVenueRate(input: VenueRate): VenueRate {
  return input.withheld === true
    ? { withheld: true }
    : { withheld: false, numerator: plain(input.numerator), denominator: plain(input.denominator), percent: plain(input.percent) };
}

export function toVenueDaysMeasure(input: VenueDaysMeasure): VenueDaysMeasure {
  return input.withheld === true ? { withheld: true } : { withheld: false, days: plain(input.days) };
}

export function toVenueUseView(input: VenueUseView): VenueUseView {
  if (input.state === "counted") {
    return {
      state: "counted",
      countedFrom: plain(input.countedFrom),
      countedThrough: plain(input.countedThrough),
      days: listOf(input.days, day => ({ day: plain(day.day), planning: plain(day.planning) })),
      weeks: listOf(input.weeks, week => ({ weekStart: plain(week.weekStart), planning: plain(week.planning) })),
    };
  }
  return input.state === "too_few" ? { state: "too_few" } : { state: "not_counted" };
}

export function toVenueInsightsView(input: VenueInsightsView): VenueInsightsView {
  return {
    totals: {
      given: plain(input.totals.given),
      withdrawn: plain(input.totals.withdrawn),
      started: toVenueTotal(input.totals.started),
      waiting: toVenueTotal(input.totals.waiting),
    },
    startedRate: toVenueRate(input.startedRate),
    byDelivery: { emailed: toVenueRate(input.byDelivery.emailed), handed: toVenueRate(input.byDelivery.handed) },
    typicalDaysToStart: toVenueDaysMeasure(input.typicalDaysToStart),
    use: toVenueUseView(input.use),
  };
}

export function toVenueStaffLine(input: VenueStaffLine): VenueStaffLine {
  return {
    memberRef: plain(input.memberRef),
    name: plain(input.name),
    initials: plain(input.initials),
    role: plain(input.role),
    email: plain(input.email),
    joinedOn: plain(input.joinedOn),
    you: plain(input.you),
    lastOwner: plain(input.lastOwner),
  };
}

export function toVenueInvitationLine(input: VenueInvitationLine): VenueInvitationLine {
  return {
    invitationRef: plain(input.invitationRef),
    email: plain(input.email),
    role: plain(input.role),
    sentOn: plain(input.sentOn),
    expiresOn: plain(input.expiresOn),
    by: plain(input.by),
    state: plain(input.state),
  };
}

export function toVenueRecordEntry(input: VenueRecordEntry): VenueRecordEntry {
  return {
    at: plain(input.at),
    dayOnly: plain(input.dayOnly),
    actor: plain(input.actor),
    kind: plain(input.kind),
    text: plain(input.text),
    planRef: plain(input.planRef),
  };
}

export function toVenueTeamView(input: VenueTeamView): VenueTeamView {
  return {
    staff: listOf(input.staff, toVenueStaffLine),
    invitations: listOf(input.invitations, toVenueInvitationLine),
    canManage: plain(input.canManage),
    recent: input.recent === null ? null : listOf(input.recent, toVenueRecordEntry),
  };
}

export function toVenueAccountView(input: VenueAccountView): VenueAccountView {
  return {
    standing: plain(input.standing),
    since: plain(input.since),
    allowance: toVenueAllowanceView(input.allowance),
    owners: listOf(input.owners, owner => ({ name: plain(owner.name) })),
    moreAskedOn: plain(input.moreAskedOn),
    canAsk: plain(input.canAsk),
  };
}

export function toVenueRecordPage(input: VenueRecordPage): VenueRecordPage {
  return { entries: listOf(input.entries, toVenueRecordEntry), older: plain(input.older) };
}

export function toGiveOutcome(input: GiveOutcome): GiveOutcome {
  return { plans: listOf(input.plans, toVenuePlanLine), replayed: plain(input.replayed) };
}

// ── Helpers every builder's caller uses ──────────────────────────────────

/** "Staff name" everywhere is `users.name`, which can be null until the first sync (DESIGN.md 6.6). */
export const STAFF_NAME_UNKNOWN = "A team member";
/** A member actor or subject that is null or no longer resolves. */
export const FORMER_MEMBER = "A former member";
/** The actor for an HQ act: a standing change, a terms change or an HQ withdrawal. */
export const HQ_ACTOR = "Signal Studio";
/** The actor for HQ's support view of the plans. */
export const HQ_SUPPORT_ACTOR = "Signal Studio support";

/** A member's name, or "A team member" when the name is not known. Never an address or a handle. */
export function staffDisplayName(name: string | null): string {
  if (typeof name !== "string") return STAFF_NAME_UNKNOWN;
  const trimmed = name.replace(/\s+/g, " ").trim();
  return trimmed ? trimmed : STAFF_NAME_UNKNOWN;
}

/**
 * The address the venue typed, only while the plan can still be emailed:
 * null once the plan is started or withdrawn, and null when there is none
 * (decision 10). Never the address of the account that started the plan,
 * which no console table holds.
 */
export function shownRecipient(
  plan: Readonly<{ recipientEmail: string | null; startObservedAt: number | null; withdrawnAt: number | null }>,
): string | null {
  if (plan.startObservedAt !== null || plan.withdrawnAt !== null) return null;
  return typeof plan.recipientEmail === "string" && plan.recipientEmail ? plan.recipientEmail : null;
}

// ── The record's fixed phrases (DESIGN.md 6.6) ───────────────────────────

/**
 * The text of each record entry, from fixed phrases. `{label}` is the venue's
 * own words for a couple; `{role}`, `{from}` and `{to}` are role words;
 * `{subject}` is a staff name. No phrase holds an address, a code, a term or
 * a time. `result.test.ts` holds these to the same bans as the screen text:
 * the shared ban list, "already given" and "still work", the mark ban, and
 * the exclamation, dash, price, term, three-months, sender and first-contact
 * bans. Only the `<time>` and unfilled-mark rule is for the two tables alone.
 */
export const VENUE_RECORD_PHRASES = {
  plan_issued_email: "made a plan for {label} to send by email",
  plan_issued_code: "made a plan for {label} to hand over",
  plan_sent: "sent the plan for {label} by email",
  plan_resent: "sent the plan for {label} again",
  plan_send_failed: "the email for {label} was not accepted for sending",
  plan_handover_read: "opened the link and code for {label}",
  plan_address_corrected: "changed the address for {label}",
  plan_date_added: "added a wedding date for {label}",
  plan_withdrawn: "withdrew the plan for {label}",
  plan_redeemed: "started their plan",
  staff_invited: "invited a new {role}",
  staff_invitation_cancelled: "cancelled an invitation for {aRole}",
  staff_joined: "joined as {role}",
  staff_role_changed: "changed {subject} from {from} to {to}",
  staff_removed: "removed {subject}",
  standing_changed: "changed the account's standing",
  terms_changed: "updated the account's terms",
  more_plans_asked: "asked about more plans",
  hq_view: "looked at this venue's plans",
  unknown: "made a change",
} as const;

/** Stands in for a label the record can no longer read. */
const UNKNOWN_LABEL = "a couple";
const ROLE_WORDS: Readonly<Record<VenueRole, string>> = { owner: "owner", coordinator: "coordinator", viewer: "viewer" };
const ROLE_WITH_ARTICLE: Readonly<Record<VenueRole, string>> = { owner: "an owner", coordinator: "a coordinator", viewer: "a viewer" };

export type VenueRecordFill = Readonly<{
  label?: string | null;
  delivery?: "email" | "code" | null;
  role?: string | null;
  from?: string | null;
  to?: string | null;
  subject?: string | null;
}>;

function roleWord(value: string | null | undefined): string {
  return value && Object.hasOwn(ROLE_WORDS, value) ? ROLE_WORDS[value as VenueRole] : "member";
}

function roleWithArticle(value: string | null | undefined): string {
  return value && Object.hasOwn(ROLE_WITH_ARTICLE, value) ? ROLE_WITH_ARTICLE[value as VenueRole] : "a member";
}

/**
 * The text of one record entry. An unknown kind, written by newer code,
 * reads "made a change" and is never dropped. A role outside the three reads
 * "member", so a stored payload value never reaches the page as written.
 */
export function venueRecordText(kind: string, fill: VenueRecordFill = {}): string {
  let phrase: string;
  if (kind === "plan_issued") phrase = fill.delivery === "email" ? VENUE_RECORD_PHRASES.plan_issued_email : VENUE_RECORD_PHRASES.plan_issued_code;
  else if (kind !== "plan_issued_email" && kind !== "plan_issued_code" && kind !== "unknown" &&
    Object.hasOwn(VENUE_RECORD_PHRASES, kind)) phrase = VENUE_RECORD_PHRASES[kind as keyof typeof VENUE_RECORD_PHRASES];
  else phrase = VENUE_RECORD_PHRASES.unknown;
  const values: Readonly<Record<string, string>> = {
    label: fill.label ? fill.label : UNKNOWN_LABEL,
    aRole: roleWithArticle(fill.role),
    role: roleWord(fill.role),
    from: roleWord(fill.from),
    to: roleWord(fill.to),
    subject: fill.subject ? fill.subject : FORMER_MEMBER,
  };
  // One pass, with a function, so a label holding "$&" or "{role}" is
  // inserted as written and never read again as a pattern.
  return phrase.replace(/\{(label|aRole|role|from|to|subject)\}/g, (_match, token: string) => values[token]);
}
