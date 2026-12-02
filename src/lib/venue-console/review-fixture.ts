/**
 * Review-mode fixture for the venue console. INVENTED: no real venue, couple,
 * address or code. This repository is public.
 *
 * Every console screen renders from this in demo and review mode, so the whole
 * surface can be opened without a database, a session or a sign-in, the same
 * way the couple-side review routes already work (`DEMO_MODE.md`).
 *
 * Glenmara House is the invented venue this repository's tests and labs
 * already use. Addresses use example.com. The codes have the real shape and
 * were typed by hand for this file: they were never minted and unlock nothing.
 * The same people on the same pinned morning appear in the design lab's
 * `data.js`, so a screen and its design can be compared like for like.
 *
 * The shape is the venue-facing shape. There is no field for anything inside a
 * couple's plan because the console can never show it, and
 * `review-fixture.test.ts` runs this file through the same payload checks a
 * real response must pass.
 */
import {
  behaviourTotal, toVenuePlanView, venueRate,
  type VenueEventKind, type VenuePlanView, type VenueRate, type VenueRole, type VenueStanding, type VenueTotal,
} from "./model";

/** Wednesday 14 April 2027, 10:40, Irish time. */
export const REVIEW_NOW = "2027-04-14T10:40:00+01:00";

export type VenueConsoleStaff = Readonly<{
  memberRef: string; name: string; initials: string; role: VenueRole; email: string; joinedOn: string;
}>;
export type VenueConsoleEvent = Readonly<{ at: string; actor: string; kind: VenueEventKind; text: string }>;

export type VenueConsoleView = Readonly<{
  now: string;
  venue: Readonly<{ name: string; slug: string; standing: VenueStanding; since: string; allowance: number | null }>;
  viewer: Readonly<{ name: string; initials: string; role: VenueRole }>;
  /** False when new plans cannot be made right now. Existing plans are unaffected. */
  issuingAvailable: boolean;
  /** False when email cannot be sent. A plan can still be made as a code and link. */
  emailAvailable: boolean;
  plans: readonly VenuePlanView[];
  usage: Readonly<{ thisMonth: number; total: number; started: number; waiting: number; withdrawn: number }>;
  totals: Readonly<{
    completeThrough: string;
    incomplete: boolean;
    started: number;
    rateStarted: VenueRate;
    addedDate: VenueTotal;
    activeThisMonth: VenueTotal;
    sharedTimeline: VenueTotal;
  }>;
  staff: readonly VenueConsoleStaff[];
  invitations: ReadonlyArray<Readonly<{ email: string; role: VenueRole; sentOn: string; by: string }>>;
  events: readonly VenueConsoleEvent[];
}>;

const plan = (
  row: Omit<VenuePlanView, "sentAt" | "startedOn" | "withdrawnAt" | "resendAvailableAt" | "sharedTimeline"> &
    Partial<Pick<VenuePlanView, "sentAt" | "startedOn" | "withdrawnAt" | "resendAvailableAt" | "sharedTimeline">>,
): VenuePlanView => toVenuePlanView({
  sentAt: null, startedOn: null, withdrawnAt: null, resendAvailableAt: null, sharedTimeline: false, ...row,
});

const PLANS: readonly VenuePlanView[] = [
  plan({ id: "p-11", label: "Emma & Oisín", weddingDate: null, delivery: "email", recipientEmail: "emma@example.com",
    state: "sent", madeAt: "2027-04-14T09:58:00+01:00", sentAt: "2027-04-14T09:58:00+01:00",
    resendAvailableAt: "2027-04-14T10:58:00+01:00" }),
  plan({ id: "p-10", label: "Niamh & Ruairí", weddingDate: "2028-05-21", delivery: "code", recipientEmail: null,
    state: "ready", madeAt: "2027-04-13T16:20:00+01:00" }),
  plan({ id: "p-09", label: "Clodagh & Marcus", weddingDate: "2027-10-16", delivery: "email", recipientEmail: "clodagh@example.com",
    state: "send_failed", madeAt: "2027-04-12T11:05:00+01:00" }),
  plan({ id: "p-08", label: "Sadhbh & Eoin", weddingDate: "2027-08-28", delivery: "email", recipientEmail: "sadhbh@example.com",
    state: "sent", madeAt: "2027-04-06T14:30:00+01:00", sentAt: "2027-04-06T14:30:00+01:00" }),
  plan({ id: "p-07", label: "Laura & Pádraig", weddingDate: "2027-07-24", delivery: "email", recipientEmail: "laura@example.com",
    state: "sent", madeAt: "2027-03-29T10:15:00+01:00", sentAt: "2027-03-29T10:15:00+01:00" }),
  plan({ id: "p-06", label: "Kate & Daniel", weddingDate: "2027-12-05", delivery: "email", recipientEmail: "kate@example.com",
    state: "withdrawn", madeAt: "2027-03-18T12:00:00+00:00", sentAt: "2027-03-18T12:00:00+00:00",
    withdrawnAt: "2027-03-26T09:12:00+00:00" }),
  plan({ id: "p-05", label: "Róisín & James", weddingDate: "2028-02-14", delivery: "email", recipientEmail: "james@example.com",
    state: "redeemed", madeAt: "2027-03-15T15:40:00+00:00", sentAt: "2027-03-15T15:40:00+00:00", startedOn: "2027-03-17" }),
  plan({ id: "p-04", label: "Aisling & Tom", weddingDate: "2027-07-03", delivery: "code", recipientEmail: null,
    state: "redeemed", madeAt: "2027-03-08T11:30:00+00:00", startedOn: "2027-03-08" }),
  plan({ id: "p-03", label: "Nora & Cian", weddingDate: "2027-06-12", delivery: "email", recipientEmail: "nora@example.com",
    state: "redeemed", madeAt: "2027-03-05T09:20:00+00:00", sentAt: "2027-03-05T09:20:00+00:00", startedOn: "2027-03-06" }),
  plan({ id: "p-02", label: "Mara & Finn", weddingDate: "2027-09-19", delivery: "email", recipientEmail: "mara@example.com",
    state: "redeemed", madeAt: "2027-03-03T10:12:00+00:00", sentAt: "2027-03-03T10:12:00+00:00", startedOn: "2027-03-04",
    sharedTimeline: true }),
  plan({ id: "p-01", label: "Ciara & Shane", weddingDate: "2027-05-08", delivery: "email", recipientEmail: "ciara@example.com",
    state: "redeemed", madeAt: "2027-03-02T13:45:00+00:00", sentAt: "2027-03-02T13:45:00+00:00", startedOn: "2027-03-02" }),
];

const STAFF: readonly VenueConsoleStaff[] = [
  { memberRef: "s-roisin", name: "Róisín Kehoe", initials: "RK", role: "owner", email: "roisin@glenmara.example", joinedOn: "2027-03-01" },
  { memberRef: "s-dara", name: "Dara Flynn", initials: "DF", role: "coordinator", email: "dara@glenmara.example", joinedOn: "2027-03-02" },
  { memberRef: "s-pauline", name: "Pauline Hayes", initials: "PH", role: "viewer", email: "accounts@glenmara.example", joinedOn: "2027-03-09" },
];

const EVENTS: readonly VenueConsoleEvent[] = [
  { at: "2027-04-14T09:58:00+01:00", actor: "Dara Flynn", kind: "plan_sent", text: "sent a plan to Emma & Oisín by email" },
  { at: "2027-04-13T16:20:00+01:00", actor: "Dara Flynn", kind: "plan_issued", text: "made a plan for Niamh & Ruairí to hand over" },
  { at: "2027-04-12T14:02:00+01:00", actor: "Róisín Kehoe", kind: "staff_invited", text: "invited a new coordinator" },
  { at: "2027-04-12T11:06:00+01:00", actor: "Signal Studio", kind: "plan_send_failed", text: "could not deliver the plan for Clodagh & Marcus" },
  { at: "2027-04-09T15:30:00+01:00", actor: "Signal Studio support", kind: "hq_view", text: "looked at this console to help with a question" },
  { at: "2027-04-06T14:30:00+01:00", actor: "Róisín Kehoe", kind: "plan_sent", text: "sent a plan to Sadhbh & Eoin by email" },
  { at: "2027-03-26T09:12:00+00:00", actor: "Róisín Kehoe", kind: "plan_withdrawn", text: "withdrew the plan for Kate & Daniel" },
  { at: "2027-03-17T19:44:00+00:00", actor: "Róisín & James", kind: "plan_redeemed", text: "started their plan" },
  { at: "2027-03-09T10:00:00+00:00", actor: "Róisín Kehoe", kind: "staff_joined", text: "added Pauline Hayes as a viewer" },
];

const BASE: VenueConsoleView = {
  now: REVIEW_NOW,
  venue: { name: "Glenmara House", slug: "glenmara-house", standing: "active", since: "2027-03-01", allowance: null },
  viewer: { name: "Dara Flynn", initials: "DF", role: "coordinator" },
  issuingAvailable: true,
  emailAvailable: true,
  plans: PLANS,
  usage: { thisMonth: 4, total: 11, started: 5, waiting: 5, withdrawn: 1 },
  totals: {
    completeThrough: "2027-04-12",
    incomplete: true,
    started: 5,
    // Ten plans given and not withdrawn; five started.
    rateStarted: venueRate(5, 10),
    addedDate: behaviourTotal(4),
    activeThisMonth: behaviourTotal(4),
    // One couple shares a timeline. A figure about fewer than three couples is withheld.
    sharedTimeline: behaviourTotal(1),
  },
  staff: STAFF,
  invitations: [{ email: "weddings@glenmara.example", role: "coordinator", sentOn: "2027-04-12", by: "Róisín Kehoe" }],
  events: EVENTS,
};

const OWNER = { name: "Róisín Kehoe", initials: "RK", role: "owner" } as const;
const VIEWER = { name: "Pauline Hayes", initials: "PH", role: "viewer" } as const;

/** Every state the console must render, by name. Used by the review routes. */
export const REVIEW_STATES = [
  "resting", "first-run", "payment-due", "cancelled", "issuing-unavailable", "email-unavailable", "viewer", "owner",
] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

/**
 * What a viewer receives. Not the coordinator's view with the list hidden:
 * the plans, staff, invitations and record are absent from the data, so there
 * is nothing for a mistake in the interface to reveal.
 */
function forViewer(view: VenueConsoleView): VenueConsoleView {
  return { ...view, viewer: VIEWER, plans: [], staff: [], invitations: [], events: [] };
}

export function reviewVenueConsole(state: ReviewState = "resting"): VenueConsoleView {
  switch (state) {
    case "first-run":
      return {
        ...BASE, viewer: OWNER, plans: [], events: [], invitations: [], staff: [STAFF[0]],
        usage: { thisMonth: 0, total: 0, started: 0, waiting: 0, withdrawn: 0 },
        totals: { ...BASE.totals, incomplete: false, started: 0, rateStarted: venueRate(0, 0),
          addedDate: behaviourTotal(0), activeThisMonth: behaviourTotal(0), sharedTimeline: behaviourTotal(0) },
      };
    case "payment-due": return { ...BASE, venue: { ...BASE.venue, standing: "payment_due" } };
    case "cancelled": return { ...BASE, venue: { ...BASE.venue, standing: "cancelled" }, issuingAvailable: false };
    case "issuing-unavailable": return { ...BASE, issuingAvailable: false };
    case "email-unavailable": return { ...BASE, emailAvailable: false };
    case "viewer": return forViewer(BASE);
    case "owner": return { ...BASE, viewer: OWNER };
    default: return BASE;
  }
}

/**
 * The code and link for one plan, to copy or print. Deliberately not part of
 * `VenueConsoleView`: in the real console this is a separate read that only an
 * owner or coordinator can make, one plan at a time, and it is recorded.
 */
const REVIEW_CODES: Readonly<Record<string, string>> = {
  "p-11": "VENUE-EMMA9-QSHN4",
  "p-10": "VENUE-NHRU8-FXTR2",
  "p-09": "VENUE-CLMR7-FXTR3",
  "p-08": "VENUE-SDEN6-FXTR4",
  "p-07": "VENUE-LRPD5-FXTR5",
};

export function reviewPlanHandover(planId: string): { code: string; link: string } | null {
  const code = REVIEW_CODES[planId];
  return code ? { code, link: `https://app.signalstudio.ie/redeem/${code}` } : null;
}
