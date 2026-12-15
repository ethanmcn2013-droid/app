/**
 * The venue console's rules, as pure functions.
 *
 * Nothing here touches a database, a session or the network, so every rule can
 * be tested directly and the same rules serve the review fixtures and, later,
 * the real reads. Where a rule is a founder decision that has not been made,
 * it is not encoded here: see the open questions in Studio
 * `docs/architecture/ADR-009-venue-console.md`.
 *
 * The model is organisation, member, plan, so that schools can give plans to
 * their teachers later. Everything exported here is named for venues, because
 * venues are who it is for today.
 */

// ── Roles ────────────────────────────────────────────────────────────────

export const VENUE_ROLES = ["owner", "coordinator", "viewer"] as const;
export type VenueRole = (typeof VENUE_ROLES)[number];

export const VENUE_ACTIONS = [
  "plans.view",
  "plans.issue",
  "plans.resend",
  "plans.withdraw",
  "plans.handover", // read the code and link, to copy or print
  "totals.view",
  "staff.manage",
  "billing.manage",
  "record.view", // the append-only activity record
] as const;
export type VenueAction = (typeof VENUE_ACTIONS)[number];

/**
 * Owner: staff, billing, everything. Coordinator: give, resend, withdraw.
 * Viewer: totals only. A viewer cannot see a plan list at all, because a list
 * of couples is not a total.
 *
 * None of these is, or can become, membership of a couple's project. There is
 * no action in this list that reads inside a plan, and
 * `src/server/venue-never-a-collaborator.test.ts` pins the other half.
 */
const CAPABILITIES: Readonly<Record<VenueRole, ReadonlySet<VenueAction>>> = {
  owner: new Set(VENUE_ACTIONS),
  coordinator: new Set<VenueAction>([
    "plans.view", "plans.issue", "plans.resend", "plans.withdraw", "plans.handover", "totals.view",
  ]),
  viewer: new Set<VenueAction>(["totals.view"]),
};

export function venueRoleCan(role: VenueRole, action: VenueAction): boolean {
  return CAPABILITIES[role].has(action);
}

/**
 * A venue always keeps one owner. True when removing or changing this member
 * would leave none. The check runs in the member service, inside the write's
 * transaction, and deliberately not as a database trigger: erasing a person's
 * account must never be blocked by a role they hold.
 */
export function wouldLeaveNoOwner(
  members: ReadonlyArray<{ userId: string; role: VenueRole }>,
  change: { userId: string; nextRole: VenueRole | null },
): boolean {
  const owners = members.filter(member => member.role === "owner");
  const target = members.find(member => member.userId === change.userId);
  if (target?.role !== "owner" || change.nextRole === "owner") return false;
  return owners.length === 1;
}

// ── Standing ─────────────────────────────────────────────────────────────

export const VENUE_STANDINGS = ["pilot", "active", "payment_due", "cancelled"] as const;
export type VenueStanding = (typeof VENUE_STANDINGS)[number];

/**
 * The allowance appears only when it is a positive whole number. The console
 * itself always has one (`organisations.allowance` is NOT NULL and the policy
 * module counts against it); this guard stays for any older caller that may
 * hold no number, so a cap is never invented from a missing value.
 */
export function shownAllowance(allowance: number | null | undefined): number | null {
  return typeof allowance === "number" && Number.isInteger(allowance) && allowance > 0 ? allowance : null;
}

// ── Plans ────────────────────────────────────────────────────────────────

export const VENUE_PLAN_STATES = ["ready", "sent", "send_failed", "redeemed", "withdrawn"] as const;
export type VenuePlanState = (typeof VENUE_PLAN_STATES)[number];

/** What the issuance readback says about the code behind a plan. */
export type PlanCapacity = "available" | "claimed" | "withdrawn";
/** What the plan's own row says about its email. */
export type PlanSendState = "none" | "sent" | "failed";

/**
 * One state per plan, from two sources that cannot disagree about capacity.
 * Whether a plan has been started or withdrawn comes only from the issuance
 * readback. Whether it was sent comes only from the plan's own row. Capacity
 * wins: a plan that was sent and then started is started.
 */
export function deriveVenuePlanState(input: { capacity: PlanCapacity; send: PlanSendState }): VenuePlanState {
  if (input.capacity === "withdrawn") return "withdrawn";
  if (input.capacity === "claimed") return "redeemed";
  if (input.send === "failed") return "send_failed";
  if (input.send === "sent") return "sent";
  return "ready";
}

/** A venue can withdraw a plan only until the couple starts it. */
export function canWithdrawPlan(state: VenuePlanState): boolean {
  return state === "ready" || state === "sent" || state === "send_failed";
}

export const RESEND_COOLDOWN_MS = 60 * 60 * 1000;

/**
 * When a plan may be sent again. A failed send can be retried straight away,
 * since nothing arrived. A delivered one waits out the cooldown, so a couple
 * is not sent the same email twice by two coordinators a minute apart.
 * Returns null when sending again does not apply.
 */
export function resendAvailableAtMs(input: {
  state: VenuePlanState; delivery: "email" | "code"; lastSentAtMs: number | null;
}): number | null {
  if (input.delivery !== "email") return null;
  if (input.state === "send_failed") return 0;
  if (input.state !== "sent" || input.lastSentAtMs == null) return null;
  return input.lastSentAtMs + RESEND_COOLDOWN_MS;
}

export const MAX_PLANS_PER_REQUEST = 25; // the issuance protocol's limit, restated and pinned by test

export const PLAN_LABEL_MAX = 80;

/**
 * The label is the venue's own words for a couple. It is shown back to the
 * venue and put in the email to the couple, so it is kept to one plain line.
 */
export function normalisePlanLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw.replace(/\s+/g, " ").trim();
  if (!label || label.length > PLAN_LABEL_MAX || /[\u0000-\u001f\u007f<>]/.test(label)) return null;
  return label;
}

// ── What a venue may see ─────────────────────────────────────────────────

/**
 * The whole of what a venue may be told about one plan. This list is the
 * privacy boundary in code: what the venue entered, the plan's state, and the
 * day the couple started. `toVenuePlanView` builds an object with exactly
 * these keys, and `model.test.ts` fails if a response or export ever carries
 * another one.
 *
 * Not here, by design: the code or its fingerprint (read separately, on
 * request, to copy or print), the redeeming account or its address, the
 * couple's project, when anyone was last active, and anything inside a plan.
 */
export const VENUE_PLAN_VIEW_KEYS = [
  "id",
  "label",
  "weddingDate",
  "delivery",
  "recipientEmail",
  "state",
  "madeAt",
  "sentAt",
  "startedOn",
  "withdrawnAt",
  "resendAvailableAt",
  "sharedTimeline",
] as const;
export type VenuePlanViewKey = (typeof VENUE_PLAN_VIEW_KEYS)[number];

export type VenuePlanView = Readonly<{
  id: string;
  /** The venue's own words for the couple. */
  label: string;
  /** The calendar day the venue entered, YYYY-MM-DD, or null. */
  weddingDate: string | null;
  delivery: "email" | "code";
  /** The address the venue typed. Never the address of the account that started the plan. */
  recipientEmail: string | null;
  state: VenuePlanState;
  madeAt: string;
  sentAt: string | null;
  /** A calendar day, not an instant: the day the couple started. */
  startedOn: string | null;
  withdrawnAt: string | null;
  resendAvailableAt: string | null;
  /**
   * Always null. No consent model exists for a couple to share their timeline
   * with a venue, so the field can never be true (DESIGN.md section 3.1).
   */
  sharedTimeline: null;
}>;

export function toVenuePlanView(input: VenuePlanView): VenuePlanView {
  // Built key by key on purpose. Spreading `input` would carry through
  // whatever a caller's wider row happened to hold.
  return {
    id: input.id,
    label: input.label,
    weddingDate: input.weddingDate,
    delivery: input.delivery,
    recipientEmail: input.recipientEmail,
    state: input.state,
    madeAt: input.madeAt,
    sentAt: input.sentAt,
    startedOn: input.startedOn,
    withdrawnAt: input.withdrawnAt,
    resendAvailableAt: input.resendAvailableAt,
    sharedTimeline: null,
  };
}

/**
 * Names that must never appear as a key anywhere in what a venue receives.
 * A blunt instrument beside the allowlist above: the allowlist says what is
 * permitted, this catches a forbidden field arriving under a new wrapper.
 */
export const VENUE_FORBIDDEN_KEY_PATTERN =
  /(code|fingerprint|token|secret|user_?id|clerk|workspace|project_?id|redeem(er|ed_?by)|account_?email|last_?(active|seen)|activity|rank|task|note|guest|budget|file|chat|message|collaborator|member_?list)/i;

/** Every key in a value, at any depth. */
export function collectKeys(value: unknown, into: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) value.forEach(item => collectKeys(item, into));
  else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      into.add(key);
      collectKeys(child, into);
    }
  }
  return into;
}

// ── Totals ───────────────────────────────────────────────────────────────

export const WITHHOLD_BEHAVIOUR_UNDER = 3;
export const WITHHOLD_RATE_UNDER = 5;

export type VenueTotal = Readonly<{ withheld: true } | { withheld: false; count: number }>;
export type VenueRate = Readonly<
  { withheld: true } | { withheld: false; numerator: number; denominator: number; percent: number }
>;

/**
 * A total that describes what couples did. Withheld when it describes fewer
 * than three couples.
 *
 * Phase A wrote this rule about the size of the group. It is applied here to
 * the figure itself, which is stricter and never shows more: a group under
 * three always yields a figure under three. The reason for the stricter
 * reading is that a venue can now see which couples have started, so a small
 * figure points at people in a way it could not before.
 */
export function behaviourTotal(count: number): VenueTotal {
  if (!Number.isInteger(count) || count < WITHHOLD_BEHAVIOUR_UNDER) return { withheld: true };
  return { withheld: false, count };
}

/**
 * A rate is withheld when fewer than five couples are in it, or when it
 * describes fewer than three of them. The second condition also covers a
 * negative numerator.
 */
export function venueRate(numerator: number, denominator: number): VenueRate {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) ||
      denominator < WITHHOLD_RATE_UNDER || numerator < WITHHOLD_BEHAVIOUR_UNDER || numerator > denominator) return { withheld: true };
  return { withheld: false, numerator, denominator, percent: Math.round((numerator / denominator) * 100) };
}

// ── The activity record ──────────────────────────────────────────────────

export const VENUE_EVENT_KINDS = [
  "plan_issued",
  "plan_sent",
  "plan_resent",
  "plan_send_failed",
  "plan_withdrawn",
  "plan_redeemed",
  "staff_invited",
  "staff_joined",
  "staff_role_changed",
  "staff_removed",
  "standing_changed",
  "hq_view",
  "plan_handover_read",
  "plan_address_corrected",
  "plan_date_added",
  "staff_invitation_cancelled",
  "more_plans_asked",
  "terms_changed",
] as const;
export type VenueEventKind = (typeof VENUE_EVENT_KINDS)[number];

/**
 * What an event may carry besides who, what, which plan and when. No address
 * and no code can be written, because there is no key to write them under.
 */
const EVENT_PAYLOAD_KEYS: Readonly<Record<VenueEventKind, readonly string[]>> = {
  plan_issued: ["delivery", "batchSize"],
  plan_sent: [],
  plan_resent: [],
  plan_send_failed: [],
  plan_withdrawn: [],
  plan_redeemed: [],
  staff_invited: ["role"],
  staff_joined: ["role"],
  staff_role_changed: ["from", "to"],
  staff_removed: ["role"],
  standing_changed: ["from", "to"],
  hq_view: [],
  plan_handover_read: [],
  plan_address_corrected: [],
  plan_date_added: [],
  staff_invitation_cancelled: ["role"],
  more_plans_asked: [],
  terms_changed: [],
};

/** The payload keys an entry kind may carry, for tests and the record reader. */
export function venueEventPayloadKeys(kind: VenueEventKind): readonly string[] {
  return EVENT_PAYLOAD_KEYS[kind];
}

const SAFE_PAYLOAD_VALUE = /^[a-z_]{1,24}$/;

/**
 * Keep only the keys this kind of event is allowed, and only short plain
 * values. Anything else is dropped rather than rejected: an audit entry that
 * fails to write is worse than one that says a little less.
 */
export function safeVenueEventPayload(
  kind: VenueEventKind, payload: Readonly<Record<string, unknown>> = {},
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const key of EVENT_PAYLOAD_KEYS[kind]) {
    const value = payload[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_PLANS_PER_REQUEST) out[key] = value;
    else if (typeof value === "string" && SAFE_PAYLOAD_VALUE.test(value)) out[key] = value;
  }
  return out;
}
