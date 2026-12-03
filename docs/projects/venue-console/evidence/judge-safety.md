# Judge: security, privacy and the brief

Lens: safety. Three designs for migration 0048 and the venue console server, read in full:

- `design-invariants.md` (invariants)
- `design-journeys.md` (journeys)
- `design-operations.md` (operations)

Code checked at App `feat-venue-console` HEAD `86971d49`. The only thing I ran was one in-memory libSQL probe (SQLite 3.45.1), from `probe-json.mjs` in this folder. Nothing else was run. Any claim below without a file:line is my reading of a design and is marked as such. Agent choices in the designs are delegated decisions, not founder approvals, and I judge them that way.

## Scores and ranking

| Rank | Design | Score | One line |
|---|---|---|---|
| 1 | invariants | 8.5 | The most boundaries are enforced in the database and in one module each. Two real gaps: the eligibility reference fails closed for some sponsor ids, and nothing redacts a bare code in Sentry. |
| 2 | operations | 7.0 | It has the safest defaults on use and authorisation order, and it correctly finds the reference pattern bug. Its schema is weak, code custody is spread across modules, it puts a bearer link in a result, and it cannot see an HQ withdrawal. |
| 3 | journeys | 5.5 | Good ideas (Sentry shape, address hidden after start, erased-start detection). But use marks can expose per-couple activity, a replay is read before authorisation, the reconcile join breaks silently, and an address-derived hash outlives the address. |

## Code facts that decide several findings

1. **The reference pattern rejects an underscore that sponsor ids may contain.** `sponsorId` is `/^[A-Za-z0-9_-]{1,96}$/` (`src/lib/venue-issuance/protocol.ts:71`). `eligibility.reference` is `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/` (`protocol.ts:76`), which has no underscore. `parseManifest` throws `invalid` on a mismatch (`protocol.ts:36,43-45`). Any design that puts a sponsor id inside the reference makes issuance fail for a venue whose sponsor id contains `_`. This fails closed: no leak and no wrong issuance, but that venue cannot give plans.
2. **Unguarded `json_extract` over `comp_codes.notes` errors.** Operators can mint comp codes with free-text notes (`src/server/actions/comp.ts:73`, `notes: input.notes ?? null`). My probe: a join on `json_extract(c.notes, '$.venue_issuance.licenseCodeId')` returned `SQLITE_ERROR: malformed JSON` as soon as one free-text row was in scope. The same join guarded by `CASE WHEN json_valid(c.notes) THEN ... END` returned the right row.
3. **Sentry does not redact a bare venue code.** `CREDENTIAL_SHAPE` covers only Google tokens and sealed envelopes (`src/lib/sentry-scrub.ts:59-60`). Path redaction does cover `/redeem/` and `/invite/` (`sentry-scrub.ts:72-75`, `/(s|share|invite|redeem|oauth)\/[^/?#]+/`). So a code that reaches an error message outside a URL is sent to Sentry in clear.
4. **Invitation tokens fit the existing path rule with any of the three prefixes.** `inviteReturnPath` accepts `/^\/invite\/([A-Za-z0-9_-]{1,128})\/?$/` (`src/lib/auth/invite-intent.ts:4`). `hashShareToken` accepts `/^[A-Za-z0-9_-]{8,256}$/` (`src/server/share-token.ts:44,104-109`). So `org-`, `org_` and `vs_` prefixes all work.
5. **The existing project invite page holds the invited address but shows it only after a match.** The preview loads `email` (`src/app/invite/[token]/page.tsx:59,86`). It is rendered only when the signed-in verified address equals it (`page.tsx:229-234`), "so the page cannot be used to enumerate email addresses".
6. **There is precedent for returning an accept link to the inviter.** The project invite action's result type carries `acceptUrl?: string` (`src/server/actions/settings.ts:518`).
7. **The forbidden-key net is key-based only.** `VENUE_FORBIDDEN_KEY_PATTERN` (`src/lib/venue-console/model.ts:218-219`) matches `code`, `token`, `secret` and others, but not `link` or `linkToCopy`. A secret carried as the value of such a key passes it.
8. **The final erasure batch matches all three designs' edit point.** It runs from `src/server/account-erasure.ts:1031`; the `workspaceMembers` delete is at `:1071-1073`, the fence `meta` delete at `:1074`, and the `users` delete at `:1075`.
9. **The console flag defaults to on outside production builds** (`src/lib/venue-console/flags.ts:35-39`), and the gate exposes `entryVisible` and `writesAllowed` (`flags.ts:46-51`).

## The attack questions, answered per design

### 1. Can one venue read or change another's data?

- **invariants.** No path found. The venue is a function of the session alone, because a unique index on `organisation_members(user_id)` holds (design-invariants.md:52,131). `VenueScope` is branded. `inOrganisation` throws on an empty id. Every write re-proves its scope. A composite FK `(organisation_id, plan_id)` stops an event in venue A pointing at venue B's plan (design-invariants.md:217). The tenant gate adds a fourth surface with weak tokens off (design-invariants.md:1716). The strongest answer of the three.
- **operations.** No path found. Re-prove is step a, before the replay lookup at step b (design-operations.md:822-823). The resolver fails closed on two memberships (design-operations.md:760-763). Every lookup is `WHERE id = ? AND organisation_id = grant.organisationId` (design-operations.md:775). Weaknesses: `organisation_events.plan_id` is a single-column FK (design-operations.md:173), so a scoping bug could attach another venue's plan to a record entry. One venue per person is held only by a check-then-insert in an immediate transaction, not by a unique index (design-operations.md:96-98).
- **journeys.** No cross-venue path found, but authorisation order is wrong. Step 1 of the give returns the existing plan rows for a request key, using an organisation id from a pre-read. `proveVenueMember` runs only at step 2 (design-journeys.md:887,891-892). A viewer, or a member removed or demoted between the pre-read and the transaction, gets a replay of plan ids for a known request key. This breaks the brief's "authorise every read and write on the server". Exploitability is low, since the key is random and client-held. The other gaps match operations: single-column plan FK (design-journeys.md:220-262 region, as read) and a non-unique `organisation_members(user_id)` index (design-journeys.md:149).

### 2. Can a code, fingerprint, project, user id or couple account address leak?

- **invariants.** One module, `code-custody.ts`, is the only importer of `readCode` (design-invariants.md:53,721,818,1904). `revealHandover` writes `plan_handover_read` before it returns `{ code, link }`; if the write fails, no code is returned (design-invariants.md:54,1014). The link is never an anchor, because a signed-in GET of `/redeem/<code>` redeems (`src/app/redeem/[code]/page.tsx:46-54`). Database CHECKs refuse `@`, `VENUE-` and anything over 70 characters in an event payload. They refuse a user id unless the actor is a member, and couple the `couple` actor to `plan_redeemed` (design-invariants.md:220-224). The label refuses a code shape. `logVenueFailure` logs only the error name. **Gap:** nothing redacts a bare `VENUE-XXXXX-XXXXX` in Sentry (code fact 3). An unexpected throw from a lower layer that interpolates the code bypasses `logVenueFailure` and reaches Sentry in clear. **Minor:** the account export's `venueStaff` section includes `organisationId` (design-invariants.md:1686-1690 region), a raw identifier in an export.
- **operations.** The code is never in a give result; the reveal is a POST that writes `plan_handover_read` (design-operations.md:38,870). **Gaps:**
  - (a) `readCode` is imported by `manifest.ts`, `reconcile.ts` and the handover path (design-operations.md:575,617,870), so three modules hold a bearer in a variable, not one.
  - (b) The event payload CHECK is `json_valid AND length <= 512` only (design-operations.md:181). A code, a 64-character fingerprint or an address fits, and only `safeVenueEventPayload` stands in the way.
  - (c) Nothing at the database level stops a member-kind user id on `plan_redeemed` (design-operations.md:180).
  - (d) `inviteStaff` returns `linkToCopy`, the invitation URL with its secret, when email is not set up (design-operations.md:630). The key escapes the forbidden-key net (code fact 7). There is precedent in the project invite (code fact 6), so this is a gap rather than a breach, but it needs an explicit allowlist entry and a test that the value appears only there.
  - (e) No Sentry code shape.
  - (f) Export includes `organisationId` (design-operations.md:1199 onward, as read).
- **journeys.** It adds a `VENUE-` shape to `sentry-scrub.ts` with a test (design-journeys.md:822,1676), the only design to close code fact 3. The export carries the organisation name and no id, with the reason written down (design-journeys.md:1456). **Gaps:**
  - (a) Event payload CHECK is `json_valid AND length <= 200` with no `@` or `VENUE-` guard (design-journeys.md:220-262 region, as read).
  - (b) `previewInvitation` returns the invited `email` (design-journeys.md:801), and the design does not restate the match-before-show rule of `page.tsx:229-234`. Operations has the same shape (design-operations.md:632). Invariants returns only venue name and role and says it "never shows the address" (design-invariants.md:768,1092).
  - (c) On `?given=1` the reveal control "asks once on arrival" (design-journeys.md:1370). This turns a navigation into a code read: a refresh or a reopened tab reads and records it again. It departs from the explicit-ask rule that invariants cites as ADR-009 line 66 (design-invariants.md:53). Each read is still a recorded POST, so this is a custody weakening, not a leak.

### 3. Can issuance happen without every required condition?

The required conditions are: role, console writes on, the issuance switch with matching environment, standing, the eligibility window, the allowance and the rate.

- **invariants.** One gate, `decideIssue` returning an `IssuePermit`, checks all of them in a fixed order inside the transaction. It is the only path to the store. Pass.
- **operations.** Pre-checks run the switch and capability. In the transaction, `givingBlock` checks environment, standing and window, then the daily rate, then the allowance, and the store is a savepoint (design-operations.md:812-829). Services re-check the console gate. Pass.
- **journeys.** Every condition is checked before a mint (design-journeys.md:885,892-897). The replay path at step 1 skips all of them, but it mints nothing. Pass for issuance; fails the authorise-every-read rule (question 1).
- **All three: the eligibility reference.** Invariants and journeys compose `venue-console:v1:<sponsorId>:r<rev>` (design-invariants.md:604; design-journeys.md:647,902). Journeys' own sponsor id CHECK admits `_` (design-journeys.md:370). Its test checks only "a 96-character sponsor id" (design-journeys.md:1498), so it would pass while the underscore case fails (code fact 1). Operations uses its own `org-` plus 32 hex id and calls out the defect (design-operations.md:25,554). Fail-closed only, but a real outage for affected venues.

### 4. Does anything break a redemption when the console is off?

None of the three. All keep the redeem page, the store and erasure free of any console import or flag. They extend the `flags.test.ts` scan list to the redeem page and erasure (design-operations.md:1258; design-journeys.md:1392; design-invariants.md:1600). Operations has the most explicit proof: the flag is off, the database stays byte-identical, an earlier plan still redeems, and the store still reads and withdraws it (design-operations.md:1303).

Journeys' reconcile is the one place where a console fault degrades silently. The unguarded join (design-journeys.md:999-1000) errors once any free-text comp code is in scope (code fact 2). It is wrapped in try/catch with a fixed log line (design-journeys.md:990), so pages render, but started state, `plan_redeemed` and every total stop updating for every venue. Redemption is unaffected.

Operations' and journeys' list state cannot see an HQ withdrawal. Operations derives state from the row only (design-operations.md:923). Journeys' reconcile marks starts only (design-journeys.md:992-1017). A code HQ withdrew through the issuance service still lists as waiting, and a coordinator may hand over a dead code. Both re-check `readback` before acting on one plan, so nothing wrong is issued. Invariants' reconcile also marks HQ withdrawals.

### 5. Is anything undecided silently decided or promised?

- **The 548-day term.** All three keep `durationDays: 548` and forbid "three months after the day" (design-journeys.md:1513,1860; design-operations.md:670,1047; design-invariants.md:2173). Pass.
- **Founder question 6, the remainder under three.** None builds it. Invariants says so explicitly (design-invariants.md:1384); so does journeys (design-journeys.md:1867). Pass.
- **Shared timeline.** Null in all three (design-invariants.md:650,1255; design-journeys.md:1123,1865; design-operations.md:965,1050). Pass.
- **Typed address removal.** In journeys and operations it is a function with no schedule (design-journeys.md:800; design-operations.md:498). Pass.
- **Use marks to a real venue.** This is the one silent decision.
  - Journeys ships `USE_MARKS = "when_captured"` (design-journeys.md:681), so any deployment that turns capture on shows use to real venues.
  - Operations sets `showUseMarks: false` and names it a founder matter: no couple-facing notice or control exists yet (design-operations.md:501,1033,1451).
  - Invariants needs three things: capture on, a configured `VENUE_USE_COUNTED_FROM`, and five started plans (design-invariants.md:64). That is a deliberate configuration act, not a default, but it is still not a recorded founder decision.

  Operations is the right default.

### 6. Is the privacy boundary held for every per-couple field and total?

- **invariants.** Holds. It applies `venueRate` with a numerator rule (withheld under three as well as on a base under five), and fixes `model.ts:258-262`, which checks only the base. `waiting` is withheld whenever `started` is. The delivery split is paired. The median needs five. Use days and weeks are yes or no only, from five started plans. The weeks-as-marks rationale says why: "a weekly number beside a known started count leaves a remainder" (design-invariants.md:62,1386). `recipientEmail` stays visible on the detail after start, which the brief allows.
- **operations.** Holds: paired totals, rate and median floors, and use marks off. `given`, `emailed` and `handedOver` are exact, but those are the venue's own acts (design-operations.md:1031).
- **journeys.** **Breaks.** Weeks are sent as numbers (`couples: VenueTotal`, design-journeys.md:1136), passed through `behaviourTotal` only, so they are withheld under three (design-journeys.md:1210). There is no floor on started plans (design-journeys.md:1215, and no started floor in `buildUse`). Take a venue with exactly three started couples: a week showing 3 says each of those couples used Signal that week. That is per-couple activity, which the brief forbids. As the count changes week to week, the differences narrow it further. Day marks use a threshold of three (design-journeys.md:682) and inherit the same problem when started equals three. Journeys does hide the typed address once started (stricter than needed).

### 7. Is erasure ever blocked, or anything left behind?

- **Blocking.** No design adds a user FK, a trigger or a cascade, and the added statements cannot fail on a constraint. Invariants: four statements, with the reason "a delete, and updates to null that every CHECK allows" (design-invariants.md:1653-1672). Journeys: four (design-journeys.md:1421). Operations: three, with no subject column (design-operations.md:1181). All sit inside the batch at `account-erasure.ts:1071-1075` (code fact 8). Pass for all three.
- **Left behind.**
  - **journeys.** `request_hash` is NOT NULL (design-journeys.md:183) and is "a hash of the request body" (design-journeys.md:315), whose inputs include `recipientEmail` (design-journeys.md:883). The label, date and delivery are known to anyone with database access, so this hash confirms a guessed address after the address itself is removed. Whether it is salted is not stated; not verified.
  - **operations.** Nulls `request_hash` with the address (design-operations.md:1213), which closes this.
  - **invariants.** Leaves the address out of the hash (design-invariants.md:296).
  - **invariants.** Names one residue openly: an invitation addressed to an erased person stays until accepted, cancelled, replaced or swept (design-invariants.md:1680-1681 region). This is the venue's typed staff address, not account data. Acceptable, and named.

## Claims checked and found false

- **invariants.**
  - design-invariants.md:604. `eligibilityReference(sponsorId, rev)` builds `venue-console:v1:<sponsorId>:r<revision>`, which `parseManifest` rejects for any sponsor id with `_`. `protocol.ts:71` allows `_` and `protocol.ts:76` does not.
- **journeys.**
  - design-journeys.md:647,902 and the test at :1498. The same reference defect. The 96-character test does not cover `_`, and the sponsor id CHECK at :370 admits it.
  - design-journeys.md:999-1000. The reconcile join as written errors with `malformed JSON` once a free-text comp note exists (`comp.ts:73`; probe run on SQLite 3.45.1). The design treats it as a working read ("The list trusts the join", :1019).
- **operations.**
  - None found among the claims I checked. Decision 6 is correct (design-operations.md:25 against `protocol.ts:71,76`). `newId("org")` gives `org-` plus 32 hex (design-operations.md:554), which fits the pattern.

## Fatal flaws (must not ship as written)

- **invariants.** None fatal. It must fix the reference composition and add the Sentry code shape before merge.
- **operations.**
  - Weak event CHECKs. Payload length 512 with no `@` or `VENUE-` guard, no coupling of `plan_redeemed` to a null actor, and a single-column plan FK. This leaves the "never a code, fingerprint or couple account in the record" invariant to application code alone.
  - The list cannot see an HQ withdrawal.

  Neither is a leak today. Both must be fixed in the merge.
- **journeys.**
  - Numeric weekly use with no started floor, on by default when capture is on. This exposes per-couple activity.
  - Replay before authorisation.
  - Unguarded `json_extract` that silently stops reconcile everywhere.
  - An address-derived `request_hash` that survives address removal.

## Ideas worth keeping

- **invariants.**
  - Branded `VenueScope` and re-prove in every write.
  - A single `IssuePermit` gate.
  - A unique index on `organisation_members(user_id)`.
  - A composite `(organisation_id, plan_id)` FK.
  - Event CHECKs: payload ≤ 70, no `@`, no `VENUE-`; `(actor_kind='couple') = (kind='plan_redeemed')`; subject only for staff kinds; a code-shape GLOB on labels.
  - `code-custody.ts` as the only `readCode` importer.
  - The reveal writes its event before it returns.
  - A `json_valid`-guarded reconcile that also marks HQ withdrawals.
  - The `venueRate` numerator rule and one-way paired withholding.
  - Use as marks behind three conditions and five started plans.
  - `previewInvitation` that never returns the address.
  - No venue export in v1.
  - Erasure statements that cannot fail on a constraint.
  - A fourth tenant surface with weak tokens off.
- **operations.**
  - `showUseMarks: false` as a named founder matter.
  - Re-prove before the replay lookup.
  - The reference built from our own `org-` id.
  - `removeDueAddresses` nulls `request_hash` too.
  - Services re-check the console gate.
  - The resolver fails closed on two rows.
  - Per-venue limits that include reveals (120 an hour) and invitations.
  - `denialFor` maps a missing view to `not_found`.
  - The byte-identical flag-off test with a redemption still working.
  - An erasure column-inventory test that fails on an unclassified new column.
  - A rehearsal on a populated database.
- **journeys.**
  - The `VENUE-` shape in `sentry-scrub.ts` with a test.
  - The typed address hidden once a plan starts.
  - Erased-start detection through `erasedConsumptionKey` (`canonical.ts:14-15`).
  - An export with the organisation name and no id.
  - A structural test that only the erasure batch updates `organisation_events`.
  - A sentence test that bans "three months".
  - The `RESEND_BCC_DEV` release item.

## Advice for the engineer merging them

1. **Take invariants as the skeleton.** Scope, the permit, migration 0048's CHECKs, the composite FK, the unique `user_id` index, code custody, reveal ordering, the guarded reconcile with withdrawal marking, the suppression rules and the invitation preview.
2. **Fix the eligibility reference.** Compose it from our own organisation id, as operations does (`org-` plus 32 hex), or encode the sponsor id into the allowed alphabet. Add a test with a sponsor id that contains `_` (`protocol.ts:71,76`).
3. **Take journeys' Sentry `VENUE-XXXXX-XXXXX` shape** and its test into `sentry-scrub.ts`. This is a hash-pinned file, so refresh the pin in the same package.
4. **Take operations' `showUseMarks: false`** as the shipped default, on top of invariants' three conditions. Record use marks to real venues as an open founder question, not a delegated decision. Never send weekly numbers.
5. **Authorise before any read.** Re-prove is the first statement of every transaction, before the request-key lookup (operations' order).
6. **Leave the address out of `request_hash`** (invariants). Also null `request_hash` when the address is removed (operations), as belt and braces.
7. **Show no address in the invitation preview.** If the merge keeps an `email` field for the match, it stays server-side and is rendered only after the verified match, as `page.tsx:229-234` does today.
8. **Make the reveal an explicit press.** No auto-reveal on `?given=1`. If the founder wants the copy screen straight after giving, make it a deliberate one-click reveal and record it.
9. **Keep the export id-free** (journeys): organisation name, role and dates, no `organisationId`. Run `VENUE_FORBIDDEN_KEY_PATTERN` over the section.
10. **Gate `linkToCopy` behind a decision.** If the merge keeps an "email not set up" copy-link for staff invitations, list it in the allowlist by name. Add a value-level test that the secret appears in that one result only, since the key net misses it (`model.ts:218-219`). Otherwise drop it and refuse with `email_not_set_up`.
11. **Guard every `json_extract` over `comp_codes.notes`** with `json_valid` and add a regression fixture with a free-text note (`comp.ts:73`).
12. **Keep operations' tests:** the byte-identical flag-off proof, the erasure column inventory and the populated-database rehearsal. Keep journeys' structural test that only erasure updates the record.

Not verified in this review: anything that needs a running App, Studio-side behaviour, whether journeys' request hash is salted, and what page analytics records for `/redeem/` and `/invite/` (invariants also lists that as not verified, design-invariants.md:2168).
