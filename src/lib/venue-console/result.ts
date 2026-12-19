/**
 * What a console action answers, and every sentence a venue reads about it
 * (DESIGN.md sections 3.1, 5.14 and 7.3).
 *
 * The keys of a result are `reason` and `text`, never `code` or `message`:
 * both of those match `VENUE_FORBIDDEN_KEY_PATTERN`.
 *
 * The words are delegated drafts (founder question F20): plain, sentence
 * case, no exclamation marks, no dashes as punctuation, no promise of a
 * term, a sender, a price, a reply or a person acting. The screen sentences
 * are active: a finished action names the reader as the one who did it, and
 * a sentence any role may read makes the venue its subject, never "you".
 * Three keep a passive on purpose: `sent` (the provider accepts, and no
 * sender is named), `give_invalid` (words fixed by DESIGN.md 5.14) and the
 * `given` heading. The refusal sentences are the words of DESIGN.md 5.14.
 * `result.test.ts` holds both tables and the record phrases to the shared
 * ban list. `<left>`, `<limit>`, `<time>` and `<day>` are filled by the page
 * on the server from facts it can read again after the redirect; nothing
 * else is filled, and only `cooldown` names a time.
 *
 * Pure: imports nothing from the server (pin P12 console).
 */
import { venueRoleCan, type VenueRole } from "./model";
import type { VenuePlace } from "./view-model";

export type VenueCommonReason = "preview" | "switched_off" | "not_found" | "not_allowed" | "invalid" | "rate_limited" | "unavailable";

export type VenueResult<T, R extends string = never> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: VenueCommonReason | R; text: string; field?: string; retryAt?: string; left?: number; limit?: number }>;

const REFUSALS = {
  preview: "This is a sample venue. Changes are not saved.",
  switched_off: "This is not available right now. Nothing was changed.",
  not_found: "That could not be found.",
  not_allowed: "Your role does not include this.",
  invalid: "Something in that could not be accepted. Check what you entered and try again.",
  rate_limited: "That is a lot in one hour. Try again later.",
  unavailable: "That did not go through. Try again.",
  unconfirmed: "We could not confirm that email. Check the plan before sending again.",
  // The count only: who can ask differs by role, so the screen adds `moreAllowanceNotice`.
  limit_reached: "You have <left> of your <limit> plans left this year.",
  standing_closed: "This venue is no longer giving plans through Signal Studio, so new plans cannot be made. Couples who have started keep their plans.",
  issuing_unavailable: "New plans cannot be made right now.",
  email_unavailable: "Email is not set up here yet. Give the plan as a link and a code instead.",
  too_many: "Give up to 25 plans at a time.",
  cooldown: "This was sent recently. You can send it again after <time>.",
  send_failed: "The email was not accepted for sending. Check the address and try again.",
  sending: "An email for this plan is on its way out. Try again in a moment.",
  not_emailed: "This plan was not given by email.",
  already_started: "This couple has already started their plan.",
  already_withdrawn: "This plan has already been withdrawn.",
  already_set: "This plan already has a wedding date.",
  already_member: "That person is already on a venue's team.",
  already_invited: "An invitation went to that address in the last hour. Try again later.",
  member_cap: "This venue has reached the most people the console allows. Remove someone first.",
  invitation_cap: "There are 20 invitations waiting. Cancel one first.",
  last_owner: "A venue always keeps one owner. Make someone else an owner first.",
  wrong_address: "This invitation was sent to a different address. Sign in with that address.",
  unverified: "Verify your email address, then open the invitation again.",
  already_asked: "You asked on <day>.",
} as const;

export type VenueRefusalReason = keyof typeof REFUSALS;

/** One plain sentence per reason (DESIGN.md 5.14). */
export const VENUE_REFUSAL_TEXT: Readonly<Record<string, string>> = Object.freeze({ ...REFUSALS });

/** The only values `?done=` may carry (DESIGN.md 7.3). */
export const VENUE_DONE_KINDS = [
  "sent", "address_corrected", "date_added", "withdrawn", "invited", "invitation_cancelled", "role_changed", "removed", "asked",
] as const;
export type VenueDoneKind = (typeof VENUE_DONE_KINDS)[number];

const SCREEN = {
  // What a finished action says, by its `done` kind, to the person who did it.
  sent: "The email was accepted for sending.",
  address_corrected: "You changed the address.",
  date_added: "You added the wedding date.",
  withdrawn: "You withdrew the plan.",
  // True whether or not the email was accepted: the invitation is kept either
  // way (DESIGN.md 5.7, step 5), and its line on the team says pending or unsent.
  invited: "The invitation is on the team list.",
  invitation_cancelled: "You cancelled the invitation.",
  role_changed: "You changed the role.",
  removed: "That person is no longer on the team.",
  asked: "You asked about more plans.",

  // The given page's heading. The page reads it itself, never from the address.
  given: "Given just now",
  // The Give page, in place of `unavailable` and `invalid` (D48, D52).
  give_unavailable: "That may not have gone through. Check Plans before you give again.",
  give_invalid: "Something in that could not be accepted, so no plans were made. Enter them again.",
  // Before a give. The page fills both `<left>` and `<limit>`.
  give_uses: "Each couple uses one plan. You have <left> of your <limit> plans left this year.",
  give_by_hand: "You give plans as a link and a code for now.",

  // Standing. Coordinators and viewers are shown active for payment due and
  // pilot, so the notes they can read make the venue the subject.
  standing_active: "Active",
  standing_pilot: "Pilot",
  standing_payment_due: "Payment due",
  standing_cancelled: "Closed",
  standing_active_note: "This venue can give plans.",
  standing_pilot_note: "This venue is on a pilot. It can give plans.",
  standing_payment_due_note: "A payment is due. This venue can still give plans.",
  standing_cancelled_note: "This venue is no longer giving plans through Signal Studio. Couples who have started keep their plans.",

  // The allowance. Who can ask for more is `moreAllowanceNotice`, never these.
  allowance_left: "You have <left> of your <limit> plans left this year.",
  allowance_reached: "This venue has given all <limit> of this year's plans.",
  allowance_renews: "The count starts again on <day>.",

  // More plans. No price, no checkout, no promise of a reply. Chosen by `moreAllowanceNotice`.
  more_plans_can_ask: "You can ask for more plans.",
  more_plans_asked_on: "You asked on <day>.",
  more_plans_owner_only: "An owner can ask for more plans.",

  // The email preview: To and Subject only, with no sender line (decision 37).
  email_preview_note: "The couple gets this email.",
  // A plan whose last send could not be confirmed (DESIGN.md 5.3, step 6).
  send_unconfirmed: "We could not confirm the last email. Check with the couple before sending again.",
} as const;

export type VenueScreenKey = keyof typeof SCREEN;

/** Every other venue-facing sentence about standing, the allowance, more plans, the email preview and the give result. */
export const VENUE_SCREEN_TEXT: Readonly<Record<string, string>> = Object.freeze({ ...SCREEN });

type Query = Readonly<Record<string, string | string[] | undefined>>;

/** One string, or null: an absent value and a repeated one are both null. */
function oneValue(query: Query, key: string): string | null {
  if (!query || typeof query !== "object" || !Object.hasOwn(query, key)) return null;
  const value = query[key];
  return typeof value === "string" ? value : null;
}

const doneKinds: ReadonlySet<string> = new Set(VENUE_DONE_KINDS);

/**
 * The one reader of `?done=` and `?refused=` for the console's pages (D57).
 * `done` only from `VENUE_DONE_KINDS`; `refused` only when it is the table's
 * own key, so `constructor` and `__proto__` give null. On Give, `unavailable`
 * and `invalid` read as the two give sentences. Anything else gives null.
 * The page fills `<left>`, `<limit>`, `<time>` and `<day>` in what it returns.
 */
export function resultNotice(place: VenuePlace, query: Query): string | null {
  const done = oneValue(query, "done");
  const refused = oneValue(query, "refused");
  if (done !== null && refused !== null) return null;
  if (done !== null) return doneKinds.has(done) ? SCREEN[done as VenueDoneKind] : null;
  if (refused === null || !Object.hasOwn(VENUE_REFUSAL_TEXT, refused)) return null;
  if (place === "give" && refused === "unavailable") return SCREEN.give_unavailable;
  if (place === "give" && refused === "invalid") return SCREEN.give_invalid;
  return VENUE_REFUSAL_TEXT[refused];
}

/**
 * The reasons an accept can show on the invitation page (D61). `switched_off`,
 * `not_found` and `not_allowed` are left out on purpose: the component's own
 * states already show those cases.
 */
export const INVITATION_NOTICE_REASONS = ["wrong_address", "unverified", "already_member", "member_cap", "preview", "unavailable"] as const;
const invitationReasons: ReadonlySet<string> = new Set(INVITATION_NOTICE_REASONS);

/** The invitation page's reader of `?refused=`. Never reads `done`. */
export function invitationNotice(query: Query): string | null {
  const refused = oneValue(query, "refused");
  if (refused === null || !invitationReasons.has(refused) || !Object.hasOwn(VENUE_REFUSAL_TEXT, refused)) return null;
  return VENUE_REFUSAL_TEXT[refused];
}

export type VenueTextFill = Readonly<{ left?: string | number; limit?: string | number; time?: string; day?: string }>;

/**
 * Fill the four marks a sentence may hold. A mark with no value is left as
 * written, so a missing fact shows up in a test instead of as a blank.
 */
export function fillVenueText(text: string, fill: VenueTextFill): string {
  return text.replace(/<(left|limit|time|day)>/g, (mark, name: keyof VenueTextFill) => {
    const value = fill[name];
    return value === undefined ? mark : String(value);
  });
}

/**
 * The sentence a screen puts after `limit_reached`, `allowance_reached` or the
 * allowance, so the way to ask (D3) is true for the person reading it. Only a
 * role with `billing.manage` can ask, which is an owner; anyone else is told
 * who can. An owner who has asked this allowance year is told the day.
 * `askedOn` is that day as the page writes it (the account's `moreAskedOn`),
 * or null. `role` is the signed-in person's, from the frame's viewer.
 */
export function moreAllowanceNotice(facts: Readonly<{ role: VenueRole; askedOn: string | null }>): string {
  if (!venueRoleCan(facts.role, "billing.manage")) return SCREEN.more_plans_owner_only;
  if (facts.askedOn) return fillVenueText(SCREEN.more_plans_asked_on, { day: facts.askedOn });
  return SCREEN.more_plans_can_ask;
}
