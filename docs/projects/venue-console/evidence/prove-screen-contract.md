# Screen contract: what each screen of the locked venue console needs from the server

Written 2 December 2026. Read-only study. Nothing was committed, installed, served or sent.

Path short forms used below:

- LAB = `docs/design/labs/venue-console-2026-12` in the App's `design-venue-console-directions` checkout (head c64cb535, `master.html` untracked)
- APP = the App's `feat-venue-console` checkout (branch feat/venue-console, head 86971d49)
- STUDIO = the Studio `docs-venue-console-records` checkout

(Proof-folder copy: only local absolute paths were rewritten.)

## 1. Short answer

The locked design can be served from the App with one frame, seven view models and twelve actions, but the model in `APP/src/lib/venue-console/model.ts` covers only about half of it today.

1. The model has the roles, the plan states, the resend rule, the label rule, the suppression rules and a twelve-key plan view. It has no allowance arithmetic, no term date, no actor on a plan, no failure reason, no result type for any action, no insights shape, no team or account shape, and no way to say "not available yet".
2. Nine groups of sentences in the lab cannot be made true by the server today. The three the task named are confirmed: "three months after the day" (the term is fixed at 548 days), the email's sender line (one global sender, and no plan email exists), and everything about use by day and by week (no venue-facing aggregate exists in the App). Section 6 lists all of them with a fallback rule each.
3. The lab fixture and the App review fixture disagree on names, on states and on arithmetic. The two that matter most: the lab's rate rule withholds a numerator under 3 and the App's `venueRate` does not, and the lab shows an allowance of 80 while the App fixture and its test pin `null`.
4. The result envelope must use `reason` and `text`. The keys `message` and `code` are caught by the App's own forbidden-key pattern, so the convention used elsewhere in the App cannot be copied as it is.
5. The design draws the couple's code on the card as soon as a plan is opened. ADR-009 says the code is read "only at the moment a coordinator asks to copy or print it". That is a conflict to settle, not a detail.

## 2. What I read and what I ran

Read in full: `LAB/lock.md`, `LAB/brief.md`, `LAB/fixture.js`, `LAB/lib.js`, `LAB/master.html` (script, lines 684 to 1823), `APP/src/lib/venue-console/model.ts`, `model.test.ts`, `review-fixture.ts`, `review-fixture.test.ts`, `flags.ts`, the venue map files `ui-shell.md` (all) and `auth-server.md` (sections 3d to 13), `STUDIO/docs/architecture/ADR-009-venue-console.md` and `STUDIO/content/hq/decisions/venue-console-2026-12-02.md`. Read in part: `APP/src/server/venue-issuance/store.ts`, `canonical.ts`, `APP/src/lib/venue-issuance/protocol.ts`, `APP/src/lib/venue-access-term.ts`, `APP/src/server/email.ts`, `APP/src/server/sponsored-use/capture.ts`, `APP/src/server/db/comp-redemption.ts` lines 55 to 80, `APP/src/server/actions/wedding-guests.ts` lines 34 to 48, `APP/src/server/actions/settings.ts` (grep only), and the Next.js docs named in section 3.

Ran, from APP:

- `node --import tsx --import ./src/test/register-server-only.mjs --test src/lib/venue-console/model.test.ts src/lib/venue-console/review-fixture.test.ts`: 24 tests, 24 pass, 0 fail.
- `node <proof folder>/_work/screen-contract-lab-numbers.cjs`: loads `fixture.js` and `lib.js` under a `window` shim and prints the numbers the master shows.
- `node --import tsx --import ./src/test/register-server-only.mjs <proof folder>/_work/screen-contract-app-numbers.ts`: prints the review fixture's figures.
- `node --import tsx --import ./src/test/register-server-only.mjs <proof folder>/_work/screen-contract-final-keys.ts`: runs every key proposed in section 8 through `VENUE_FORBIDDEN_KEY_PATTERN` and probes the pure rules. Result: no hits.

The three scripts are in `_work/` of the proof folder. They write nothing. They are not committed to it (see its README.md): the App's typecheck would pick up the `.ts` files, so they were left out rather than adapted.

## 3. Rules that shape every screen

| Rule | Evidence |
|---|---|
| Three roles, nine actions. Owner all. Coordinator: `plans.view`, `plans.issue`, `plans.resend`, `plans.withdraw`, `plans.handover`, `totals.view`. Viewer: `totals.view` only. The lab's table is identical. | `APP/src/lib/venue-console/model.ts:20-48`, `LAB/lib.js:172-176` |
| A viewer's data has no plans, staff, invitations or events. They are absent, not hidden. | `APP/src/lib/venue-console/review-fixture.ts:148-150`, test `review-fixture.test.ts:55-67` |
| A viewer has one place, Totals. Owner and coordinator have Home, Plans, Insights, Team, Account. | `LAB/master.html:836` |
| No venue response may carry a key matching `code, fingerprint, token, secret, user_id, clerk, workspace, project_id, redeemer, account_email, last_active, activity, rank, task, note, guest, budget, file, chat, message, collaborator, member_list`. | `APP/src/lib/venue-console/model.ts:218-219` |
| The one exception is the handover read, which returns the code and the link for one plan. | `STUDIO/docs/architecture/ADR-009-venue-console.md:66`, `APP/src/lib/venue-console/review-fixture.ts:184` |
| Only the state name and a plan's short id reach the address bar. Never names, an address or a code. | `LAB/master.html:1491-1498` |
| Server actions run one at a time per client, are public POST entry points, and must authenticate, authorise, validate and limit what they return. A batch of 25 is one call. | `APP/node_modules/next/dist/docs/01-app/02-guides/server-actions.md:26-30, 76-91` |
| `params` and `searchParams` are Promises in this Next.js. | `APP/node_modules/next/dist/docs/01-app/03-file-conventions/page.md:36-121` |
| A started plan runs 548 days. Nothing else is in the issuance manifest. | `APP/src/server/venue-issuance/store.ts:30`, `APP/src/lib/venue-issuance/protocol.ts:19, 56`, `APP/src/server/venue-issuance/canonical.ts:52` |

Three consequences for the contract:

1. The venue is resolved on the server from the signed-in member. No action or page takes a venue id from the client. A plan, member or invitation reference from the client is looked up inside the resolved venue, and another venue's reference answers `not_found`, the same answer as a reference that never existed.
2. A role that may not do something on its own venue gets `not_allowed`. A role that may not see a thing at all (a viewer asking for a plan) gets `not_found`, so existence is not revealed.
3. `message` and `code` cannot be result keys. The App's guest list result uses `message` (`APP/src/server/actions/wedding-guests.ts:37-39`); the venue envelope uses `reason` and `text` instead. Confirmed by the key script: `code` matches the pattern, and no key proposed below does.

## 4. The sixteen states, by role

Each state below lists what the screen reads, what it offers, what can go wrong and what the action must return. Field names are the proposed ones from section 8. "Drawn for" is the role the lab draws the state for (`LAB/master.html:722-739`).

### 4.1 Role matrix

| State | Drawn for | Owner | Coordinator | Viewer |
|---|---|---|---|---|
| home | coordinator | same, plus the payment notice when due | drawn | not reachable; receives Totals |
| give | coordinator | same | drawn | `not_found` |
| noemail | coordinator | same | drawn | `not_found` |
| given | coordinator | same | drawn | `not_found` |
| plans | coordinator | same | drawn | `not_found` |
| plan | coordinator | same | drawn | `not_found` |
| started | coordinator | same | drawn | `not_found` |
| insights | coordinator | same | drawn | the same facts under the name Totals (`LAB/master.html:1360-1367`) |
| team | owner | drawn, can manage | read-only list, no invite form, no record | absent |
| account | owner | drawn, can ask for more plans | read-only, "An owner can ask." (`LAB/master.html:1419`) | absent |
| first | owner | drawn | same, with no plans | Totals with nothing to count (not drawn) |
| loading | coordinator | same | drawn | must not be the plan sheet's skeleton (not drawn) |
| due | owner | notice shown | no notice (`LAB/master.html:1000`) | no notice |
| cancelled | owner | drawn, with "See Account" | same words, no link (`LAB/master.html:997`) | not drawn |
| unavailable | coordinator | same | drawn | not affected, a viewer cannot give |
| viewer | viewer | not applicable | not applicable | drawn |

### 4.2 home

- Reads: the frame (venue name, viewer, standing, issuing, email, allowance, shelf); the waiting plan lines in waiting order (not delivered first, then soonest wedding, then no date, `LAB/lib.js:157-163`); the week strip and its sentence (`LAB/master.html:1017-1024`); the payment notice for an owner.
- Offers: the give line (names only, `LAB/master.html:981-988`), "Give several at once", each row's next step ("Fix the address", "Copy link", "Send again", `LAB/master.html:925-934`), opening a plan.
- Can go wrong: giving is off for one of four reasons, and each has its own words. Standing closed: "The counter is closed." (`LAB/master.html:1006`). Issuing unavailable: "Plans cannot be made right now. Everything you have already given still works. Try again in a little while." (`LAB/master.html:992`). Allowance reached: "All 80 of this year's plans are given. More plans are available at a reduced rate." (`LAB/master.html:993`). Role: the control is absent.
- Needs from the server: `frame.issuing = { available, reason }` with `reason` one of `standing_closed`, `issuing_unavailable`, `limit_reached`, `switched_off`, so the screen picks the sentence without working it out again. The lab works it out in the browser (`LAB/master.html:776`); the server must be the one to decide.

### 4.3 give

- Reads: `frame.allowance.left` ("This uses 1 of your N plans left."), `frame.email.available`, venue name (card and email preview), viewer name.
- Offers: give one plan (label, optional wedding date, by email or by hand, the address when by email); give several (up to 25 lines, by hand only, no dates, `LAB/master.html:1094-1114`).
- Validation, with the design's words:

| Case | Words | Source |
|---|---|---|
| no names | "Add their names first." | `LAB/master.html:1524-1544` |
| date not readable | "That does not read as a date. Write it like 10 June 2028." | same |
| by email, no address | "Add their email address, or hand the plan over yourself." | same |
| address not an address | "That does not look like an email address." | same |
| several, none | "Add at least one couple, one on each line." | `LAB/master.html:1548` |
| several, over 25 | "That is more than 25. Give them in two goes." | `LAB/master.html:1549` |
| several, over what is left | "You have N plans left this year, and this is M." | `LAB/master.html:1545-1560` |

- Cases the design has no words for, which the server will still meet: a label over 80 characters (`PLAN_LABEL_MAX`, `APP/src/lib/venue-console/model.ts:132`); a wedding date in the past; the last plan given by a colleague between page load and submit; email switched off between page load and submit; the send refused by the provider after the plan was made; the same request sent twice; an action id that has rotated.
- Result needed: `givePlan` returns `{ ok: true, value: { plan, left } }` where `plan.state` is `sent`, `ready` or `send_failed`, so the next screen can say "On its way", "Ready to hand over" or that the address needs fixing. Refusals: `invalid` with `field`, `limit_reached` with `left` and `limit`, `standing_closed`, `issuing_unavailable`, `email_unavailable`, and the common ones. The live sentence "Plan sent to X. N plans left this year." needs `left` in the result.
- A batch is all or nothing, one manifest of at most 25 (`APP/src/lib/venue-issuance/protocol.ts:6`, `APP/src/lib/venue-console/model.ts:130`). `givePlans` returns `{ plans: VenuePlanLine[], left }`.
- Every give carries a client-made `requestKey`, so a retry after a lost response returns the same plans and takes nothing more from the allowance. The App already has a shape rule for such keys (`APP/src/lib/conversations/contracts.ts:94-96`).

### 4.4 noemail

- The give screen with `frame.email.available = false`. The email choice is disabled and reads "Email is not set up for Glenmara House yet." with "Until email is set up, every plan is handed over. An owner can ask Signal Studio to set it up." (`LAB/master.html:1129, 1132`).
- The server must refuse `givePlan` with `delivery: "email"` as `email_unavailable` and make nothing. It must not quietly make a hand-over plan the coordinator did not ask for.
- The second sentence is flagged in section 6: email is one global key today, not a per-venue setting.

### 4.5 given

- Reads: the plan or plans just made (from the action result, or by reference after a reload), `madeAt`, `madeBy`, `state`, `recipientEmail` for an emailed plan, and the handover (link and code) for a single plan (`LAB/master.html:1188-1213`).
- Offers: "Copy link", "Copy code", "Print the card", "Give another", "Done". For several: "Each couple has their own link and code. Open a line to copy them or to print the card." (`LAB/master.html:1199`), so a batch never shows 25 codes at once.
- Results needed: the handover read returns `{ link, code }` for one plan. "Copied" and "Could not copy" (`LAB/master.html:1582`) are the browser's clipboard answer; the server cannot know them and should not try.
- Not drawn: the given screen for an emailed plan whose send was refused. `givenHtml` says "On its way" whenever the delivery is email (`LAB/master.html:1207-1208`). With `plan.state = "send_failed"` the screen needs a third wording.
- "Nothing was just given." (`LAB/master.html:1194`) is the screen with no plan reference, for example after a reload with no reference in the address.

### 4.6 plans

- Reads: plan lines grouped Waiting to start, Started, Withdrawn, with counts for the filters All, Waiting, Started, Withdrawn (`LAB/master.html:967-979, 1216-1226`). Row columns: Couple, Wedding, Given, Standing, Runs until, Next step (`LAB/master.html:956`).
- Search matches the label only (`LAB/master.html:970`). The list line therefore needs no address, and the proposed `VenuePlanLine` leaves `recipientEmail` out.
- Empty states: "No plans yet.", "No couple matches ...", "No plans are waiting to start right now." (`LAB/master.html:977-979`). All three can be decided from the lines and the shelf counts.
- The "Runs until" cell for a started plan needs `runsUntilAtLeast`. For an unstarted plan it reads "18 months from their start", for a withdrawn one "Back on the shelf" (`LAB/master.html:941-943`).

### 4.7 plan (an open, unstarted plan)

- Reads `VenuePlanDetail`: label, wedding date, delivery, the address the venue typed, state, `madeAt`, `madeBy`, `sentAt`, `failedAt` and `failure` when not delivered, `resendAvailableAt`, and the handover for the card (`LAB/master.html:1286-1314, 1242-1253`).
- Offers and the result each needs:

| Action | Design words on success | Refusals the screen has words for | Result value |
|---|---|---|---|
| send again | "Sent again to X. You can send it once more in an hour." (`LAB/master.html:1614`) | "Send again in N min" (cooldown), "Email is not set up" (`LAB/master.html:1272`) | `{ plan, retryAt }`; refusal `cooldown` carries `retryAt` |
| fix the address and send | "Sent to X at the new address." | "That does not look like an email address." | `{ plan, retryAt }`; refusal `invalid` with `field: "recipientEmail"` |
| add the wedding date | "Wedding date added for X." | "Add their wedding date.", "That does not read as a date..." | `{ plan }`; refusal `invalid` with `field: "weddingDate"` |
| withdraw | "The plan for X is withdrawn and back on the shelf." plus the plans left (`LAB/master.html:1263-1270`) | "This plan has started, so it cannot be withdrawn. Their code has been used." (`LAB/master.html:1260`) | `{ plan, left }`; refusal `already_started` |
| copy link, copy code, print | "Copied" | "Could not copy" (browser only) | `{ link, code }` |

- The withdraw confirmation reads "Their link and code stop working, and this cannot be undone. The plan goes back on your shelf." with "Withdraw plan" and "Keep it" (`LAB/master.html:1266`). All of it is true from the server today: withdrawal refuses a claimed code (`APP/src/server/venue-issuance/store.ts:44, 51`). "Goes back on your shelf" is the delegated default for founder question 8, not a founder approval.
- The resend rule is already in the model: a failed send can be retried at once (returns 0), a sent one waits an hour, a hand-over plan has no resend (returns null) (`APP/src/lib/venue-console/model.ts:113-128`; probed by the key script).
- The date can be added only while the plan is waiting and has no date (`LAB/master.html:1286-1314`). There is no edit and no clear in the design. The server should enforce the same.

### 4.8 started (an open, started plan)

- Reads: label, wedding date, `startedOn` (a day, never an hour), `runsUntilAtLeast`, `madeAt`, `madeBy`, delivery, the address the venue typed. No handover: the card shows "Started 17 March" in place of the code (`LAB/master.html:870-875`).
- Offers nothing that changes the plan. "This plan has started, so it cannot be withdrawn. Their code has been used." (`LAB/master.html:1260`).
- Term words: "Runs until at least 2 September 2028" (`LAB/master.html:1236`). Flagged in section 6: the wedding-based sentence and date, and the shared timeline section.
- Must never read: the redeeming account's address, a last-active time, anything after the first day. The start day lives on `entitlements.started_at` (`APP/src/server/db/schema.ts:982`), written at claim (`APP/src/server/db/comp-redemption.ts:72-75`); the issuance readback carries a state and no time (`APP/src/server/venue-issuance/canonical.ts:56-83`). The console needs its own stored day for the plan, cut to a calendar day before it is stored.

### 4.9 insights

- Reads `VenueInsightsView`: totals (given, started, rate started, typical days to start, emailed and handed-over rates), the week strip, the weeks bars, the added-date count, `completeThrough` and `incomplete` (`LAB/master.html:1317-1347`).
- Offers nothing.
- Almost every figure that is not a count of the venue's own rows is flagged in section 6. The screen needs `use.available = false` and a plain "not available yet" state, which the design has not drawn.

### 4.10 team

- Reads `VenueTeamView`: staff (name, initials, role, email, joined day, "you", last-owner mark, "made an owner by"), open invitations (email, role, sent day, by whom), and for owners the activity record (`LAB/master.html:1370-1410`).
- A coordinator sees the list read-only, with staff and invitation addresses, and no record. The model has `staff.manage` only and no action for reading the list (`APP/src/lib/venue-console/model.ts:20-30`). Either add `staff.view` or state that any member with `plans.view` may read the list.
- Offers (owner only) and results:

| Action | Words | Refusals with words | Result value |
|---|---|---|---|
| invite | "Invitation sent to X, as an owner." | "Add their email address.", "That does not look like an email address.", "They are already here.", "They have already been invited." (`LAB/master.html:1652-1660`) | `{ invitation, sent }`; refusals `invalid`, `already_member`, `already_invited`, `email_unavailable` |
| cancel invitation | "The invitation to X is cancelled." | none drawn | `{}`; refusal `not_found` |
| change role | "X is now an owner." | "A venue always keeps one owner." (`LAB/master.html:1671`) | `{ staff, viewer }`; refusal `last_owner` |
| remove | "X is removed." after "They will no longer be able to open this console. To bring them back you would invite them again." | none drawn | `{}`; refusals `last_owner`, `not_found` |

- An owner can change their own role in the lab, and the screen then re-renders as the new role (`LAB/master.html:1674`). The result must return the viewer's new role, and the page must be refreshed in the same response.
- The last-owner rule is already pure and tested (`APP/src/lib/venue-console/model.ts:60-68`). It must be checked again inside the transaction, since two owners can demote each other at the same moment.
- Not drawn: an expired invitation, a removed or erased member in the record ("a former member", `STUDIO/docs/architecture/ADR-009-venue-console.md:68`), a seat limit (founder question 2, not decided, so none is built).

### 4.11 account

- Reads `VenueAccountView`: standing and its words, the day the venue joined, the allowance, the owners' names, whether more plans were asked for (`LAB/master.html:1413-1428`).
- Offers (owner only): "Ask about more plans", which becomes "Asked. Signal Studio will reply to Róisín Kehoe." (`LAB/master.html:1418, 1650`).
- Result needed: `{ askedOn }`. Flagged in section 6: nothing exists today that records or delivers the request.
- No price, no checkout. "There is no checkout here. Ask, and Signal Studio will arrange it with you." matches the decision record (`STUDIO/content/hq/decisions/venue-console-2026-12-02.md:73-79`).
- The standing words cover `active`, `payment_due` and `cancelled` only (`LAB/master.html:1415`). The model also has `pilot` (`APP/src/lib/venue-console/model.ts:72`), which would print nothing sensible.

### 4.12 first

- The home screen with no plans: three steps, the third "how long their plan runs" (`LAB/master.html:1032-1042`). Reads the frame only. `shelf.made = 0` selects it.
- Not drawn for a viewer. A viewer of a venue with no plans gets Totals with `given: 0` and every behavioural figure withheld.

### 4.13 loading

- No data. A screen reader status "Loading your plans" (`LAB/master.html:1043-1055`).
- The skeleton is the plan sheet. A viewer must not be shown a plan sheet skeleton. The role must be known before the skeleton is chosen, which means the layout resolves the frame and only the page body streams. How the App's shell does this for other routes is described in `ui-shell.md`; I did not test it.

### 4.14 due

- `standing = "payment_due"`. The owner sees "A payment is due. You can keep giving plans, and nothing changes for your couples. See Account" (`LAB/master.html:1001`). Giving stays on. This matches the delegated default (payment due does not pause giving).
- A coordinator sees no notice on Home, but the Account screen would show "A payment is due" to anyone who can open it, and a coordinator can (`LAB/master.html:836, 1415`). The design is inconsistent here. See section 9, item 4.

### 4.15 cancelled

- `standing = "cancelled"`. "The counter is closed." and "Glenmara House is no longer giving plans through Signal Studio, so new plans cannot be made. Couples who have started keep their plans." (`LAB/master.html:997, 1006`).
- In the lab, cancelled also switches off resend and withdraw: "Nothing can be sent or withdrawn while the counter is closed." (`LAB/master.html:926, 1255, 1263`). The delegated default says cancelled pauses giving. It does not say it pauses withdrawing. See section 9, item 3.
- What happens to plans given and not yet started is founder question 4, not decided. The screen must not say they still work and must not say they stop. The lab's sentence speaks only of couples who have started, which is safe.

### 4.16 unavailable

- `frame.issuing = { available: false, reason: "issuing_unavailable" }`. Words as in 4.2. Everything already given is unaffected, and resend and withdraw stay on.
- The App has the gate: `canVenueConsoleIssue` and `resolveVenueConsoleGate` (`APP/src/lib/venue-console/flags.ts:46-67`). The frame should carry the outcome, not the flags.

### 4.17 viewer

- Reads the frame (venue name, viewer, allowance) and `VenueTotalsView`. "Couples and their plans are seen only by owners and coordinators. You see the totals." (`LAB/master.html:1362`).
- The viewer's shelf does not draw "not delivered" (the lab passes a plain flag, `LAB/master.html:884-897`). The proposed viewer frame carries `shelf: null` and the counts come only through `VenueTotalsView`.
- Offers nothing. Every action answers `not_allowed`; every plan, staff or record read answers `not_found`.

## 5. Actions and their typed results

One envelope, proposed for a new pure module beside the model:

```ts
type VenueCommonReason =
  | "preview"        // Review and Demo: nothing is saved
  | "switched_off"   // the console's writes are off
  | "not_found"      // also the answer for another venue's reference
  | "not_allowed"    // the role may not do this
  | "invalid"        // carries `field`
  | "rate_limited"
  | "unavailable";   // the server could not finish; nothing changed, or the outcome is reported as such

type VenueRefusal<R extends string> = Readonly<{
  ok: false;
  reason: R | VenueCommonReason;
  text: string;                 // one plain sentence, safe to show as it is
  field?: "label" | "weddingDate" | "recipientEmail" | "labels" | "email" | "role";
  retryAt?: string;             // ISO instant, for `cooldown`
  left?: number;                // for `limit_reached`
  limit?: number;               // for `limit_reached`
}>;

type VenueResult<T, R extends string = never> = Readonly<{ ok: true; value: T }> | VenueRefusal<R>;
```

| Action | Role | Input (no venue id) | Value on success | Reasons beyond the common ones |
|---|---|---|---|---|
| `givePlan` | owner, coordinator | `requestKey, label, weddingDate, delivery, recipientEmail` | `{ plan: VenuePlanDetail, left }` | `limit_reached`, `standing_closed`, `issuing_unavailable`, `email_unavailable` |
| `givePlans` | owner, coordinator | `requestKey, labels[]` | `{ plans: VenuePlanLine[], left }` | `limit_reached`, `standing_closed`, `issuing_unavailable`, `too_many` |
| `resendPlan` | owner, coordinator | `planRef` | `{ plan, retryAt }` | `cooldown`, `email_unavailable`, `already_started`, `already_withdrawn`, `not_emailed`, `send_failed` |
| `correctAddress` | owner, coordinator | `planRef, recipientEmail` | `{ plan, retryAt }` | `email_unavailable`, `already_started`, `already_withdrawn`, `send_failed` |
| `addWeddingDate` | owner, coordinator | `planRef, weddingDate` | `{ plan }` | `already_started`, `already_withdrawn`, `already_set` |
| `withdrawPlan` | owner, coordinator | `planRef` | `{ plan, left }` | `already_started` |
| `readHandover` | owner, coordinator | `planRef` | `{ link, code }` (the one exempt response) | `already_started`, `already_withdrawn` |
| `inviteStaff` | owner | `email, role` | `{ invitation, sent }` | `already_member`, `already_invited`, `email_unavailable` |
| `cancelInvitation` | owner | `invitationRef` | `{}` | none |
| `changeStaffRole` | owner | `memberRef, role` | `{ staff, viewer }` | `last_owner` |
| `removeStaff` | owner | `memberRef` | `{}` | `last_owner` |
| `askForMorePlans` | owner | none | `{ askedOn }` | `already_asked` |

Notes on the table:

- `left` is a number or null. Null means the venue's record carries no allowance, and the screen then says nothing about how many are left (`LAB/brief.md:203`).
- Withdrawing a plan that is already withdrawn answers `ok: true` with the same plan. It is the same outcome, and a double click should not read as an error.
- `send_failed` on a resend is a refusal that still changed something: the plan's state is now `send_failed`. The page is refreshed in the same response so the row agrees.
- `readHandover` is the only response whose keys are not scanned. It must be a separate function, called for one plan, never part of a list or of `VenuePlanDetail`.
- The reason names are values, not keys, so the forbidden-key pattern does not apply to them. The keys were all checked.

## 6. Sentences the server cannot make true today

Each row gives the sentence, why it is not true, and the rule to follow until it is.

| # | Sentence in the lab | Where | Why the server cannot make it true | Until then |
|---|---|---|---|---|
| 1 | "Add it and their plan runs until three months after the day." and "Their plan runs until three months after the day." | `LAB/master.html:1090, 1092`; named in `LAB/lock.md:127-137` | The term is fixed at 548 days from the start (`APP/src/server/venue-issuance/store.ts:30`, `protocol.ts:19, 56`, `canonical.ts:52`). ADR-009 section 5 is not approved: "Until it is approved the interface must not make the promise." (`STUDIO/docs/architecture/ADR-009-venue-console.md:126`) | The hint under the date field promises nothing about length. |
| 2 | "3 months after their wedding day, which is later than 18 months from their start." and the later "Runs until" date | `LAB/master.html:1229-1241`, `LAB/lib.js:60-77` | Same cause. In the lab fixture one row changes: p-18 shows 7 September 2029 where the server's truth is 30 September 2028 (start 1 April 2027 plus 548 days; printed by the lab script). | `runsUntilAtLeast = startedOn + 548 days` for every started plan. No basis field. |
| 3 | "If they add a later wedding date of their own, it runs longer." | `LAB/master.html:1229-1241` | True in the code today only through the claim-time path: the couple's own project date is read once when they redeem (`APP/src/server/db/comp-redemption.ts:64-67`). A date they add later changes nothing. | Drop the sentence, or keep only "at least". |
| 4 | "From: Signal Studio for Glenmara House" and "Sent by Signal Studio for Glenmara House." | `LAB/master.html:1078, 1084`; named in `LAB/lock.md:127-137` | One global sender, default "Signal Tasks" (`APP/src/server/email.ts:8`); `sendEmail` takes no sender or reply-to (`email.ts:14-22`). Whether Signal Studio sends in the venue's name is open question 5 (`STUDIO/content/hq/decisions/venue-console-2026-12-02.md:116`). No plan email exists, and real email is out of scope. | The preview shows the sender the server will really use. |
| 5 | "nobody at Glenmara House can see what you plan unless you choose to share it" (email body); "Their timeline. X chose to share it with Glenmara House on 20 March." and "Open their timeline" | `LAB/master.html:1075-1087, 1258` | There is no consent model and no share path. The delegated default is not to wire it. | `sharedTimeline` stays null, the panel section is not rendered, and the email sentence ends at "can see what you plan". |
| 6 | "Your couples were planning on 6 of the last 7 days."; the week strip; "Couples planning each week" bars; "Every week since you joined on 1 March."; "A day counts when three or more couples used their plans."; "Counted to the end of Monday 12 April. The last two days are still being counted." | `LAB/master.html:1019, 1335-1336, 1346, 1364` | The App has no venue-facing daily or weekly use figure. The only capture is `task_created`, behind a flag, respecting the couple's opt-out, floored to the minute and held as a private receipt for delivery to Studio (`APP/src/server/sponsored-use/capture.ts:16-17, 40-76`). The reporting engine is out of scope. | `use.available = false`. The screen says use is not counted yet. No strip, no bars, no "counted to" line. |
| 7 | "11 couples have added a wedding date themselves" | `LAB/master.html:1342` | The couple's date lives on their project. No venue-safe count exists, and reading it per venue from the App would cross the boundary without a suppression path. The App fixture's `addedDate` and `activeThisMonth` have the same problem (`APP/src/lib/venue-console/review-fixture.ts:33-55`). | `addedDate: null`, and the line is not drawn. |
| 8 | "Not delivered" with "The address did not accept the email."; "On its way ... has gone to the address you typed" | `LAB/fixture.js:75`, `LAB/master.html:1207-1208, 1246` | There is no delivery webhook. The server knows only whether the provider accepted or refused the request at send time. With no key set, `sendEmail` reports success without sending (`APP/src/server/email.ts:38-54`). | `sent` means accepted for sending. `send_failed` means refused at send time, with a reason from a fixed list, never the provider's text. With email not configured, `frame.email.available` is false and nothing is marked sent. |
| 9 | "Asked. Signal Studio will reply to Róisín Kehoe." | `LAB/master.html:1418, 1650` | Nothing records or delivers the request. No event kind exists for it (`APP/src/lib/venue-console/model.ts:267-280`). | Record the request (an event and a day on the venue) where HQ can read it. Until HQ reads it, the screen says "Asked on 14 April." and does not promise a reply. |
| 10 | "They get an email with a link to join Glenmara House." | `LAB/master.html:1394` | No staff invitation email exists for venues, and real email is out of scope. | When email is unavailable the invite answers `email_unavailable`, or returns `sent: false` and the owner passes the link on by hand. That second path is not drawn. |
| 11 | "An owner can ask Signal Studio to set it up." (email) | `LAB/master.html:1132` | Email is one global key (`APP/src/server/email.ts:12`). There is no per-venue setup and no way to ask. | Say only that plans are handed over until email is available. |
| 12 | "Made 14 April by Dara Flynn", "Given by", "Withdrawn by", "made an owner by Róisín Kehoe" | `LAB/master.html:1242-1253, 1373` | The model's plan view has no actor (`APP/src/lib/venue-console/model.ts:158-171`). Tables for this are described in the ADR (`STUDIO/docs/architecture/ADR-009-venue-console.md:56-64`) but I did not find them built. | Add `madeBy`, `withdrawnBy`, `madeOwnerBy` as display names resolved on the server, "a former member" when the member is gone. |
| 13 | The record entry "started their plan", and `startedOn` itself | `LAB/fixture.js` events, `APP/src/lib/venue-console/review-fixture.ts:106` | The readback has no time, and redemption does not write to the console. The day has to be picked up when the console reads, or by a reconcile step. Which calendar the day is cut in (Irish or UTC) is not decided. | Store the day once, cut in Irish time to match the lab (`LAB/fixture.js` now is `+01:00`), and write the record entry as a day with no hour. |
| 14 | "Renews 1 March 2028." and "back on the shelf" | `LAB/master.html:899-911, 1266` | Both rest on delegated defaults for founder questions 7 and 8, not on a founder answer. They are sayable, as delegated decisions. | Compute both in the one policy module. |
| 15 | "More plans are available at a reduced rate." | `LAB/master.html:902, 993, 1425` | The founder said it, but the commercial terms still carry no number and need their own record "before any venue sees this" (`STUDIO/content/hq/decisions/venue-console-2026-12-02.md:73-79`). | Fine in rehearsal on test data. It is a release-gate item, not a build item. |

One stale line in the lab, not a screen sentence: `LAB/lock.md:104` says the Phase A amendment is still waiting. The decision record says it was confirmed the same day (`STUDIO/content/hq/decisions/venue-console-2026-12-02.md:13-17`).

## 7. The model against the design, and the two fixtures against each other

### 7.1 What the design needs that the model lacks

| Need | Used by | Note |
|---|---|---|
| Allowance arithmetic: given, left, year start, renewal day, what counts, limit reached | home, give, plan, account, viewer | The model has only `shownAllowance` (`model.ts:80-82`). The lab has the rest in `LAB/lib.js:89-121`. |
| `runsUntilAtLeast` | plans, started | `VENUE_EDITION_COUPLE_ACCESS_DAYS = 548` exists in `APP/src/lib/venue-access-term.ts:40`; the console model does not use it. |
| `madeBy`, `withdrawnBy` | given, plan, started | No actor in `VENUE_PLAN_VIEW_KEYS`. |
| `failedAt` and a failure reason from a fixed list | home, plan | `PlanSendState` is `none, sent, failed` only (`model.ts:92`). |
| Send states for "being sent" and "outcome not known" | given, plan | A send that times out is neither sent nor failed. |
| Shelf counts: made, given, started, waiting, ready, sent, not delivered, withdrawn | home, plans, viewer | Only `usage` in the review fixture, with different meanings. |
| Waiting order | home, plans | `LAB/lib.js:157-163`. |
| Typical days to start, and the emailed and handed-over rates | insights, viewer | `LAB/lib.js:136-152`. |
| Use by day and by week, with availability | home, insights, viewer | No shape at all in the model. |
| Staff line extras: you, last owner, made an owner by | team | `wouldLeaveNoOwner` exists (`model.ts:60-68`), the view does not. |
| Invitation reference and expiry | team | The fixture's invitation has `email, role, sentOn, by` only. |
| A "more plans asked" state | account | Nothing. |
| Event kinds: handover read, address corrected, date added, invitation cancelled, more plans asked | team (record) | `VENUE_EVENT_KINDS` has twelve kinds, none of these (`model.ts:267-280`). |
| A typed result for every action | all | Nothing. |
| Input rules for the wedding date and the address | give, plan, team | Only `normalisePlanLabel` (`model.ts:138-143`). |
| A read permission for the staff list | team | `staff.manage` only. |
| Why giving is off | home, give | `flags.ts` has the gate; no view field carries the reason. |

### 7.2 What the model has that the design does not use

- `usage.thisMonth` (review fixture) and the lab's own `thisMonth` (`LAB/lib.js:113`). Nothing in `master.html` reads either (grep).
- `totals.activeThisMonth` and `totals.sharedTimeline` (`review-fixture.ts:33-55`). Not drawn.
- The `pilot` standing (`model.ts:72`). No words in the design (`LAB/master.html:1415`).
- The `plan_resent` and `standing_changed` event kinds. The lab records a resend as `plan_sent`.
- The `billing.manage` action. No control is gated on it; "Ask about more plans" is gated on the owner role (`LAB/master.html:1419`).
- `sharedTimeline: boolean` on the plan view (`model.ts:191, 209`). The instruction for this build is that the field stays null. A boolean `false` reads as "not shared", which is a claim about the couple; null reads as "not known here". The type should change to `null`.

### 7.3 Where the lab fixture and the App review fixture disagree

Names:

| Thing | Lab | App |
|---|---|---|
| Plan fields | `email, made, sent, redeemed, withdrawn, by, withdrawnBy, failed, failure, batch` (`LAB/fixture.js`) | `recipientEmail, madeAt, sentAt, startedOn, withdrawnAt`, no actor, no failure (`model.ts:158-171`) |
| Shared timeline | an object `{ since }` | a boolean |
| Code | a field on the plan row | a separate handover read (`review-fixture.ts:176-187`) |
| Link | `app.signalstudio.ie/redeem/<code>`, no scheme (`LAB/lib.js:236`) | `https://app.signalstudio.ie/redeem/<code>` |
| Staff fields | `id, joined` | `memberRef, joinedOn` (`review-fixture.ts:28-30`) |
| Event kinds | `send_failed, staff_role, plans_batch` | `plan_send_failed, staff_role_changed`, and a batch is `plan_issued` with `batchSize` (`model.ts:267-300`) |
| Plan ids | p-01 to p-24; Emma and Oisín are p-24 | p-01 to p-11; the same couple is p-11 |
| Invented codes | for example `VENUE-CDMR7-FXTR3` | `VENUE-CLMR7-FXTR3` for the same couple |

States:

- The lab has sixteen states. The App has eight: resting, first-run, payment-due, cancelled, issuing-unavailable, email-unavailable, viewer, owner (`review-fixture.ts:138-140`). Missing from the App: give, given, plans, plan, started, insights, team, account, loading. The App's "owner" has no twin in the lab.
- The lab has 24 plans, 4 staff with two owners, and an allowance of 80. The App has 11 plans, 3 staff with one owner, and `allowance: null` (`review-fixture.ts:112`), and a test pins the null (`review-fixture.test.ts:69-73`).
- The lab's "started" record entry is a day. The App's is an instant, `2027-03-17T19:44:00+00:00` (`review-fixture.ts:106`), which shows the hour a couple started.

Arithmetic:

- Rates. The lab withholds when the denominator is under 5 or the numerator is under 3 (`LAB/lib.js:127-133`). The App withholds only on the denominator (`model.ts:259-263`). Probed: `venueRate(2, 10)` returns "2 of 10, 20 percent". Under the ADR's stricter reading (`STUDIO/docs/architecture/ADR-009-venue-console.md:108`) a numerator of 2 is a behavioural count under 3. No test covers this case (`model.test.ts:130-135`).
- Given. The lab counts plans made inside the allowance year and leaves out a plan withdrawn before it started (`LAB/lib.js:97-101`). The App's `usage.total` counts every plan (app script: total 11, with 1 withdrawn).
- This month. The lab leaves out withdrawn plans and cuts the month in Irish days. The App's test counts by the string prefix `2027-04` (`review-fixture.test.ts:37-46`).
- Started over given. The lab's "16 of 23 couples have started" puts an all-time count over an in-year count (`LAB/lib.js:93, 97-101`). It is right today only because the venue is in its first year. After the first renewal the two bases part.
- The lab shows the whole rate, "16 of 23", and the emailed rate, "14 of 19", and withholds the handed-over rate, "2 of 4". Subtraction gives it back: 16 minus 14 is 2, and 23 minus 19 is 4. A withheld figure that the page lets a reader work out is not withheld.
- The same holds for a viewer's shelf: if `started` is withheld and `given` and `waiting` are shown, `started` is their difference.

## 8. Proposed view-model types

All for one new pure file beside `model.ts`. No server imports. Each type has an allowlist, and a `to...View` function that copies only the listed keys, in the manner of `toVenuePlanView` (`model.ts:194-211`). Every key below was run through `VENUE_FORBIDDEN_KEY_PATTERN` with no hit.

```ts
import type { VenueEventKind, VenuePlanState, VenueRate, VenueRole, VenueStanding, VenueTotal } from "./model";

/** An Irish calendar day, "2027-04-14". */
export type VenueDay = string;
/** An ISO instant. */
export type VenueInstant = string;

export type VenuePlace = "home" | "plans" | "insights" | "team" | "account" | "totals";

// ── The frame ────────────────────────────────────────────────────────────

export const VENUE_ALLOWANCE_KEYS = ["limit", "given", "left", "yearStart", "renewsOn", "moreAsked"] as const;
export type VenueAllowanceView = Readonly<{
  limit: number;          // 80 today, from the venue's record
  given: number;          // counted by the policy module, not by the screen
  left: number;
  yearStart: VenueDay;
  renewsOn: VenueDay;
  moreAsked: boolean;
}>;

export const VENUE_SHELF_KEYS = ["made", "given", "started", "waiting", "ready", "sent", "notDelivered", "withdrawn"] as const;
export type VenueShelfView = Readonly<{
  made: number; given: number; started: number; waiting: number;
  ready: number; sent: number; notDelivered: number; withdrawn: number;
}>;

export const VENUE_FRAME_KEYS = [
  "now", "sample", "venue", "viewer", "places", "standing", "issuing", "email", "allowance", "shelf",
] as const;
export type VenueConsoleFrame = Readonly<{
  now: VenueInstant;
  sample: boolean;                                   // Review and Demo
  venue: Readonly<{ name: string; slug: string; since: VenueDay }>;
  viewer: Readonly<{ name: string; initials: string; role: VenueRole }>;
  places: readonly VenuePlace[];                     // decided on the server
  standing: VenueStanding;
  issuing: Readonly<{
    available: boolean;
    reason: null | "standing_closed" | "limit_reached" | "issuing_unavailable" | "switched_off";
  }>;
  email: Readonly<{ available: boolean }>;
  allowance: VenueAllowanceView | null;              // null: no number on the record, so none is shown
  shelf: VenueShelfView | null;                      // null for a viewer
}>;

// ── A plan line (the sheet) ──────────────────────────────────────────────

export const VENUE_PLAN_LINE_KEYS = [
  "id", "label", "weddingDate", "delivery", "state", "madeAt", "startedOn", "withdrawnAt",
  "resendAvailableAt", "runsUntilAtLeast", "next",
] as const;
export type VenuePlanLine = Readonly<{
  id: string;                          // the venue's own plan reference; never a licence code id
  label: string;                       // what the venue typed
  weddingDate: VenueDay | null;        // what the venue typed, never the couple's own date
  delivery: "email" | "code";
  state: VenuePlanState;
  madeAt: VenueInstant;
  startedOn: VenueDay | null;          // a day, never an hour
  withdrawnAt: VenueInstant | null;
  resendAvailableAt: VenueInstant | null;
  runsUntilAtLeast: VenueDay | null;   // startedOn plus 548 days; null until started
  next: "fix_address" | "copy_link" | "send_again" | "none";
}>;

// ── One plan (the panel) ─────────────────────────────────────────────────

export const VENUE_PLAN_DETAIL_KEYS = [
  ...VENUE_PLAN_LINE_KEYS,
  "recipientEmail", "sentAt", "failedAt", "failure", "madeBy", "withdrawnBy", "sharedTimeline",
  "canWithdraw", "canResend", "canEditDate", "canFixAddress", "canHandOver",
] as const;
export type VenuePlanDetail = VenuePlanLine & Readonly<{
  recipientEmail: string | null;       // the address the venue typed; null once removed
  sentAt: VenueInstant | null;         // accepted for sending, not delivered
  failedAt: VenueInstant | null;
  failure: null | "address_refused" | "not_sent";   // a fixed list, never the provider's words
  madeBy: string;                      // a display name, or "a former member"
  withdrawnBy: string | null;
  sharedTimeline: null;                // no consent model; stays null
  canWithdraw: boolean; canResend: boolean; canEditDate: boolean;
  canFixAddress: boolean; canHandOver: boolean;
}>;

/** The one response that carries a code. Never part of a list or of VenuePlanDetail.
 *  Its two keys are `link` and the couple's code; it is exempt from the key scan by name,
 *  in one place, with its own test. */

// ── Totals (all a viewer sees, and the top of Insights) ──────────────────

export type VenueDaysMeasure = Readonly<{ withheld: true } | { withheld: false; days: number }>;

export const VENUE_TOTALS_KEYS = [
  "completeThrough", "incomplete", "given", "started", "waiting", "rateStarted",
  "typicalDaysToStart", "emailed", "handedOver",
] as const;
export type VenueTotalsView = Readonly<{
  completeThrough: VenueDay;
  incomplete: boolean;
  given: number;                       // the venue's own act, so not suppressed
  started: VenueTotal;                 // behaviour: withheld under 3
  waiting: VenueTotal;                 // withheld whenever `started` is, or it gives `started` away
  rateStarted: VenueRate;
  typicalDaysToStart: VenueDaysMeasure;
  emailed: VenueRate;
  handedOver: VenueRate;               // both splits withheld when either is
}>;

// ── Insights ─────────────────────────────────────────────────────────────

export const VENUE_INSIGHTS_KEYS = ["totals", "use", "addedDate"] as const;
export type VenueUseView =
  | Readonly<{ available: false; reason: "not_measured" }>
  | Readonly<{
      available: true;
      dayThreshold: number;                                            // 3
      week: ReadonlyArray<Readonly<{ day: VenueDay; planning: boolean }>>;
      weeks: ReadonlyArray<Readonly<{ start: VenueDay; couples: VenueTotal; partial: boolean }>>;
    }>;
export type VenueInsightsView = Readonly<{
  totals: VenueTotalsView;
  use: VenueUseView;                   // `available: false` in this build
  addedDate: VenueTotal | null;        // null in this build: no venue-safe source
}>;

// ── Team ─────────────────────────────────────────────────────────────────

export const VENUE_STAFF_LINE_KEYS = [
  "memberRef", "name", "initials", "role", "email", "joinedOn", "isYou", "isLastOwner", "madeOwnerBy",
] as const;
export type VenueStaffLine = Readonly<{
  memberRef: string; name: string; initials: string; role: VenueRole; email: string;
  joinedOn: VenueDay; isYou: boolean; isLastOwner: boolean; madeOwnerBy: string | null;
}>;

export const VENUE_INVITATION_LINE_KEYS = ["invitationRef", "email", "role", "sentOn", "by", "expiresOn"] as const;
export type VenueInvitationLine = Readonly<{
  invitationRef: string; email: string; role: VenueRole; sentOn: VenueDay; by: string; expiresOn: VenueDay | null;
}>;

export const VENUE_TEAM_KEYS = ["staff", "invitations", "canManage", "record"] as const;
export type VenueTeamView = Readonly<{
  staff: readonly VenueStaffLine[];
  invitations: readonly VenueInvitationLine[];
  canManage: boolean;
  record: readonly VenueRecordEntry[] | null;        // owners only; null for everyone else
}>;

// ── Account ──────────────────────────────────────────────────────────────

export const VENUE_ACCOUNT_KEYS = ["standing", "since", "allowance", "owners", "moreAskedOn", "canAsk"] as const;
export type VenueAccountView = Readonly<{
  standing: VenueStanding;
  since: VenueDay;
  allowance: VenueAllowanceView | null;
  owners: ReadonlyArray<Readonly<{ name: string }>>;
  moreAskedOn: VenueDay | null;
  canAsk: boolean;
}>;

// ── The activity record ──────────────────────────────────────────────────

export const VENUE_RECORD_ENTRY_KEYS = ["at", "dayOnly", "actor", "kind", "text", "planRef"] as const;
export type VenueRecordEntry = Readonly<{
  at: VenueInstant | VenueDay;         // a day when `dayOnly` is true
  dayOnly: boolean;                    // true for a couple starting: a day, never an hour
  actor: string;                       // a staff name, "Signal Studio", the venue's own label for a couple, or "a former member"
  kind: VenueEventKind;
  text: string;                        // built on the server from fixed phrases
  planRef: string | null;              // the venue's own plan reference
}>;
```

How each stays inside the privacy boundary:

- A per-couple field appears only in `VenuePlanLine` and `VenuePlanDetail`, and only these: what the venue entered (label, date, the address it typed), the plan's state, and the day it started. That is the list in ADR-009 section 4 (`STUDIO/docs/architecture/ADR-009-venue-console.md:100-104`). `runsUntilAtLeast` is arithmetic on the start day and adds nothing.
- Nothing after the first day exists in any type. No last-active time, no per-couple use, no ranking, no redeeming account.
- The record's `actor` for a couple is the venue's own label, never an account name.
- A viewer receives the frame with `shelf: null` and `VenueTotalsView`. Nothing else is built for that role.
- The payload test should walk every view with `collectKeys` (`model.ts:222-231`) and fail on any key outside these allowlists, as well as on the forbidden pattern. An allowlist test is stronger than a deny pattern, and both are cheap.

## 9. Decisions made by delegation, and points that need a decision

Recorded as delegated decisions. None is a founder approval.

Already delegated, and used above (all belong in one pure policy module):

1. The allowance year starts on the day the venue joined and renews on the anniversary.
2. A plan withdrawn before the couple starts goes back into the allowance. A started plan always counts.
3. At the limit, giving is refused with `limit_reached` and a plain way to ask for more. Nothing already given changes. No checkout, no price.
4. Payment due does not pause giving. Cancelled does.
5. The address the venue typed can be stored, can be null and can be removed. Removal is a function with a test; no schedule is set.
6. The shared timeline is not wired. The field stays null.
7. Founder question 6 (withhold when the remainder is under three) is not built.

New points found in this study. Each needs to be recorded as a delegated decision before it is built, or raised:

1. Code on open. The design draws the link and code on the card when a plan panel or the given screen opens (`LAB/master.html:854, 870-875, 1182-1187`). The ADR says the code is read "only at the moment a coordinator asks to copy or print it" (`STUDIO/docs/architecture/ADR-009-venue-console.md:66`). Recommendation: treat opening one unstarted plan as that moment. The server reads one code, for one plan, for a role with `plans.handover`, and never for a list. If that reading is not acceptable, the card must show a place holder until the coordinator presses a control, which changes the locked design.
2. Rate numerator. Align `venueRate` with the lab and the ADR: withhold when the numerator is under 3. One line and one test.
3. Withdraw under cancelled. The lab switches it off; the delegated default pauses giving only. Recommendation: keep withdraw available under cancelled, since it only ever reduces what a closed venue has outstanding, and change the lab sentence. This is a design sentence change, so it should be named to the design owner.
4. Standing for non-owners. An owner sees the payment notice; a coordinator does not, but would see "A payment is due" on Account. Recommendation: send `active` in place of `payment_due` to anyone without `billing.manage`.
5. Withholding in pairs. Withhold both delivery splits when either is withheld, and withhold `waiting` for a viewer whenever `started` is withheld. This makes the existing rule effective. It is not founder question 6, which is about a remainder under three when the figure itself is large.
6. The base of the started rate. Use plans not withdrawn, all time, for both parts. Keep the allowance count in-year. Do not mix them.
7. The start day's calendar. Irish time, stored once as a day.
8. `pilot`. Either give it words or send it to the console as `active`.
9. New event kinds: `plan_handover_read`, `plan_address_corrected`, `plan_date_added`, `staff_invitation_cancelled`, `more_plans_asked`. None may carry an address or a code. The payload allowlist already makes that hard (`model.ts:287-319`).
10. `sharedTimeline` on the plan view changes from boolean to null.
11. States the design has not drawn, which the server will produce: an emailed plan whose send was refused at give time; the allowance reached (words exist, no lab state); no allowance on the record; use not measured; a viewer under cancelled; a viewer with no plans; an expired invitation; an invitation link shown when email is unavailable; a role-neutral loading screen.

## 10. Not verified

- I did not render `master.html` in a browser. Every claim about what a screen shows is read from its source.
- I did not run the App, a dev server, the whole test suite or any database command. Only the two test files and three read-only scripts named in section 2 ran.
- I did not find, and did not search every folder for, built venue console tables, pages or actions in APP. The claims "no plan email exists", "no staff invitation email exists" and "no venue-facing use aggregate exists" rest on the map files (`email.md`, `signed-services.md`, `redemption-entitlement.md`) and on the files cited, not on a full search of the repository.
- I did not read `comp-redemption.ts` beyond lines 55 to 80, or `settings.ts` beyond a grep. The statement that a couple's later date changes nothing is from the claim path in those lines and from the map; I did not look for a later recalculation job.
- The App's shell behaviour for loading states and the top bar is from `ui-shell.md`, not from a run.
- Whether Resend refuses a bad address at send time, and with what answer, is not verified. No network call was made.
- The Irish-day arithmetic for "runs until at least" (548 days added to a day) was checked only through the lab's own `addDays`, not against the App's millisecond arithmetic in `venue-access-term.ts:92-113`. The two can differ by a day at a clock change.
- `ui-shell.md` and `auth-server.md` were written by another agent in this run. I used them as a guide and cited code directly wherever a claim mattered.
