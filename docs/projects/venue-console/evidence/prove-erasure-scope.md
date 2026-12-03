# Venue console: what the five new tables must add to erasure, export and the tenant-scope gate

Key: erasure-scope
Checkout read: the App's `feat-venue-console` checkout (branch `feat/venue-console`, HEAD `86971d49`)
Date: 2 December 2026
Status: read-only research. Nothing in the checkout was edited. Every proposed edit below is a proposal, not applied code.

All paths below are relative to that checkout unless they name another checkout or the proof folder. (Proof-folder copy: only local absolute paths were rewritten.)

---

## 0. Short answer

1. Today nothing knows about the five tables. `src/server/account-erasure.ts` has no reference to any organisation table, the export has none, and the tenant-scope gate cannot see them (probe R1). Doing nothing passes every existing gate and leaves rows behind.
2. Account erasure needs three statements, added to the final atomic batch in `eraseAccountData` at `src/server/account-erasure.ts:1031-1076`, immediately before `database.delete(users)` at line 1075: set the event actor to null, set the invitation inviter to null, delete the member rows. One edit point covers all three callers (in-app delete, Clerk webhook, unified erasure).
3. No column in the five tables should declare a foreign key to `users(id)`. A bare key blocks erasure outright (probe P3). A cascading key hides missing erasure code (probes P1, P4). On a connection that does not enforce keys, any key to `users` turns a missed statement into a permanent failure of the database-wide `foreign-keys` proof that every later migration re-runs (probe P7).
4. A couple's erasure, or their project's deletion, must change nothing in the five tables and must write no event. The plan stays "redeemed". The label, the typed address and the started day stay as the venue's own entries. The address leaves only through the uniform retention function.
5. A sole owner's erasure must go through. The venue is left with no owner. Coordinators keep giving plans. HQ re-invites an owner through the venue-directory service. This is a reachable state by design and every screen must render it.
6. The tenant-scope gate needs two new strong tokens and a fourth surface. Without the tokens a correctly scoped read fails the gate (probe R2). With the existing weak tokens a read by plan id alone, with no organisation predicate, passes (probe R3), so the new surface should switch weak tokens off.
7. The existing erasure tests do not run with foreign keys off for long. The libSQL client replaces its connection after the first interactive transaction and enforcement comes back on (probe P0). A cascade can therefore hide a missing delete in those tests. The new cases need a guard trigger (probe P8) or no key at all.

---

## 1. Evidence I produced

Three probe files, all in `erasure-scope-probes/` beside this report (not committed to the proof folder: test files there would be picked up by the App's typecheck; see its README.md). They import the real modules from the checkout and build stand-in organisation tables only inside temporary databases. Last run at the final state of this work: all pass.

| Probe file | Command (from the checkout root) | Result |
|---|---|---|
| `rules-probe.test.mjs` | `node --test <file>` | 7 pass, 0 fail |
| `erasure-probe.test.ts` | `node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <file>` | 9 pass, 0 fail |
| `export-keys-probe.test.ts` | `node --import tsx --test <file>` | 3 pass, 0 fail |

What each probe observed:

| Id | Observation |
|---|---|
| P0 | On a fresh `freshFileDb()` fixture `PRAGMA foreign_keys` reads 0. After one `db.transaction(async () => {})` it reads 1. Cause: `node_modules/.pnpm/@libsql+client@0.17.3/node_modules/@libsql/client/lib-cjs/sqlite3.js:176-180` discards the connection in `transaction()` and a new one is created lazily. |
| P1 | Member key to `users` with `ON DELETE CASCADE`, actor column with no key: the real `eraseAccountData` removes the member row by cascade alone (no erasure code knows the table). The actor id survives. |
| P1b | Member column with no key: the member row is left behind and a residual query sees it. |
| P3 | Member key `REFERENCES users(id)` with no `ON DELETE` action: `eraseAccountData` rejects with "FOREIGN KEY constraint failed" and the `users` row remains. Erasure is blocked. |
| P4 | Actor key with `ON DELETE SET NULL`: the database nulls the actor, again with no erasure code. |
| P5 | Explicit `UPDATE organisation_events SET actor_user_id = NULL` and `DELETE FROM organisation_members` before the user delete leave zero residue and zero violations, with or without keys. The event row stays. The organisation survives with no owner. |
| P6 | Existing tables, after a couple's account erasure today: `{"foreign_keys_after":1,"workspace_sponsorships":0,"workspace_events_owned":1,"workspace_events_actor_elsewhere":1,"workspace_events_payload_user_id":1,"planning_periods":0,"ping_command_receipts":0,"foreign_key_check":[]}`. |
| P7 | On one connection that does not enforce keys, `DELETE FROM users` leaves the member row and the actor id, and `SELECT COUNT(*) AS value FROM pragma_foreign_key_check` returns 2 where the receipt proof expects 0. |
| P8 | A test-only trigger `BEFORE DELETE ON users` that raises when organisation rows still name the user makes today's erasure reject, and passes once the explicit statements run first. |
| R1 | No strong token matches `organi[sz]ation`. A read of `organisationPlans` is not a governed read today. |
| R2 | Registered with no new token, `.where(eq(organisationPlans.organisationId, organisationKey))` is reported unscoped. `.where(eq(organisationPlans.organisationId, venue.id))` passes, but only by accident on the weak `.id` token. |
| R3 | `.from(organisationPlans).where(eq(organisationPlans.id, planKey))` is reported scoped, evidence `.id (in .where)`. |
| R4 | `tokenHash` passes on `.token`, `email` on `.email`, `slug` on `.slug`. `sponsorId` and `userId` pass as strong tokens. `recipientEmail`, `licenceCodeId`, `actorUserId` and `requestKey` are reported unscoped. |
| R5 | With `organisationId` and `organisation_id` added and weak tokens off for the surface: a read by organisation is scoped. Reads by id only, by token hash only, and with the organisation predicate only inside a left join are unscoped. |
| R6 | A dedicated surface keyed on `organisation_id` catches a sixth ungoverned table. Five governed names missing from the surface's schema file give five problems. A `workspace_id` column on an organisation table trips the existing tasks drift guard. |
| R7 | `organisationId` and `organisation_id` satisfy the token honesty rules in `src/server/tenant-scope-rules.test.mjs:300-320`. |
| E1 | A candidate staff export section with keys `venueStaff, memberships, organisationId, organisationName, role, joinedAt, invitationsSent, sentAt, expiresAt, recordEntries, kind, at, detail` has no key the venue forbidden-key pattern rejects. |
| E2 | The pattern rejects `activity`, `userId`, `actorUserId`, `licenceCodeId`, `tokenHash`, `notes`, `invitedByUserId`. It does not reject `recipientEmail`, `label` or `planId`. Only an exact-key assertion keeps those out. |
| E3 | `safeVenueEventPayload("staff_joined", {role, name, email, userId, label})` returns `{"role":"viewer"}`. |

Baseline runs at HEAD, all green: `node --test src/server/tenant-scope.test.mjs src/server/tenant-scope-rules.test.mjs src/server/cross-tenant-isolation.test.mjs` (27 pass); `src/server/venue-never-a-collaborator.test.ts` (8 pass); `src/server/account-export.test.ts` (2 pass); `src/server/account-erasure.test.ts` (10 pass, `--test-concurrency=1`); `src/server/venue-issuance/erasure.test.ts` (10 pass).

Column names used below (`actor_user_id`, `invited_by_user_id`, `recipient_email`, `started_on`, `token_hash`) are my working names. The column-level shape of the five tables is not decided in anything I read. ADR-009 lists what each table holds (`docs/architecture/ADR-009-venue-console.md:58-64` in the Studio `docs-venue-console-records` checkout), not column names.

---

## 2. Item 1: a staff member's account is erased

### 2.1 What exists today

- `eraseAccountData(database, clerkId, options)` starts at `src/server/account-erasure.ts:164`. It has no reference to any organisation table.
- The file states its own rule at `src/server/account-erasure.ts:139-149`: erasure deletes child rows explicitly and treats a cascade as a safety net, because `PRAGMA foreign_keys = ON` "is NOT reliably in force per request".
- The final atomic batch is `database.batch([...])` at `src/server/account-erasure.ts:1031-1076`. It ends with the project membership delete at lines 1071-1073, the account fence delete at 1074 and `database.delete(users).where(eq(users.id, userId))` at 1075.
- All three ways an account is erased reach this one function: `deleteAccountForUser` at `src/server/account.ts:53`, called by `src/app/api/account/delete/route.ts:42` and `src/app/api/webhooks/clerk/route.ts:207`, through `deleteUnifiedAccountDataWith` at `src/server/account-unified-erasure.ts:107` (Tasks step at lines 161-176).
- No other table registry names recent new tables. A grep for `weddingHouseholds` and `projectDriveSubfolders` finds only `account-erasure.ts`, `account-export.ts`, `schema.ts`, `projects/project-deletion-rows.ts` and `tenant-scope-rules.mjs`. So nothing will remind the implementer.

### 2.2 The edit

File `src/server/account-erasure.ts`.

1. Schema import block, lines 5-37: add `organisationMembers`, `organisationEvents`, `organisationInvitations`.
2. Final batch, lines 1031-1076: add three statements before line 1075, beside the `workspaceMembers` delete at 1071-1073.

```ts
// venue staff footprint: explicit, never left to a cascade
database.update(organisationEvents).set({ actorUserId: null })
  .where(eq(organisationEvents.actorUserId, userId)),
database.update(organisationInvitations).set({ invitedByUserId: null })
  .where(eq(organisationInvitations.invitedByUserId, userId)),
database.delete(organisationMembers)
  .where(eq(organisationMembers.userId, userId)),
```

Why the final batch and not earlier in the function:

- Losing the venue role and losing the account then commit together. A failed erasure that is retried cannot leave a person with an account and no venue role.
- On a connection that does not enforce keys there is no moment at which `pragma_foreign_key_check` can see a row that names a deleted user.
- Only a delete and two null updates are added. None of them can fail on a constraint, so none of them can block the batch. This is why I recommend against inserting a "member left" event inside the batch: an insert can fail and the batch would roll back the account removal.

Rules for the edit:

- Do not gate these statements on `VENUE_CONSOLE_ENABLED`. Rows can exist while the switch is off.
- If a helper is wanted, put it in a new file under `src/server/venue-console/` and spread its statements into the batch. `account-erasure.ts` is not in the list that `src/lib/venue-console/flags.test.ts:47-66` scans, so the import is allowed there. The helper must not import `server-only` or the database singleton, because `src/server/venue-issuance/composition.test.cjs:7` loads `account-erasure.ts` through a `.cjs` require. Not verified: I did not load a new helper through that harness.
- Never put organisation code in `src/server/venue-issuance/*.ts`. Every non-test file there is scanned by `flags.test.ts:47-66` and fails on the string `/venue-console/` or `VENUE_CONSOLE_ENABLED`. `src/server/venue-issuance/erasure.ts` (47 lines, `eraseEntitlementsInTransaction` at line 14) stays untouched.
- The early return when there is no `users` row (`src/server/account-erasure.ts:174`) needs no change. No organisation row can name a user id that was never provisioned.
- The test fixtures I opened all replay `drizzle/NNNN_*.sql` from `0014_` onward (`src/server/db/memory-test-db.ts:27,75`; `src/server/connections/project-drive-core.test.helpers.ts:79-91`; `src/server/connections/project-drive-operation-orchestrator.test.ts:46-51`; `src/server/sponsored-use/fixture.cjs:15-16`). So once migration 0048 exists, every erasure test database has the tables and the new statements will not hit "no such table".

### 2.3 Row by row

| Rows | Action at erasure | Why |
|---|---|---|
| `organisation_members` where the user is the member | Delete | Same as `workspace_members` at `account-erasure.ts:1071-1073`. |
| `organisation_events` where the user is the actor | Keep the row, set the actor to null | ADR-009 line 68: "An erased staff member's entries stay and read \"a former member\"". Precedent for a tombstone: `src/server/conversations/account-lifecycle.ts:80` sets `authorId: null` and keeps the message row. |
| `organisation_events.payload` | Nothing to scrub, by construction | `safeVenueEventPayload` keeps only `role`, `from`, `to`, `delivery`, `batchSize` and only values matching `/^[a-z_]{1,24}$/` (`src/lib/venue-console/model.ts:287-319`; probe E3). The service must write every payload through that function. The test should still assert that no payload contains the erased user's id. |
| `organisation_invitations` sent by the user | Keep the invitation valid, set the inviter to null | Delegated decision. A sole owner who invites a successor and then erases their account should not strand the venue. This differs from the project precedent, which deletes invites the user sent (`account-erasure.ts:988-990`). The alternative that follows precedent is to delete them. |
| `organisation_invitations` addressed to the user | No action at erasure. No matching on address. | Erasure never matches `pending_invites.email` today: the only predicates are `invitedByUserId` and `acceptedByUserId` (`account-erasure.ts:988-993`). `users.email` is nullable (`src/server/db/schema.ts:230-246`), so a match would be unreliable. The address is the venue's entry and leaves by revoke, expiry or the retention function. |
| An accepted invitation | Should not exist as a row | Recommend that accepting an invitation deletes the invitation row in the same transaction that inserts the member row and the `staff_joined` event. Then there is no `accepted_by` column and nothing for erasure to find. ADR-009 line 62 lists no accepted state. Delegated decision. |
| `organisation_plans` | No action | A plan row should carry no user id. Who issued it is the actor of the `plan_issued` event. Do not add an "issued by" column to the plan row. |
| `organisations` | No action | The venue survives its staff. |

### 2.4 What the events table needs so the record still reads correctly

- An actor column that is nullable and has no foreign key.
- An actor-kind column (for example `member`, `hq`, `system`, `couple`), not null. The fixture already shows four kinds of actor: a member (lines 99-101), "Signal Studio" (102), "Signal Studio support" (103) and, on `plan_redeemed`, the couple shown by the plan's label (106) (`src/lib/venue-console/review-fixture.ts:98-108`). Without the kind, a nulled member actor cannot be told from a system entry.
- The `plan_redeemed` entry must never store the couple's user id as its actor. Its actor column is null, its kind says "couple", and the name shown is the plan's label read from the plan row. Then a couple's erasure has nothing to find in the events table (section 3).
- The read model: kind `member` with a null actor, or with an actor id that no longer resolves to a `users` row, reads "a former member". Resolve names at read time with a left join. Never store a name in an event.
- The rule "the event record is never updated" (ADR-009 line 68) has exactly one sanctioned exception: this null update. That is one more reason the rule lives in the service and not in a trigger. An update-blocking trigger would block erasure.

### 2.5 The sole-owner case

Erasure must go through. `src/lib/venue-console/model.ts:54-59` says the last-owner check "runs in the member service, inside the write's transaction, and deliberately not as a database trigger: erasing a person's account must never be blocked by a role they hold". Probe P3 shows what the wrong database-level guard does.

State the venue is left in:

- The `organisations` row is unchanged: standing, allowance and window all stay.
- There is no owner. There may be no member at all.
- Issued plans are unaffected. Redemption does not read organisation tables, so couples can still start.
- Coordinators can still give, resend and withdraw (`CAPABILITIES` at `src/lib/venue-console/model.ts:42-48`). Viewers still see totals.
- Nobody can manage staff, manage billing or read the record, because only the owner role has `staff.manage`, `billing.manage` and `record.view` (same lines).
- `wouldLeaveNoOwner` returns false for every change when there are zero owners (`model.ts:60-68`, `owners.length === 1` is false), so it blocks nothing in that state. Nobody holds `staff.manage` anyway.
- Pending invitations stay valid under the recommendation in 2.3, so an invited successor can still join.

How HQ recovers (requirements on the venue-directory service, which does not exist yet):

- "Provision" must be safe to repeat for the same HQ sponsor id, and when the organisation has no owner it must create an owner invitation. ADR-009 line 91 already gives the service "provision an organisation from an HQ sponsor and invite its first owner".
- The directory read should expose an owner count as a number, not identities, so HQ can see an ownerless venue.
- No automatic promotion of a coordinator. Delegated decision. Who owns a venue is a commercial fact that belongs to HQ.

Two more points:

- Zero owners is also reachable by a race: one owner demotes themselves while the other is being erased. The answer is the same state and the same recovery. Do not try to close the race with a trigger.
- The design brief says "A venue always keeps one owner" (`docs/design/labs/venue-console-2026-12/brief.md:102` in the App's `design-venue-console-directions` checkout), and so does the comment at `model.ts:55`. As a statement about the database that is not true. It is a rule about what the member service will accept. See section 10.

### 2.6 A structural guard so this cannot rot

Add a column-inventory test: on a freshly migrated database, read `pragma_table_info` for every table named `organisation%`, collect columns that reference a user (name ends in `user_id`), and assert the set equals the list erasure handles. Also assert that `pragma_foreign_key_list` for those tables has no row whose target table is `users`. A sixth table or a new "created by" column then fails a test until erasure is updated.

Keep the number of user references small. Recommended: three at most (`organisation_members.user_id`, `organisation_events.actor_user_id`, and optionally `organisation_invitations.invited_by_user_id`).

---

## 3. Item 2: a couple's account or project is erased

### 3.1 What links a plan to a couple

Nothing in the five tables, by design. ADR-009 line 63 says the plan row never holds "the code, its fingerprint, the redeeming user, the project, anything inside a plan".

The only path from a couple to a plan row runs through the entitlement binding: `eraseEntitlementsInTransaction` reads `binding.issuanceId` and `binding.licenseCodeId` at `src/server/venue-issuance/erasure.ts:23-28`, writes the erased-consumption receipt at lines 41-44 and deletes the entitlement at line 46. That function is called at account erasure (`account-erasure.ts:937` and `:987`) and at project deletion (`src/server/projects/project-deletion-rows.ts:112`).

### 3.2 What remains after the couple is gone

| Where | What remains |
|---|---|
| `organisation_plans` | Label, optional wedding date, the address the venue typed, delivery, send state and times, the started day if it was captured, issuance id, licence code id, request key |
| `organisation_events` | The plan's entries (`plan_issued`, `plan_sent`, `plan_redeemed` and so on). The `plan_redeemed` entry shows the plan's label as its actor (`src/lib/venue-console/review-fixture.ts:106`), so it must hold no user id (section 2.4). |
| `meta` | The issuance manifest, and the erased-consumption receipt, which holds `{ version, manifestHash, codeFingerprint, reason: "grant_erasure" }` and no date and no recipient (`src/server/venue-issuance/canonical.ts:17`) |
| `comp_codes` | The code row, still counted as used |
| Canonical readback | Still `claimed`. `canonical.ts:78-80` counts "a subsequently erased claim" as claimed. `src/server/venue-issuance/erasure.test.ts:80` asserts states stay `["claimed", "available"]` after erasure. |

### 3.3 The safe default (delegated decision)

At a couple's account erasure and at their project's deletion:

- change nothing in any organisation table;
- write no organisation event;
- never match the typed address or the label to an account.

Edit points: none in `account-erasure.ts`, none in `src/server/projects/project-deletion-rows.ts` (`deleteProjectRowsInTransaction` at line 49), none in `src/server/venue-issuance/erasure.ts`.

Why this is the safe choice:

- Any change to the plan row at that moment tells the venue that a named couple deleted their account. The venue view already forbids "when anyone was last active" (`model.ts:155-157`). An address that vanishes on the day of erasure is the same kind of signal.
- Acting on the plan row would mean using the binding as a join from a couple to a venue row. That is the link the design forbids.
- The typed address is "never the address of the account that started the plan" (`model.ts:181`). Matching it to an account is wrong in principle.
- The plan stays "redeemed", so the venue's count and HQ's reconciliation do not move. Capacity cannot be won back by deleting an account.

Consequences the implementation must handle:

- The started day must be stored on the plan row when it is first observed. Its only source is the entitlement, which erasure deletes, and the receipt carries no date. A plan can therefore be "redeemed" with a null started day when the couple erased before the console ever read the start. `VenuePlanView.startedOn` is already `string | null` (`model.ts:187`). Screens and totals must render that case, and a test must pin it.
- The typed address leaves only through the uniform retention function. Design the function and its test. The period is founder question 5 and is not decided (ADR-009 line 151). Do not schedule it.
- The label is the venue's own words for the couple (`model.ts:176`) and has no retention rule in any document I read. No founder question covers it. I am flagging that as an open founder item, not proposing a rule.

### 3.4 Found on the way, outside the five tables

Probe P6: after an account erasure today, `workspace_events` rows survive. One row for the erased owner's deleted workspace, one row in another workspace with the erased user in `user_id`, and one row whose payload contains the user id. `eraseAccountData` has no `workspaceEvents` delete, while project deletion does (`src/server/projects/project-deletion-rows.ts:116-118`). `workspace_sponsorships`, `planning_periods` and `ping_command_receipts` reach zero in the same run, but `account-erasure.ts` has no statement for them, so they go only by cascade once enforcement has come back on (P0). This is pre-existing and is not caused by the console. It matters here as a precedent not to copy: the organisation events payload rule (section 2.3) is what stops the same leak in the new table.

---

## 4. Item 3: which new columns may declare a foreign key

### 4.1 The constraint

- `scripts/db/migrate.mjs:161-174` (`verifyAppliedEntryProofs`) re-runs the proofs of every applied entry on each later run, unless `continuousProofIds` narrows them.
- Receipts end with `integrity` and `foreign-keys`; the latter is `SELECT COUNT(*) AS value FROM pragma_foreign_key_check`, expected 0 (`drizzle/receipts/wedding-guests-2026-10-12.json`). The `continuousProofIds` arrays in `drizzle/migration-ledger.json` keep both.
- That check is database-wide. One orphan row in any table fails every later migration run.
- Production enforcement is described as unreliable in a code comment only (`account-erasure.ts:139-149`). Not verified against a live database, and it must not be.

So a declared key is safe only where the parent row is never deleted, or where every delete of the parent is guaranteed to remove or null the child first.

### 4.2 Column by column

| Column | Key allowed | Recommended declaration | Reason |
|---|---|---|---|
| `organisation_members.organisation_id` | Yes | `REFERENCES organisations(id)`, no cascade | No code path in scope deletes an organisation. |
| `organisation_invitations.organisation_id` | Yes | Same | Same. |
| `organisation_plans.organisation_id` | Yes | Same | Same. |
| `organisation_events.organisation_id` | Yes | Same | Same. No cascade matters most here: a cascade would let one delete silently wipe the append-only record. |
| `organisation_events.plan_id` | Yes | `REFERENCES organisation_plans(id)`, nullable, no cascade | A plan is never deleted. Withdrawn is a state. |
| `organisation_members.user_id` | No | Plain text, no key | Users are deleted. See 4.3. |
| `organisation_events.actor_user_id` | No | Plain nullable text, no key | Same. Matches `workspace_events.user_id`, which has no key (`src/server/db/schema.ts:1889-1905`). |
| `organisation_invitations.invited_by_user_id` | No | Plain nullable text, no key | Same. Matches `pending_invites.invited_by_user_id`, which has no key (`schema.ts:1852-1878`). |
| `organisation_plans.issuance_id` | Not possible | Plain text | The manifest is a `meta` row (`canonical.ts:22,67`). There is no table to point at. |
| `organisation_plans.licence_code_id` | Not possible | Plain text | The licence code id lives only inside the manifest (`src/lib/venue-issuance/protocol.ts:20`). The primary key of `comp_codes` is the code itself (`schema.ts:951`), which the plan row must never hold. |
| `organisations.sponsor_id` | Not possible | Plain text, unique | The sponsor lives in HQ, not in this database. |

No-cascade on the `organisation_id` keys is a delegated choice. It means a future "delete a venue" feature must delete children deliberately and in order, and if it forgets, the continuous proof fails loudly instead of the record vanishing quietly.

### 4.3 Why no key to `users`

| Declaration | With enforcement on | With enforcement off | Verdict |
|---|---|---|---|
| Bare `REFERENCES users(id)` or `RESTRICT` | Erasure is blocked (P3) | Orphan row, proof fails (P7) | Never |
| `ON DELETE CASCADE` or `SET NULL` | Works, and hides missing erasure code (P1, P4) | Orphan row, proof fails (P7) | Only with explicit statements and the guard-trigger test (P8) |
| No key | Missing code is visible to a residual query (P1b) | Same, and the proof cannot fail on these columns | Recommended |

With no key, the explicit statements in section 2.2 are the only mechanism, a residual test always sees a miss, erasure cannot be blocked, and the continuous proof cannot be broken by these columns.

If someone declares a key to `users` anyway: it must be `ON DELETE CASCADE` for the member column and `ON DELETE SET NULL` for the actor and inviter columns, the explicit statements are still required, and the test must use the guard trigger from P8.

Alternative considered and not recommended for now: a `BEFORE DELETE ON users` trigger that does the clean-up, as `drizzle/0031_event_purchase_designations.sql:52-60` does for purchaser ids. Triggers fire whatever the key setting is. But it hides missing explicit code in the same way a cascade does, and a trigger that breaks after a later schema change would block every account deletion.

### 4.4 Receipt proofs to add for 0048

- For each of the five tables, zero rows in `pragma_foreign_key_list` whose target is `users`.
- The usual `integrity` and `foreign-keys` proofs last.

Not verified: that the receipt runner accepts a table-valued pragma with an argument. It accepts `pragma_foreign_key_check` with none.

Migration 0048 is the next free number (`drizzle/` ends at `0047_conversation_chat_attachments.sql`). The five tables must also be declared in `src/server/db/schema.ts` (see section 6). I did not run `pnpm db:contract` or the receipt runner.

---

## 5. Item 4: account export

### 5.1 Does a staff member's export need venue membership and events

Yes, as a subject-only section. The export already works this way: "Conversation portability is subject-only and requires current Project membership. Ownership does not confer another person's private state" (`src/server/account-export.ts:232-233`), and it already carries the person's own project memberships at line 473.

Edit point: `exportAccountData(database, clerkId)` at `src/server/account-export.ts:211`.

- Add three queries to the large `Promise.all` at lines 337-425.
- Add one key to `footprintElsewhere` in the return object at lines 471-488.
- `src/server/account-unified-export.ts` (79 lines) wraps this output and needs no change.
- Do not gate the section on the console switch.

Proposed shape, always present, empty arrays for a person who is not venue staff:

```ts
venueStaff: {
  memberships:     [{ organisationId, organisationName, role, joinedAt }],
  invitationsSent: [{ organisationId, role, sentAt, expiresAt }],
  recordEntries:   [{ organisationId, kind, at, detail }],
}
```

Rules:

- Every query uses an explicit column projection, never `select()` with no arguments. Precedent: `eventPurchaseMeta` at `account-export.ts:44-55`, with the comment "Never join project content or names into this record" at line 43.
- No join to `organisation_plans`.
- `detail` is `safeVenueEventPayload(kind, payload)` applied again on the way out.
- Never included: other members, the invitee's address, the token hash, a plan id, a couple's label, a typed address, an issuance id, a licence code id, a code, a fingerprint.
- A couple's export reads no organisation table and gains nothing, because nothing links them.

### 5.2 Does the payload allowlist apply

- To the whole account export: no. The export legitimately carries keys such as `workspaceId` and `userId` (`account-export.ts:46`, `:108`). Running `VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`) over the whole export would fail on existing content.
- To the new section: yes, and it can. Probe E1 shows the proposed keys pass `collectKeys` against the pattern. Avoid a key named `activity`, which the pattern rejects (E2).
- The pattern alone is not enough. It does not reject `recipientEmail`, `label` or `planId` (E2). The test needs an exact-key assertion (idiom: `purchaseKeys` and `effectKeys` at `src/server/account-event-export.test.ts:8-9`) plus sentinel values (idiom: `src/server/account-export.test.ts:217-256`).
- If the console later gets its own venue export (a list of plans for the venue), the allowlist applies to that in full: `VENUE_PLAN_VIEW_KEYS` at `model.ts:158-171` plus the forbidden-key pattern. That is a different export from the account export.

### 5.3 Gate interaction

The export queries will be scanned by the tenant-scope gate once the tables are governed. The member read passes on the strong token `userId`. The events read by actor passes only because the local variable is named `userId` (`account-export.ts:222`); the column name `actorUserId` does not match the token (R4). With weak tokens off, keep that variable name or add an `isolation-ok:` note that says the read is subject-only.

---

## 6. Item 5: the static tenant-scope gate

### 6.1 What the gate does today

- `STRONG_SCOPE_TOKENS` at `src/server/tenant-scope-rules.mjs:89-120` has `userId`, `sponsorId` and nothing for organisations. `WEAK_SCOPE_TOKENS` at line 126 is `[".id", ".token", ".slug", ".code", ".email"]`. The waiver marker is `isolation-ok` (line 129).
- `TENANT_SURFACES` at lines 143-256 has three surfaces: `tasks` (schema `src/server/db/schema.ts`, `tenantColumns: ["workspace_id"]`, line 152), `notes` (its own schema file, `["user_id"]`) and `timeline` (its own schema file, `["workspace_slug"]`).
- `classifyRead(stmt, surface)` at lines 318-368 looks only at `.select(` reads of governed tables. Strong tokens count anywhere after `.from(` except inside `.leftJoin(`. Weak tokens count only inside `.where(` (lines 353-360).
- `collectSourceFiles` at lines 370-388 skips test files.
- `driftProblems(surface, parsed)` at lines 416-448: any table in the surface's schema file with a tenant column must be governed or listed in `globalTables` (421-434), and every governed name must exist in that file (436-445).
- `src/server/tenant-scope.test.mjs`: Invariant 1 (lines 102-137) loops over every surface with a total floor of `MIN_EXPECTED_READS = 200` (line 94); there is no floor per surface. Invariant 2 (141-161) runs the drift check per surface. Invariant 3 (175-220) pins the sponsor axis.

So today the organisation tables are invisible (R1) and a console with no tenant predicate at all would pass.

### 6.2 What the rules file needs

File `src/server/tenant-scope-rules.mjs`, in the same commit as the first read of an organisation table.

1. `STRONG_SCOPE_TOKENS` (lines 89-120): add `"organisationId"` and `"organisation_id"`. Without them a correct read fails (R2). They satisfy the honesty rules (R7).
2. `TENANT_SURFACES` (after the timeline entry, before the closing bracket at line 256): add a fourth surface.

```js
{
  id: "organisations",
  schema: "src/server/db/schema.ts",
  roots: ["src/server", "src/app"],
  tenantColumns: ["organisation_id"],
  tables: [
    "organisations",
    "organisationMembers",
    "organisationInvitations",
    "organisationPlans",
    "organisationEvents",
  ],
  globalTables: {},
  weakTokens: [],
},
```

3. `classifyRead` (line 354): honour the per-surface option.

```js
for (const token of surface.weakTokens ?? WEAK_SCOPE_TOKENS) {
```

Why a new surface and not five more names on the `tasks` surface: the tasks surface is keyed on `workspace_id`, so its drift guard would never demand a sixth organisation table. A surface keyed on `organisation_id` does (R6).

Why switch weak tokens off: with them on, a read by plan id alone passes (R3), and so do reads by token hash, email or slug alone (R4). With them off, every organisation read must name the organisation, the user or the sponsor, or carry a written waiver (R5). The expected waivers are few. One example: the invitation lookup by token hash at redeem time, which has no organisation yet by nature.

Hard requirements that follow:

- The five tables must be declared in `src/server/db/schema.ts`. A feature-local schema file makes the ghost check fail with five problems (R6).
- No organisation table may have a `workspace_id` column. It would trip the existing tasks drift guard (R6), and it would be the link the design forbids.
- Table constant names in `tables` must match the exported names in `schema.ts` exactly.

### 6.3 What the drift test then checks

For the new surface, `driftProblems` checks two things and nothing else:

- every table in `schema.ts` whose body contains the quoted column name `"organisation_id"` is in the governed list;
- every governed name is declared in `schema.ts`.

`organisations` itself has no `organisation_id` column, so the forward check does not demand it. It is governed because it is listed.

### 6.4 Limits to state plainly

- The gate is lexical. A strong token matches a variable name as well as a column name. `eq(organisationPlans.id, organisationId)` would pass. It is a tripwire for forgotten predicates, not proof of isolation.
- Only `.select(` reads are scanned. The erasure updates and deletes are not, and writes in the console are not.
- The tokens are global. After the change a read of any governed table that mentions `organisationId` counts as scoped. The file accepted the same trade for `sponsorId` and wrote down why (lines 112-117). Invariant 3 guards that axis. The organisation axis needs its own guard, which belongs in the collaborator test (section 7.3).
- The real control is the behavioural test the binding constraints already require: another venue's ids return not found.
- `src/server/cross-tenant-isolation.test.mjs:84-135` scans only `src/server/actions/` and its `OWNER_TABLES` (lines 88-98) has no organisation table. Its accepted evidence is `getActiveWorkspace`, `getCurrentUser` or `isolation-ok`. Adding organisation tables there would accept `getCurrentUser` alone as proof, which is weak. I recommend leaving it and relying on the behavioural test.

---

## 7. Item 6: the collaborator test

File `src/server/venue-never-a-collaborator.test.ts` (291 lines, 8 tests, all green at HEAD). It reads six source files as text: `src/server/actions/settings.ts`, `src/server/db/schema.ts`, `src/server/planning/queries.ts`, `src/lib/planning/sponsorship.ts`, `src/server/db/membership.ts` and `src/app/invite/[token]/page.tsx`.

### 7.1 Literals a console implementation must not disturb

| Test lines | File | Rule |
|---|---|---|
| 194-223 | `src/server/db/schema.ts` | Must keep the exact text `role: text("role").$type<"member" \| "owner">()` and `role: text("role").$type<"owner" \| "member">()`. Do not widen or reformat those two project role lines. The organisation role column is a new column on a new table. |
| 216-222 | `src/server/actions/settings.ts` | Must not contain `role = "venue"`, `"sponsor"`, `"coordinator"` or `"supplier"`, nor the `role: ...` forms of the same. `coordinator` is a venue role (`model.ts:17`), so no venue staff code may live in or be pasted into this file. |
| 225-247 | `src/server/planning/queries.ts` | The 1400 characters after `export async function listSponsorActivationDTOs` must not contain `workspaceMembers`, `workspace_members`, `pendingInvites`, `pending_invites`, `tasks`, `notes`, `comments`, `attachments` or `shareLinks`. The function is at lines 225-245 and is shorter than the window, so nothing mentioning those words may be added directly after it either. |
| 225-247 | `src/lib/planning/sponsorship.ts` | Must not contain `workspaceMembers` or the substring `role`. Venue roles do not go here. |
| 264-291 | `src/app/invite/[token]/page.tsx` | Must not contain `editing guests`, `on Free`, `on Team`, `seats`, `seat`, `pricing`, `Upgrade`, the euro sign, `No card` or `trial`. Do not reuse this page for venue staff invitations. Build a separate route. |

`src/server/tenant-scope.test.mjs:175-220` adds two more: the `SponsorActivationDTO` in `src/lib/planning/sponsorship.ts` must not gain `workspaceId`, `workspaceSlug`, `title`, `content`, `body`, `taskId`, `noteId` or `email`, and `listSponsorActivationDTOs` must not select `workspaceSponsorships.workspaceId`.

### 7.2 Tables console code must stay away from

- Never write `workspace_members`, `pending_invites`, `workspaces` or `workspace_sponsorships` from console code. The behavioural tests at lines 106-190 use the first three to prove a sponsorship grants no membership and a venue-shaped role on a project invite is clamped to member.
- Never read `tasks`, `notes`, `comments`, `attachments`, `shareLinks` or any other table inside a project from console code.
- Do not move or change the rules in `src/server/db/membership.ts`.
- Do not use `readCanonicalVenueClaim` (`src/server/venue-issuance/canonical.ts:93-131`) in a console read. It returns a user id and a workspace id. The console uses the state readback only.
- Venue staff invitations are rows in `organisation_invitations` with a hashed token. They never become `pending_invites` rows, which hold a plaintext token as primary key (`schema.ts:1852-1878`).

### 7.3 Cases this test should gain

See section 8, row 7.

---

## 8. Every test that must gain a case

Existing files.

| # | File (and where it is registered) | Case to add |
|---|---|---|
| 1 | `src/server/account-erasure.test.ts` (`test:project-drive`, `package.json:59`) | In `seed` (lines 62-248): two invented venues, the target as sole owner of one and coordinator of the other, a bystander member in each, one invitation the target sent, events with the target as actor and one with the bystander as actor, one plan row with a label and a typed address. In the residual list (299-329): `organisation_members` by user, `organisation_events` by actor, `organisation_invitations` by inviter, and `organisation_events` whose payload contains the user id. In the survivors list (341-371): both organisations, the full event count, the plan row, the bystander's member rows, the invitation with a null inviter. |
| 2 | Same file, new test | Sole owner erased: erasure resolves, the venue has zero owners, plans and events are intact, `PRAGMA foreign_key_check` is empty. Follow the explicit `PRAGMA foreign_keys = ON` style at lines 446-449 and 512. |
| 3 | Same file, new test | Guard trigger from probe P8, installed in the test database only, proving the explicit statements run before the user delete. Needed because enforcement returns after the first transaction (P0), so the file's "foreign keys OFF" claim at lines 16-18 does not hold through the run. |
| 4 | `src/server/account-unified-erasure.test.ts` (`test:project-drive`) | In `seedTwo` (67-93) and the test at line 110: organisation rows for the erased user are gone through the unified path and the bystander's are intact. |
| 5 | `src/server/account-export.test.ts` (`scripts/app-test-stages.json:216`) | In the test at line 19: the `venueStaff` section with exact keys; sentinel values for an invitee address, a couple label, a typed address, a licence code id, a token hash and another member's name are absent from the JSON; `collectKeys` of the section has no forbidden key. A couple's export has the section with empty arrays. |
| 6 | `src/server/account-unified-export.test.ts` (`scripts/app-test-stages.json:217`) | The same sentinels through the wrapper, beside the shape test at line 121 and the stored-path idiom at line 164. I read only this file's test names. |
| 7 | `src/server/venue-never-a-collaborator.test.ts` (`scripts/app-test-stages.json:150`) | Behavioural: an `organisation_members` row creates no `workspace_members` row and grants no project access; an organisation invitation's token opens nothing on the project invite route. Static: no non-test file under `src/server/venue-console/` or the console routes mentions `workspaceMembers`, `pendingInvites`, `workspaces`, `tasks`, `notes`, `comments`, `attachments` or `shareLinks`. This is the organisation-axis twin of Invariant 3. |
| 8 | `src/server/venue-issuance/erasure.test.ts` (`test:venue-issuance`, `package.json:79`) | In the S2-01 test at line 63 and the project deletion test at line 98: with a plan row present for the issuance, after the couple's erasure the plan row is identical column for column, no organisation event was written, and the readback is still claimed. |
| 9 | `src/server/tenant-scope-rules.test.mjs` (`scripts/app-test-stages.json:74`) | Sensitivity cases for the new surface: a read by `organisationId` is scoped; a read by id only, by token hash only and with the predicate only in a left join is unscoped when weak tokens are off; a surface with no `weakTokens` key behaves as today; drift catches an ungoverned table with `organisation_id` and a governed name missing from the schema. Probes R2 to R6 are the templates. |
| 10 | `src/server/tenant-scope.test.mjs` (`scripts/app-test-stages.json:113`) | No new test body is required. Invariants 1 and 2 loop over `TENANT_SURFACES`, so the new surface is picked up. `MIN_EXPECTED_READS` stays at 200. It must stay green. |
| 11 | `src/lib/venue-console/model.test.ts` (`test:venue-console`, `package.json:80`) | If actor kind and the "a former member" wording become pure functions in `model.ts`: a null member actor reads "a former member"; an HQ or system actor does not. A redeemed plan with a null started day renders. |
| 12 | `src/lib/venue-console/flags.test.ts` (`test:venue-console`) | No new case. It must keep passing untouched, which means nothing in its scanned list (lines 47-66) may import the erasure helper or mention `/venue-console/`. |
| 13 | `src/server/cross-tenant-isolation.test.mjs` (`scripts/app-test-stages.json:112`) | Optional and not recommended (section 6.4). |

New files. They never run unless they are added to `test:venue-console` at `package.json:80` (which is listed at `scripts/app-test-stages.json:340-343`) or to a sibling script that is listed there. Database-backed files on this machine should run with `--test-concurrency=1`, as `test:venue-issuance` does at `package.json:79`; the current `test:venue-console` script does not pass that flag.

| # | New file (suggested) | Case |
|---|---|---|
| 14 | `src/server/venue-console/erasure.test.ts` | The column-inventory guard from section 2.6: user-reference columns in `organisation%` tables equal the handled list, and no key targets `users`. |
| 15 | `src/server/venue-console/retention.test.ts` | The address removal function: sets the typed address to null for plans past a cut-off passed in as an argument, touches nothing else, is safe to repeat, and writes no event that names an address. No schedule and no fixed period. |
| 16 | `src/server/venue-console/tenant-isolation.test.ts` | Another venue's ids return not found, for every read and write. Required by the binding constraints. Listed here because it is the control the static gate cannot give. |
| 17 | Migration 0048 receipt | Proofs from section 4.4. |

---

## 9. Delegated decisions in this report

These are agent choices under the approved delegation. None is a founder approval.

1. No column in the five tables declares a foreign key to `users`.
2. `organisation_id` keys and the event-to-plan key are declared with no cascade.
3. Staff erasure deletes member rows, nulls the event actor and nulls the invitation inviter, in the final atomic batch.
4. An invitation sent by an erased member stays valid. The precedent-following alternative is to delete it.
5. Erasure never matches an invitation address or a plan's typed address to an account.
6. Accepting an invitation deletes the invitation row. There is no accepted-by column.
7. A sole owner's erasure leaves the venue with no owner. No automatic promotion. HQ re-invites through venue-directory.
8. No event is inserted inside the erasure batch.
9. A couple's erasure or project deletion changes nothing in the five tables and writes no event.
10. The staff export section is subject-only with a fixed key list.
11. The organisation surface has two new strong tokens and no weak tokens.
12. The plan row carries no user id. Events carry no subject user column in the first version. A `plan_redeemed` entry carries no user id and shows the plan's label.

Not decided, and not to be built or promised: the address retention period (founder question 5, ADR-009 line 151); ADR-009 section 5; founder questions 2 to 9. New open item for the founder, covered by no existing question: whether the label a venue typed needs a retention rule.

---

## 10. Where code and documents disagree

In each case the code wins.

1. **"The erasure test runs with foreign keys off."** Said by `src/server/account-erasure.test.ts:16-18` and by `src/server/account-erasure.ts:147-149`. Observed: off only until the first interactive transaction, then on (P0, `sqlite3.js:176-180`). `eraseAccountData` opens such a transaction early (`account-erasure.ts:332-467`). A cascade can hide a missing delete in that test (P1, P4), and P6 shows three existing tables reaching zero with no erasure statement.
2. **"A venue always keeps one owner."** Said by the design brief (`docs/design/labs/venue-console-2026-12/brief.md:102` in the App's `design-venue-console-directions` checkout) and the comment at `src/lib/venue-console/model.ts:55`. ADR-009 line 68 and `model.ts:56-58` also say erasure must never be blocked. Both cannot hold in the database. Zero owners is reachable. The sentence is a rule about what the member service accepts.
3. **Event text that names a person.** `src/lib/venue-console/review-fixture.ts:107` shows "added Pauline Hayes as a viewer". The payload rule allows only `role` for `staff_joined` (`model.ts:295`), and ADR-009 line 64 gives events no subject column. A stored event cannot name who was added. Either the wording drops the name or a subject column is added, in which case it is a fourth user reference that erasure must null.
4. **Who sent an invitation.** `review-fixture.ts:53` shows a `by` field on invitations. ADR-009 line 62 lists "organisation, address, role, hashed token, expiry" and no inviter. Either add a nullable inviter column with no key (handled in section 2.2) or drop `by` from the screen.
5. **Spelling.** The code says `licenseCodeId` (`src/lib/venue-issuance/protocol.ts:20`). The ADR says "licence code id". Naming only.

The two maps I read in full (`schema-migrations.md`, `audit-tests.md` under `venue-map/`) did not contradict the code on any point this report relies on.

---

## 11. Not verified

- Whether the production database enforces foreign keys per request. The only source is the comment at `src/server/account-erasure.ts:139-149`. No production system was touched.
- The default `foreign_keys` state on a remote libSQL server. The probes used local file databases only.
- The column-level shape of the five tables. My column names are assumptions.
- None of the proposed edits was applied. The probes used stand-in tables in temporary databases, not migration 0048.
- `pnpm db:contract`, the receipt runner and the whole `pnpm test` were not run.
- That the receipt runner accepts `pragma_foreign_key_list('<table>')` as a proof query.
- That a new helper under `src/server/venue-console/` loads through the `.cjs` harness used by `src/server/venue-issuance/composition.test.cjs`.
- `src/server/account-native-upload-erasure.test.ts`, `src/server/account-unified-export.test.ts` and `src/server/cross-tenant-negative.test.ts`: test names only.
- `src/server/db/event-designation-test-fixture.ts` and `src/server/db/entitlements-test-db.ts`: I confirmed they build on `freshFileDb` or `entitlementFixture`, not their full content.
- Six of the eight maps in `venue-map/` were not read (auth-server, email, redemption-entitlement, signed-services, ui-shell, venue-issuance).
- The decision record `venue-console-2026-12-02.md` was not read. The lab `lock.md`, `brief.md`, `fixture.js` and `lib.js` (under `docs/design/labs/venue-console-2026-12/` in the App's `design-venue-console-directions` checkout) were searched by grep only.
- The venue-directory service does not exist yet. Section 2.5 states requirements on it, not facts about it.
- Where the started day is captured is another workstream. I state only the consequence for erasure.
- No Next.js documentation was read, because no claim here depends on routes, layouts, server actions or route handlers.

---

## 12. Housekeeping

- I wrote only in the proof folder: this report and the folder `erasure-scope-probes/` with three probe files. An empty `probes/` folder there may also be mine.
- `git status --short` in the checkout shows one untracked entry, `src/server/venue-console/`, containing `__spike__/atomicity.spike.test.ts`, `__spike__/busy.spike.test.ts` and `__spike__/types-probe.ts` (timestamps 20:50 to 20:52). I did not create it and did not open the files. It looks like another workflow agent's work.
- `.data/uploads/` (empty, ignored by `.gitignore:65`) appeared inside the checkout as a side effect of running the permitted `src/server/account-erasure.test.ts`.
- No commit, push, install, dev server, network call or drizzle-kit command was run.
