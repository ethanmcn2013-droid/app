import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { venueRoleCan } from "./model";
import {
  fillVenueText, INVITATION_NOTICE_REASONS, invitationNotice, moreAllowanceNotice, resultNotice, VENUE_DONE_KINDS,
  VENUE_REFUSAL_TEXT, VENUE_SCREEN_TEXT,
} from "./result";
import { reviewVenueConsole } from "./review-fixture";
import { VENUE_RECORD_PHRASES } from "./view-model";

const REFUSAL_REASONS = [
  "preview", "switched_off", "not_found", "not_allowed", "invalid", "rate_limited", "unavailable",
  "unconfirmed", "limit_reached", "standing_closed", "issuing_unavailable", "email_unavailable", "too_many", "cooldown",
  "send_failed", "sending", "not_emailed", "already_started", "already_withdrawn", "already_set", "already_member",
  "already_invited", "member_cap", "invitation_cap", "last_owner", "wrong_address", "unverified", "already_asked",
] as const;

const TABLES: ReadonlyArray<[string, Readonly<Record<string, string>>]> = [
  ["VENUE_REFUSAL_TEXT", VENUE_REFUSAL_TEXT],
  ["VENUE_SCREEN_TEXT", VENUE_SCREEN_TEXT],
];

function sentences(): Array<[string, string]> {
  return TABLES.flatMap(([table, texts]) => Object.entries(texts).map(([key, text]): [string, string] => [`${table}.${key}`, text]));
}

function sentencesAndPhrases(): Array<[string, string]> {
  return [
    ...sentences(),
    ...Object.entries(VENUE_RECORD_PHRASES).map(([key, text]): [string, string] => [`VENUE_RECORD_PHRASES.${key}`, text]),
  ];
}

// ── The tables ───────────────────────────────────────────────────────────

test("every reason has a sentence", () => {
  assert.deepEqual(Object.keys(VENUE_REFUSAL_TEXT).sort(), [...REFUSAL_REASONS].sort());
  for (const reason of REFUSAL_REASONS) {
    const text = VENUE_REFUSAL_TEXT[reason];
    assert.equal(typeof text, "string", reason);
    assert.match(text, /^[A-Z].*\.$/, `${reason} is one sentence-case sentence`);
  }
  assert.equal(Object.isFrozen(VENUE_REFUSAL_TEXT), true);
  assert.equal(Object.isFrozen(VENUE_SCREEN_TEXT), true);
});

test("the words fixed by the design are the words in the table", () => {
  assert.equal(VENUE_REFUSAL_TEXT.invalid, "Something in that could not be accepted. Check what you entered and try again.");
  assert.equal(VENUE_SCREEN_TEXT.give_unavailable, "That may not have gone through. Check Plans before you give again.");
  assert.equal(VENUE_SCREEN_TEXT.give_invalid, "Something in that could not be accepted, so no plans were made. Enter them again.");
  assert.match(VENUE_REFUSAL_TEXT.rate_limited, /Try again later\.$/);
  assert.match(VENUE_REFUSAL_TEXT.already_invited, /Try again later\.$/);
  assert.equal(VENUE_REFUSAL_TEXT.already_asked, "You asked on <day>.");
  assert.equal(VENUE_SCREEN_TEXT.more_plans_asked_on, "You asked on <day>.");
});

test("each of the nine done kinds, given, give_unavailable and give_invalid is a key of VENUE_SCREEN_TEXT", () => {
  for (const key of [...VENUE_DONE_KINDS, "given", "give_unavailable", "give_invalid"]) {
    assert.ok(Object.hasOwn(VENUE_SCREEN_TEXT, key), key);
    assert.equal(typeof VENUE_SCREEN_TEXT[key], "string", key);
  }
  for (const [key, text] of Object.entries(VENUE_SCREEN_TEXT)) assert.match(text, /^[A-Z]/, `${key} starts in sentence case`);
});

test("VENUE_DONE_KINDS is exactly the nine kinds", () => {
  assert.deepEqual([...VENUE_DONE_KINDS], [
    "sent", "address_corrected", "date_added", "withdrawn", "invited", "invitation_cancelled", "role_changed", "removed", "asked",
  ]);
});

// ── resultNotice (D57) ───────────────────────────────────────────────────

test("resultNotice: given, the give sentences and prototype keys give null", () => {
  for (const done of ["given", "give_unavailable", "give_invalid", "constructor", "__proto__", "toString", "unavailable"]) {
    assert.equal(resultNotice("home", { done }), null, `done=${done}`);
    assert.equal(resultNotice("give", { done }), null, `give done=${done}`);
  }
  for (const refused of ["constructor", "__proto__", "toString", "hasOwnProperty", "given", "give_unavailable", "sent"]) {
    assert.equal(resultNotice("plans", { refused }), null, `refused=${refused}`);
    assert.equal(resultNotice("give", { refused }), null, `give refused=${refused}`);
  }
  // Only the query's own values are read.
  assert.equal(resultNotice("plans", Object.create({ done: "sent" })), null);
  assert.equal(resultNotice("plans", JSON.parse('{"__proto__": {"refused": "invalid"}}')), null);
});

test("resultNotice: a repeated or absent value gives null", () => {
  assert.equal(resultNotice("plans", {}), null);
  assert.equal(resultNotice("plans", { done: undefined }), null);
  assert.equal(resultNotice("plans", { done: ["sent", "sent"] }), null);
  assert.equal(resultNotice("plans", { refused: ["invalid", "unavailable"] }), null);
  assert.equal(resultNotice("plans", { done: ["sent"] }), null);
  assert.equal(resultNotice("plans", { done: "sent", refused: "invalid" }), null, "both at once read as neither");
  assert.equal(resultNotice("plans", { done: "" }), null);
});

test("resultNotice: Give reads unavailable and invalid as its own sentences; other pages read the ordinary ones", () => {
  assert.equal(resultNotice("give", { refused: "unavailable" }), VENUE_SCREEN_TEXT.give_unavailable);
  assert.equal(resultNotice("give", { refused: "invalid" }), VENUE_SCREEN_TEXT.give_invalid);
  assert.equal(resultNotice("plans", { refused: "unavailable" }), VENUE_REFUSAL_TEXT.unavailable);
  assert.equal(resultNotice("plans", { refused: "invalid" }), VENUE_REFUSAL_TEXT.invalid);
  assert.equal(resultNotice("give", { refused: "limit_reached" }), VENUE_REFUSAL_TEXT.limit_reached);
});

test("resultNotice: each done kind and each reason gives its own sentence", () => {
  const seen = new Set<string>();
  for (const done of VENUE_DONE_KINDS) {
    const notice = resultNotice("plans", { done });
    assert.equal(notice, VENUE_SCREEN_TEXT[done], done);
    assert.ok(notice && !seen.has(notice), `${done} has a sentence of its own`);
    seen.add(notice as string);
  }
  for (const refused of REFUSAL_REASONS) {
    assert.equal(resultNotice("plans", { refused }), VENUE_REFUSAL_TEXT[refused], refused);
  }
  assert.equal(new Set(Object.values(VENUE_REFUSAL_TEXT)).size, REFUSAL_REASONS.length, "each reason has words of its own");
});

// ── invitationNotice (D61) ───────────────────────────────────────────────

test("invitationNotice: wrong_address gives its sentence; last_owner, __proto__ and done=invited give null", () => {
  assert.equal(invitationNotice({ refused: "wrong_address" }), VENUE_REFUSAL_TEXT.wrong_address);
  assert.equal(invitationNotice({ refused: "last_owner" }), null);
  assert.equal(invitationNotice({ refused: "__proto__" }), null);
  assert.equal(invitationNotice({ refused: "constructor" }), null);
  assert.equal(invitationNotice({ done: "invited" }), null);
  for (const left of ["switched_off", "not_found", "not_allowed"]) assert.equal(invitationNotice({ refused: left }), null, left);
});

test("invitationNotice: a repeated or absent value gives null", () => {
  assert.equal(invitationNotice({}), null);
  assert.equal(invitationNotice({ refused: undefined }), null);
  assert.equal(invitationNotice({ refused: ["wrong_address", "wrong_address"] }), null);
  assert.equal(invitationNotice(Object.create({ refused: "wrong_address" })), null);
});

test("invitationNotice: each of the six accepted reasons gives its own sentence", () => {
  assert.deepEqual([...INVITATION_NOTICE_REASONS], ["wrong_address", "unverified", "already_member", "member_cap", "preview", "unavailable"]);
  const seen = new Set<string>();
  for (const refused of INVITATION_NOTICE_REASONS) {
    const notice = invitationNotice({ refused });
    assert.equal(notice, VENUE_REFUSAL_TEXT[refused], refused);
    assert.ok(notice && !seen.has(notice), refused);
    seen.add(notice as string);
  }
});

// ── What the words may say ───────────────────────────────────────────────

test("no sentence holds <time> except cooldown, and no sentence holds a mark the page cannot fill", () => {
  for (const [where, text] of sentences()) {
    if (where === "VENUE_REFUSAL_TEXT.cooldown") assert.match(text, /<time>/);
    else assert.doesNotMatch(text, /<time>/, where);
    assert.doesNotMatch(text, /<(?!(?:left|limit|time|day)>)[^>]*>/, where);
  }
});

test("no sentence or record phrase promises a mark", () => {
  for (const [where, text] of sentencesAndPhrases()) assert.doesNotMatch(text, /marked|highlighted|below|above/i, where);
});

test("no sentence has an exclamation mark, a dash used as punctuation, a price, or a promise about the length of a plan", () => {
  for (const [where, text] of sentencesAndPhrases()) {
    assert.doesNotMatch(text, /!/, where);
    assert.doesNotMatch(text, /\s[-‐-―]\s|[–—―]|--/, where);
    assert.doesNotMatch(text, /[€£$]|\beuros?\b|\bprices?\b|\bcosts?\b|\bper (?:plan|couple|year|month)\b|\bfree\b/i, where);
    assert.doesNotMatch(text, /\b\d+\s*(?:days?|weeks?|months?|years?)\b|\bat least\b|\bruns until\b|\bexpir|\bforever\b|\blifetime\b|\b548\b/i, where);
  }
});

const SHARED_BAN_LIST: readonly RegExp[] = [
  /Signal Studio will|in touch|will reply|arrange/i,
  /Sent by/i,
  /€|discount|reduced rate/i,
  /\bVAT\b/,
  /licen[cs]e/i,
  /GDPR|complian/i,
];

test("no sentence or record phrase matches the shared ban list, already given or still work", () => {
  assert.equal(SHARED_BAN_LIST.length, 6);
  for (const [where, text] of sentencesAndPhrases()) {
    for (const pattern of SHARED_BAN_LIST) assert.doesNotMatch(text, pattern, `${where} against ${pattern}`);
    assert.doesNotMatch(text, /already given/i, where);
    assert.doesNotMatch(text, /still work/i, where);
  }
  // The VAT pattern is held by case and as a word, so ordinary words pass.
  for (const word of ["private", "avatar", "elevated"]) assert.doesNotMatch(word, SHARED_BAN_LIST[3]);
});

test("no sentence or record phrase says three months, ended, delivered or a sender's name", () => {
  for (const [where, text] of sentencesAndPhrases()) {
    assert.doesNotMatch(text, /three months|\b3 months\b|\bended\b|\bdelivered\b|\bdelivery\b/i, where);
    assert.doesNotMatch(text, /\bsender\b|\bsent by\b|\bfrom:|\bon behalf of\b|Signal Studio team|\bfrom (?:Signal Studio|us|the team)\b/i, where);
  }
});

function firstContactTerms(): string[] {
  const source = readFileSync(new URL("../../../scripts/check-first-contact-language.mjs", import.meta.url), "utf8");
  const terms: string[] = [];
  for (const name of ["DISCIPLINE", "TECHNICAL"]) {
    const block = new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`).exec(source);
    assert.ok(block, `${name} is declared in the first-contact script`);
    const listed = [...block[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);
    assert.ok(listed.length >= 10, `${name} parsed to ${listed.length} terms`);
    terms.push(...listed);
  }
  return terms;
}

test("no sentence or record phrase uses a word on the first-contact lists", () => {
  const terms = firstContactTerms();
  for (const term of ["backlog", "payload", "null"]) assert.ok(terms.includes(term), term);
  for (const [where, text] of sentencesAndPhrases()) {
    const lower = text.toLowerCase();
    for (const term of terms) {
      const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      assert.doesNotMatch(lower, new RegExp(`(?:^|[^a-z0-9-])${escaped}(?:[^a-z0-9-]|$)`), `${where} uses "${term}"`);
    }
  }
});

// ── Filling ──────────────────────────────────────────────────────────────

// ── Who is told they can ask, and what a sentence claims ─────────────────

test("limit_reached and allowance_reached state the count only, and offer no ask to a role that cannot", () => {
  for (const text of [VENUE_REFUSAL_TEXT.limit_reached, VENUE_SCREEN_TEXT.allowance_reached]) assert.doesNotMatch(text, /\bask\b/i, text);
});

test("moreAllowanceNotice: an owner can ask, an owner who has asked is told the day, anyone else is told an owner can", () => {
  assert.equal(moreAllowanceNotice({ role: "owner", askedOn: null }), VENUE_SCREEN_TEXT.more_plans_can_ask);
  assert.equal(moreAllowanceNotice({ role: "owner", askedOn: "15 March" }), "You asked on 15 March.");
  for (const role of ["coordinator", "viewer"] as const) {
    assert.equal(moreAllowanceNotice({ role, askedOn: null }), VENUE_SCREEN_TEXT.more_plans_owner_only, role);
    assert.equal(moreAllowanceNotice({ role, askedOn: "15 March" }), VENUE_SCREEN_TEXT.more_plans_owner_only, `${role}, after an ask`);
    assert.equal(venueRoleCan(role, "billing.manage"), false, role);
  }

  // The fixture's limit-reached state is a coordinator at the limit, who cannot ask.
  const atLimit = reviewVenueConsole("limit-reached");
  assert.equal(atLimit.frame.viewer.role, "coordinator");
  assert.equal(atLimit.frame.allowance.left, 0);
  assert.equal(atLimit.frame.issuing.reason, "limit_reached");
  assert.equal(atLimit.account?.canAsk, false);
  assert.equal(moreAllowanceNotice({ role: atLimit.frame.viewer.role, askedOn: atLimit.account?.moreAskedOn ?? null }), "An owner can ask for more plans.");
  const owner = reviewVenueConsole("owner");
  assert.equal(owner.account?.canAsk, true);
  assert.equal(moreAllowanceNotice({ role: owner.frame.viewer.role, askedOn: owner.account?.moreAskedOn ?? null }), "You can ask for more plans.");
});

test("the invitation's done sentence is true whether or not its email was accepted", () => {
  assert.doesNotMatch(VENUE_SCREEN_TEXT.invited, /\bsen[dt]|\bemail|\bdeliver/i);
});

test("a finished action names the reader as the one who did it; a sentence every role reads names the venue", () => {
  for (const kind of ["address_corrected", "date_added", "withdrawn", "invitation_cancelled", "role_changed", "asked"] as const) {
    assert.match(VENUE_SCREEN_TEXT[kind], /^You /, kind);
  }
  for (const key of ["standing_active_note", "standing_pilot_note", "standing_cancelled_note", "allowance_reached", "email_preview_note"]) {
    assert.doesNotMatch(VENUE_SCREEN_TEXT[key], /\byou\b|\bwe\b/i, key);
  }
});

// ── Filling ──────────────────────────────────────────────────────────────

test("give_uses reads correctly with one plan left", () => {
  assert.equal(fillVenueText(VENUE_SCREEN_TEXT.give_uses, { left: 1, limit: 80 }), "Each couple uses one plan. You have 1 of your 80 plans left this year.");
  assert.equal(fillVenueText(VENUE_SCREEN_TEXT.give_uses, { left: 2, limit: 80 }), "Each couple uses one plan. You have 2 of your 80 plans left this year.");
  assert.match(fillVenueText(VENUE_SCREEN_TEXT.give_uses, { left: 1 }), /<limit>/, "a page that forgets the limit shows the mark, and a test catches it");
});

test("only the four marks are filled, and a missing value is left as written", () => {
  assert.equal(fillVenueText(VENUE_REFUSAL_TEXT.limit_reached, { left: 0, limit: 80 }), "You have 0 of your 80 plans left this year.");
  assert.equal(fillVenueText(VENUE_SCREEN_TEXT.allowance_renews, { day: "15 March" }), "The count starts again on 15 March.");
  assert.equal(fillVenueText(VENUE_REFUSAL_TEXT.cooldown, {}), VENUE_REFUSAL_TEXT.cooldown);
  assert.equal(fillVenueText("<name> has <left>", { left: 3 }), "<name> has 3");
  assert.equal(fillVenueText("<left>", { left: "$&<limit>" }), "$&<limit>", "a value is inserted as written and not filled again");
});
