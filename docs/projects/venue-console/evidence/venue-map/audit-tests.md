# Venue console map: audit records, privacy tests and the test harness

Checkout read: the App's `feat-venue-console` checkout (branch `feat/venue-console`), read-only, 2 December 2026. (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)
All paths below are relative to that checkout unless they start with a drive letter.
ADR read: `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout (Option 1 accepted).

What this map is not: no test, build, install or migration was run (a long test run was in progress in the checkout). Every statement about behaviour is from reading source. Timings are not measured. Nothing here depends on Next.js behaviour: the suites run under plain `node --test`, outside the framework, so no page under `node_modules/next/dist/docs/` was needed.

Contents

1. Audit and append-only records today
2. Payload allowlist and forbidden-key tests
3. Tenant isolation tests
4. The test harness
5. What the venue console has to add (checklist)
6. Traps found while reading
7. Recipe: the smallest correct server test file

---

## 1. Audit and append-only records today

### 1.1 The tables

All in `src/server/db/schema.ts` unless noted.

| Table (export) | Lines | What it is | Notes for the console |
|---|---|---|---|
| `workspace_events` (`workspaceEvents`) | 1889-1905 | "Workspace-scoped audit event log" | The closest precedent for `organisation_events`. Columns: `id` text PK (writer-generated), `workspaceId` NOT NULL, `userId` nullable, `kind` text, `payload` text default `'{}'`, `createdAt` integer **epoch seconds**. Index `(workspaceId, createdAt)`. No FK, no trigger (`drizzle/0019_invites_and_workspace_events.sql`). |
| `activities` | 862-886 | Task activity feed | `taskId` NOT NULL, `userId` NOT NULL; written best-effort. Not an audit record. |
| `meta` | 899-905 | Key/value | Holds issuance, withdrawal and erasure receipts (`venue-issuance:v1:<id>`, `venue-withdrawal:v1:<id>:<codeId>`, `venue-consumed-erased:v1:`). |
| `conversation_changes` (`conversationChanges`) | 727-744 | Append-only change log | Composite PK `(conversationId, changeSeq)` plus CHECKs. |
| `conversation_receipts`, `work_operation_receipts` | 746, 826-840 | Idempotency receipts | Keyed `(actorId, clientRequestId, operation)` with `payloadHash`. Precedent for the ADR's "request key, so a retry never mints a second plan". |
| `ping_command_receipts` | 1937-1945 | Receipt with `check(... json_valid(...))` | Precedent for a JSON CHECK on a payload column. |
| `pending_invites` (`pendingInvites`) | 1852-1878 | Project invitations | Plaintext `token` PK (the ADR wants a hashed token for organisation invitations, so do not copy this). `lastSentAt` drives resend cooldown. |
| `event_purchase_designations` | 1913 | Immutable facts | Immutability by trigger, see 1.5. |

The documented payload rule for `workspace_events`, quoted from `schema.ts:1897-1898`:

> "JSON payload. No PII in the payload (email addresses excluded). Payload shape per kind: inviteSent = {role}, inviteAccepted = {userId, role}."

Note that `inviteAccepted` does carry a `userId` in its payload. The venue event payload must not: `user_?id` is in `VENUE_FORBIDDEN_KEY_PATTERN` and `safeVenueEventPayload` would drop it anyway.

### 1.2 The convention: the audit row is written inside the action's transaction

`src/server/actions/settings.ts:655-682` (`inviteMemberByEmailAction`):

```ts
await db.transaction(
  async (tx) => {
    await assertProjectNotDeleting(tx, ws);
    const updated = await tx.update(pendingInvites).set({ lastSentAt: now }).where(and(...)).returning({ token: pendingInvites.token });
    if (updated.length !== 1) throw new Error("Invite is no longer active");

    // Record workspace event. No email address in payload (audit trail only).
    await tx.insert(workspaceEvents).values({
      id: mintEventId(),
      workspaceId: ws,
      userId: me,
      kind: "inviteSent",
      payload: JSON.stringify({ role }),
      createdAt: Math.floor(now / 1000),
    });
  },
  { behavior: "immediate" },
);
```

- `mintEventId()` is private to that file: `settings.ts:736-740`, 12 random bytes as hex. It is not exported; the console needs its own id minting.
- `acceptInviteAction` (`settings.ts:830-902`) does the same in one immediate transaction: guarded `UPDATE ... RETURNING` to burn the invite, membership insert, then `tx.insert(workspaceEvents)` with `kind: "inviteAccepted"`.
- Provider and email work happens only after commit. When the audit transaction fails after the email left, the action reports delivery as unconfirmed rather than success (`settings.ts:683-714`).
- Every writing transaction uses `{ behavior: "immediate" }`.

How this is proven in tests: `src/server/invite-arrival.test.ts` creates a trigger `reject_invite_audit BEFORE INSERT ON workspace_events` and asserts the action's other writes rolled back with it (lines 149, 204, 227, 344).

### 1.3 The counter-pattern (do not copy for the event record)

`src/server/db/activity.ts`: `recordActivity(taskId, payload, opts: { workspaceId, userId?, executor? })` is explicitly best-effort ("Activity is observability, not transactional"); it catches and only logs `console.warn("activity: record failed")`. It takes an `executor` to join a caller's transaction, but a swallowed failure is the opposite of what ADR-009 asks for ("an audit event in the same transaction").

### 1.4 How in-transaction helpers are typed

Helpers that must run inside the caller's transaction take a narrowed executor, never the singleton:

- `src/server/sponsored-use/capture.ts`: `UsageExecutor = Pick<typeof db, "select"|"insert"|"update"|"delete">`; `captureTaskCreated(tx: UsageExecutor, input, config = captureConfig())`.
- `src/server/venue-issuance/erasure.ts`: `eraseEntitlementsInTransaction(transaction: Pick<VenueIssuanceDb,"select"|"insert"|"delete">, scope: SQL)`, documented "Must run inside the caller's writer transaction".
- `src/server/venue-issuance/canonical.ts:11`: `export type VenueIssuanceDb = LibSQLDatabase<typeof schema>`; readers take `Pick<VenueIssuanceDb, "select">`.

A venue event writer should follow the same shape, for example `recordVenueEvent(tx: Pick<VenueIssuanceDb, "insert">, input)` (proposed name; nothing like it exists yet).

### 1.5 Immutability: the trigger precedent and why the ADR does not use it

`drizzle/0031_event_purchase_designations.sql:30-60` enforces immutable facts with `BEFORE UPDATE ... SELECT RAISE(ABORT, 'Event purchase facts are immutable')` and carves out erasure with a `BEFORE DELETE ON users` trigger. Migrations 0032-0036 add more `*_immutable` / `*_guard_insert` triggers.

ADR-009 line 68 decides the other way for the console: "keep one owner" and "the event record is never updated" are enforced in the member service, not a trigger, "because account erasure must never be blocked". `src/lib/venue-console/model.ts:60-68` (`wouldLeaveNoOwner`) repeats it: the check runs "inside the write's transaction, and deliberately not as a database trigger". So immutability of `organisation_events` has to be proven by tests (section 5), not by the schema.

### 1.6 The issuance transaction is closed (important for "same transaction")

`src/server/venue-issuance/store.ts:13-58`:

```ts
export async function executeVenueIssuance(database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>
```

It parses the command, then opens **its own** transaction: `retryBusy(() => database.transaction(async tx => { ... }, { behavior: "immediate" }))` (lines 15, 57). `retryBusy` (lines 59-67) retries `SQLITE_BUSY` up to 5 times with `25 * 2 ** attempt` ms backoff.

Consequence: calling `executeVenueIssuance(db, ...)` and then writing the plan row and `plan_issued` event is two transactions, not one. See trap 6.1 for the options.

### 1.7 Erasure and the audit record

- `src/server/account-erasure.ts:164`: `eraseAccountData(database: ErasureDb, clerkId: string, options: AccountErasureOptions = {}): Promise<AccountErasureReceipt>`; `ErasureDb = LibSQLDatabase<typeof schema>` (line 70).
- It deletes every child row explicitly; nothing relies on FK cascade (comment at lines 139-149). The final `database.batch([...])` (lines 1031-1076) removes `workspaceMembers` for the user and the `users` row last.
- `workspaceEvents` is not handled by account erasure at all. The only delete of it is by workspace in `src/server/projects/project-deletion-rows.ts:117`.
- The residual-row check in `src/server/account-erasure.test.ts:299-336` is a hand-written list of `[table, "table WHERE ..."]` pairs. A new table is not covered until someone adds a line.

So the ADR's rule (erased staff entries "stay and read 'a former member'") needs new erasure code for `organisation_members`, `organisation_invitations` and the actor column on `organisation_events`, and new assertions. Nothing existing will catch a miss.

---

## 2. Payload allowlist and forbidden-key tests

### 2.1 The primitives that already exist (`src/lib/venue-console/model.ts`)

| Export | Line | Exact value or signature |
|---|---|---|
| `VENUE_PLAN_VIEW_KEYS` | 158-171 | `["id","label","weddingDate","delivery","recipientEmail","state","madeAt","sentAt","startedOn","withdrawnAt","resendAvailableAt","sharedTimeline"]` |
| `VenuePlanView` | 174-192 | type for the above |
| `toVenuePlanView(input)` | 194-211 | builds the view key by key, never by spread |
| `VENUE_FORBIDDEN_KEY_PATTERN` | 218-219 | `/(code|fingerprint|token|secret|user_?id|clerk|workspace|project_?id|redeem(er|ed_?by)|account_?email|last_?(active|seen)|activity|rank|task|note|guest|budget|file|chat|message|collaborator|member_?list)/i` |
| `collectKeys(value, into = new Set())` | 222-231 | every object key at any depth, arrays included |
| `VENUE_EVENT_KINDS` | 267-280 | `plan_issued, plan_sent, plan_resent, plan_send_failed, plan_withdrawn, plan_redeemed, staff_invited, staff_joined, staff_role_changed, staff_removed, standing_changed, hq_view` |
| `EVENT_PAYLOAD_KEYS` (private) | 287-300 | `plan_issued: ["delivery","batchSize"]`; `staff_invited`, `staff_joined`, `staff_removed`: `["role"]`; `staff_role_changed`, `standing_changed`: `["from","to"]`; every other kind `[]` |
| `safeVenueEventPayload(kind, payload = {}): Record<string, string \| number>` | 309-319 | keeps only allowed keys; a value survives only as an integer 0..25 or a string matching `/^[a-z_]{1,24}$/` (line 302). Unknown input is **dropped, not rejected**: "an audit entry that fails to write is worse than one that says a little less." |
| `WITHHOLD_BEHAVIOUR_UNDER = 3`, `WITHHOLD_RATE_UNDER = 5` | 235-236 | small-number suppression; `behaviourTotal(count)` line 253, `venueRate(n, d)` line 259 |
| `MAX_PLANS_PER_REQUEST = 25` | 130 | pinned equal to `MAX_VENUE_CODES` in `src/lib/venue-issuance/protocol.ts:6` by `model.test.ts:78-80` |

The response shape the console is expected to return is already typed in `src/lib/venue-console/review-fixture.ts:28-55`:

- `VenueConsoleStaff = { memberRef, name, initials, role, email, joinedOn }`
- `VenueConsoleEvent = { at, actor, kind, text }`
- `VenueConsoleView = { now, venue{name,slug,standing,since,allowance}, viewer{name,initials,role}, issuingAvailable, emailAvailable, plans: VenuePlanView[], usage{thisMonth,total,started,waiting,withdrawn}, totals{completeThrough,incomplete,started,rateStarted,addedDate,activeThisMonth,sharedTimeline}, staff, invitations[{email,role,sentOn,by}], events }`
- `reviewPlanHandover(planId): { code: string; link: string } | null` (line 184) is "Deliberately not part of `VenueConsoleView`: in the real console this is a separate read that only an owner or coordinator can make, one plan at a time, and it is recorded." (lines 171-175).
- `forViewer` (lines 148-150): a viewer's data has `plans, staff, invitations, events` empty. They are absent from the data, not hidden by the interface.

### 2.2 The five test idioms in use

1. **Exact key set.** `src/lib/venue-console/model.test.ts:93-109`: build the view from a hostile wide row (`code, codeFingerprint, userId, workspaceId, projectId, redeemedBy, accountEmail, lastActiveAt, tasks, guests, budget, notes`) and assert
   `assert.deepEqual(Object.keys(view).sort(), [...VENUE_PLAN_VIEW_KEYS].sort())`.
   Also `src/server/venue-issuance/composition.test.cjs:146`.
2. **Forbidden key at any depth.** `src/lib/venue-console/review-fixture.test.ts:10-16`:
   ```ts
   for (const state of REVIEW_STATES) {
     for (const key of collectKeys(reviewVenueConsole(state))) {
       assert.doesNotMatch(key, VENUE_FORBIDDEN_KEY_PATTERN, `${state}: ${key}`);
     }
   }
   ```
3. **Sentinel values never serialised.** `src/server/account-export.test.ts:217-235, 243-256`: seed `SECRET-...` values, run the real function, then `const serialized = JSON.stringify(data)` and `assert.equal(serialized.includes(forbidden), false, ...)` for each. Also `src/server/venue-issuance/store.test.ts:51` (`JSON.stringify(first).includes(input.codes[0].code) === false`) and `src/server/venue-issuance/erasure.test.ts:72-76` (receipt includes none of `["clerk-a","project-a","project-b", entitlementId, code]`).
4. **Shape regex over the whole serialisation.** `review-fixture.test.ts:26-30`: `assert.doesNotMatch(JSON.stringify(view), /VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}/, state)`; viewer data `doesNotMatch(/@example\.com/)` (line 66).
5. **Source inspection.** `src/app/api/internal/partner-stats/partner-stats-boundary.test.mjs`: response key allowlist (34-66), projection forbidden list (68-90), an **exact whitelist of schema imports** (`imported` deepEqual `PERMITTED_TABLES`, 92-110), a raw-SQL table-name denylist (113-129) and "scope is derived, not caller-supplied" (151-164). It strips comments before checking.

A sixth style exists for validators: `src/lib/account/instrumentation/event-schema.test.ts` ("forbidden content fields are rejected, not stripped"; nested forbidden field; raw identifiers refused; missing and extra fields both rejected). The venue event payload deliberately strips instead (2.1), so test the stripping, as `model.test.ts:137-149` already does.

### 2.3 How to structure the new "nothing reaches a venue" test

A key-name test alone cannot see a raw identifier carried as a **value** under an innocent key (`memberRef`, `actor`, `id`, `by`). Use all four of these against the real service output, not the fixture:

1. Seed with sentinels: user ids and clerk ids such as `user-SENTINEL-a`, `clerk_SENTINEL_a`; a workspace id, project slug, task title, guest name and note body carrying `SENTINEL`; the plan's real code; the code's fingerprint (`venueCodeFingerprint(code)`, `src/lib/venue-issuance/protocol.ts:33`); the redeeming account's email.
2. For every console read and every export, per role (`owner`, `coordinator`, `viewer`):
   - `collectKeys(result)` against `VENUE_FORBIDDEN_KEY_PATTERN`;
   - each plan `Object.keys(plan).sort()` deepEqual `[...VENUE_PLAN_VIEW_KEYS].sort()`;
   - `JSON.stringify(result)` includes none of the sentinels and does not match `/VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}/` or `/[a-f0-9]{64}/`;
   - viewer result: `plans`, `staff`, `invitations`, `events` are `[]` and no label or address appears (mirror `review-fixture.test.ts:55-67`).
3. The handover read is tested separately, because it legitimately returns `code` and `link`: exact keys `["code","link"]`, only for `ready`, `sent`, `send_failed` plans (`review-fixture.test.ts:83-88`), refused for a viewer, refused for another venue, and it writes an event.
4. Stored events: read `organisation_events.payload` straight from the table after each action and assert every payload equals `safeVenueEventPayload(kind, payload)` and its keys are within the kind's allowlist; assert no address, code or fingerprint in `JSON.stringify(rows)`.

A CSV or JSON export has no object keys once serialised, so for an export assert on the header row (exact column list) plus the sentinel and regex checks.

---

## 3. Tenant isolation tests

There is no row-level security. Isolation is a predicate convention checked three ways.

### 3.1 Static detector (source inspection)

- Rules: `src/server/tenant-scope-rules.mjs`. `STRONG_SCOPE_TOKENS` (89-120) includes `workspaceId`, `userId`, `sponsorId` and others, **not** `organisationId`. `WEAK_SCOPE_TOKENS = [".id", ".token", ".slug", ".code", ".email"]` (126) count only inside `.where(`. Waiver marker `isolation-ok` (129). `TENANT_SURFACES` (143-256): the tasks surface has `schema: "src/server/db/schema.ts"`, `roots: ["src/server","src/app","src/lib/entitlements-shared"]`, `tenantColumns: ["workspace_id"]`, a governed `tables` list (153-205) and `globalTables` (210-217). `classifyRead(stmt, surface)` 318-368; `driftProblems(surface, parsed)` 416-448.
- Suite: `src/server/tenant-scope.test.mjs`. Invariant 1: every governed read is scoped or waived, with `MIN_EXPECTED_READS = 200` (94, 102-137). Invariant 2: schema drift guard (141-161): a table in `schema.ts` whose body contains `"workspace_id"` must be governed or listed global. Invariant 3: "a sponsor-scoped read never projects couple content" (175-220).
- `src/server/tenant-scope-rules.test.mjs` proves the detector's sensitivity on synthetic statements (only its first 120 lines were read).

### 3.2 Behavioural suite: another tenant's id returns nothing

`src/server/cross-tenant-negative.test.ts`. Header 27-33: "At the data layer a cross-tenant read must come back EMPTY, so the route above it renders a 404 rather than a 403."

- `seedTwoTenants()` (71-158): `freshMemoryDb()`, raw SQL, deliberately guessable ids (`task-a` / `task-b`).
- Table-driven `OBJECTS` (165-176): `{ name, table, ws, key, a, b }`. "adding a sensitive object is a single line".
- The three tests to copy:
  - scoped read returns only own rows (178-197);
  - `where(and(eq(object.key, object.b), byWorkspace(object.ws, WS_A)))` deepEqual `[]` (199-220);
  - control case, unscoped read sees both rows, "so the tests above mean something" (222-240), carrying an `// isolation-ok:` waiver.
- `byWorkspace` refuses an empty id (242-251).

The predicate helper: `src/server/db/tenant.ts:28-43`

```ts
export function byWorkspace(workspaceColumn: SQLiteColumn, workspaceId: string, ...extra: Array<SQL | undefined>): SQL
```

It throws "byWorkspace() called with an empty workspace id, refusing to build an unscoped tenant query...".

### 3.3 Choke-point guard

`src/server/cross-tenant-isolation.test.mjs` (plain `.mjs`, source inspection, no database):

1. `getActiveWorkspace` validates cookie membership (49-65).
2. `getCurrentUser` fails closed in production (67-82).
3. Every file under `src/server/actions/` that mutates one of `OWNER_TABLES` (88-98: `tasks, comments, activities, notifications, attachments, subtasks, workspaceMembers, shareLinks, projectDriveOperations`) must contain `getActiveWorkspace` or `getCurrentUser`, or an `isolation-ok` waiver (113-135).

Other related suites: `src/server/security-membership-regression.test.ts` (DI helpers such as `requireWorkspaceOwnerWith(db, userId, wsId)` reject with `/Workspace not found\./`; the denied result is serialised and checked for forbidden strings, 156-165) and `src/server/venue-never-a-collaborator.test.ts` (project roles are exactly `owner|member`; lines 194-223 forbid `role = "coordinator"` / `role: "coordinator"` and `"venue"`, `"sponsor"`, `"supplier"` role strings inside `src/server/actions/settings.ts`).

### 3.4 What this means for `organisation_*` tables

- None of the existing detectors will look at them. `tenantColumns` is only `workspace_id`, `organisationId` is not a strong token, and the tables are not in the governed list or in `OWNER_TABLES`.
- So isolation must be proven behaviourally, at the **service** level (the session resolves the venue; the caller supplies only plan, member or invitation ids):
  1. seed venue A and venue B, each with a member, plan, invitation and event, using guessable ids;
  2. as A's owner, call every read and write with B's ids; assert the result is identical to an id that does not exist (not found, never "forbidden"), and that B's rows are byte-for-byte unchanged afterwards;
  3. control: B's owner succeeds with the same ids, so the refusals are evidence;
  4. a `byOrganisation`-style helper that throws on an empty id, with a test like `cross-tenant-negative.test.ts:242-251`.
- Optional hardening, each with a cost:
  - add the tables to `tables` and `organisationId` to `STRONG_SCOPE_TOKENS` in `tenant-scope-rules.mjs`, with a matching sensitivity case in `tenant-scope-rules.test.mjs`; until the token is added every read of a governed organisation table is reported unscoped;
  - add the tables to `OWNER_TABLES` and the venue session resolver to the accepted tokens in `cross-tenant-isolation.test.mjs:121-123`. That guard only scans `src/server/actions/`.
- If any new table in `schema.ts` has a `workspace_id` column, the drift guard fails until it is governed (`tenant-scope-rules.mjs:421-433`). ADR-009 says plans never hold the project, so this should not arise; treat a failure there as a design error, not a list to extend.

---

## 4. The test harness

### 4.1 Runner

`node --test` with `node:test` and `node:assert/strict`. No Jest, no Vitest. TypeScript runs through `--import tsx`. The `@/` alias resolves from `tsconfig.json:21-23` (`"@/*": ["./src/*"]`); existing server tests import through it (`src/server/venue-issuance/store.test.ts:7-12`).

Three invocation shapes in `package.json`:

| Shape | Example | When |
|---|---|---|
| `node --test <files.mjs>` | stage at `scripts/app-test-stages.json:109-138` | source-inspection contracts with no TypeScript import |
| `node --import tsx --test <files.ts>` | stage at 139-160 | TypeScript that never reaches `server-only` |
| `node --import tsx --import ./src/test/register-server-only.mjs --test [--test-concurrency=1] <files>` | `package.json:79` (`test:venue-issuance`) | anything that imports a module with `import "server-only"` |

`--test-concurrency=1` is used by the database-heavy scripts (`package.json:79`, `:81`). `test:venue-console` (`package.json:80`) does not carry it, because today it holds only pure tests.

### 4.2 Register hooks (`src/test/`)

- `register-server-only.mjs`: `registerHooks({ resolve })` maps `server-only` and `client-only` to `./server-only-stub.cjs` (`module.exports = {}`). Synchronous hooks because "tsx transpiles TypeScript to CommonJS, so the failing lookup is a `require`".
- `register-gate-runtime.mjs` + `clerk-user-stub.cjs`: also maps `@clerk/nextjs/server` to a stub whose `currentUser()` returns `globalThis.__SIGNAL_TEST_CLERK_USER__ ?? null`. Used by `src/server/app-gate-runtime.test.mjs` (stage at `app-test-stages.json:323-331`).
- `register-invite-arrival.mjs` + `invite-arrival-boundaries.cjs`: the way to run a **real server action that reads the session**. It redirects `@clerk/nextjs/server`, `@clerk/nextjs`, `next/headers`, `next/cache` and the resolved `src/server/(db/index|auth|email)` modules to one boundaries module that reads `globalThis.__inviteArrival` (`db`, `currentUser`, `getCurrentUser`, `getCurrentUserOrNull`, `getActiveWorkspaceOrNull`, `cookies`, `revalidatePath`, `sendEmail`, `emailConfigured`, ...). `src/server/invite-arrival.test.ts:2` imports the register module itself, builds a file database, then `await import("./actions/settings")`.
- `src/server/sponsored-use/fixture.cjs`: a CommonJS alternative (`usageFixture(options)`) that transpiles real actions with stubbed `db/index`, `auth` and `next/cache`; used by the `.test.cjs` suites.

Why this matters: `src/server/db/index.ts` creates a module-level client (`process.env.TASKS_DATABASE_URL ?? "file:tasks.db"`) and may seed. Importing it in a test opens `tasks.db` in the working directory. **Write console services to take `database` as their first parameter** (as `executeVenueIssuance`, `claimCompEntitlement` and `eraseAccountData` do) and keep the thin action or route as the only place that touches the singleton and the session. Then the service needs none of the redirect hooks.

### 4.3 Isolated databases: `src/server/db/memory-test-db.ts`

```ts
export type MemoryTestDbOptions = Readonly<{ beforeMigration?: (filename: string, client: ReturnType<typeof createClient>) => Promise<void> }>;
export async function freshMemoryDb(options: MemoryTestDbOptions = {})   // line 27 -> { client, db }
export async function freshFileDb()                                      // line 75 -> { client, db, cleanup }
```

- Both run `PRAGMA foreign_keys = OFF` (31, 82) and then apply every file in `drizzle/` matching `/^\d{4}_.+\.sql$/` with `file >= "0014_"`, sorted, through `client.executeMultiple(readFileSync(...))` (33-39, 83-88). Today that is 34 files, `0014_*` to `0047_conversation_chat_attachments.sql`.
- **A new `drizzle/0048_*.sql` is picked up automatically.** No registration, no snapshot to update in the harness.
- No template or cache: every call re-reads and re-executes all 34 files. Existing suites call the fixture once per test (`store.test.ts:46, 61, 76, ...`). Cost per call was not measured.
- Foreign keys are off on purpose (16-17): "tests that assert tenant deletes and reads must prove the explicit predicates do the work, never a cascade." CHECK constraints, UNIQUE indexes and triggers still apply. An `ON DELETE CASCADE` in 0048 is therefore never exercised by tests; delete explicitly.
- Use `freshFileDb` for anything that calls `database.transaction(...)`. Reason, lines 69-74: "libSQL reconnects after an interactive transaction against `:memory:`, which destroys that isolated database". It creates `mkdtempSync(join(tmpdir(), "signal-file-db-"))`, and `cleanup()` closes the client and removes the directory inside try/catch ("Windows may briefly retain the disposable libSQL handle.").
- Every console write is transactional (audit in the same transaction), so **console service tests use `freshFileDb`**. `freshMemoryDb` suits read-only predicate tests such as the cross-tenant suite.

A dependency-injection fixture built on top of it: `src/server/db/entitlements-test-db.ts` `entitlementFixture()` returns `{ local, shared, sharedClient, dependencies: { database, sharedDatabase }, close }`.

### 4.4 Seeding

Minimal rows that the existing suites rely on (`src/server/venue-issuance/store.test.ts:31-40`):

```ts
await f.db.insert(users).values({ id, clerkId: id, initials: "FX", color: "fixture" });
await f.db.insert(workspaces).values({ id, slug: id, name: id, ownerUserId: "owner", contextType: "wedding" });
await f.db.insert(workspaceMembers).values({ workspaceId: id, userId: "owner", role: "owner" });
```

`users` (`schema.ts:230-246`): `id` PK, `clerkId` unique, `color` and `initials` NOT NULL. Other suites seed with raw SQL through `client.executeMultiple` (`cross-tenant-negative.test.ts:71-158`, `account-export.test.ts`).

### 4.5 Transactions, failure injection, concurrency

- **Rollback is proven with a trigger**, never with a mock. `store.test.ts:78-86`:
  ```ts
  await f.client.execute("CREATE TRIGGER injected_issue_failure BEFORE INSERT ON comp_codes WHEN (SELECT count(*) FROM comp_codes)>0 BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
  await assert.rejects(executeVenueIssuance(f.db, input, "internal_test", now));
  assert.equal((await f.db.select().from(compCodes)).length, 0);
  assert.equal((await f.db.select().from(meta)).length, 0);
  await f.client.execute("DROP TRIGGER injected_issue_failure");
  await executeVenueIssuance(f.db, input, "internal_test", now);   // identical retry completes
  ```
  The parameterised form is in `src/server/db/comp-redemption.test.ts:45-57`: `for (const [table, verb] of [["entitlements","INSERT"],["activities","INSERT"],["meta","INSERT"],["workspaces","UPDATE"]])` create `reject_fixture`, assert every count is zero, drop it, retry succeeds. Use this to prove "event and action commit together" by failing the insert into `organisation_events`.
- **Replay stability**: same input twice gives a deep-equal result and no extra rows; a changed input with the same id gives a conflict (`store.test.ts:45-59`).
- **Real concurrency** uses a second connection to the same file (`store.test.ts:115-137`):
  ```ts
  const filename = String((await f.client.execute("PRAGMA database_list")).rows[0].file);
  const second = createClient({ url: pathToFileURL(filename).href });
  const otherDb = drizzle(second, { schema });
  const results = await Promise.allSettled([ /* op on otherDb */, /* op on f.db */ ]);
  ```
  The fixture sets `PRAGMA journal_mode=WAL` first (line 33). The assertions accept either serial order and check the invariant in both. Close with `finally { second.close(); f.cleanup(); }`.
- Services retry `SQLITE_BUSY` themselves (`store.ts:59-67`; `withClaimRetry` in `src/server/db/comp-redemption.ts`). A console service that opens an immediate transaction needs the same loop or the concurrency test will fail on a busy error.
- Nested transaction precedent: `src/server/account-erasure.ts:358` (`transaction.transaction(...)`).
- Every database test wraps its body in `try { ... } finally { f.cleanup(); }`.
- Environment is set before a dynamic import when a module reads it at load (`store.test.ts:16-21`: `NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "review"`, `NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV = "preview"`, then `await import("@/server/db/comp-redemption")`). Save and restore env as `src/server/sponsor-report/proxy.test.ts` does. Prefer passing `env` as a parameter, as `src/lib/venue-console/flags.ts` does (`isVenueConsoleEnabled(env = process.env)`, line 35).
- Route handlers are tested as plain functions: `handleVenueIssuance(request, service): Promise<Response>` with a standard `Request` and an injected `{ database, auth, environment, enabled, now }` (`store.test.ts:41-49`).

### 4.6 Stage registry and how `pnpm test` is assembled

- `package.json:56` `pretest`: `pnpm test:invite-arrival && pnpm test:truth && node --import tsx --test src/lib/drive-resumable-upload.test.ts src/lib/template-remix-intent.test.ts && node --test src/server/project-drive-csp-contract.test.mjs && pnpm test:project-drive-ui`
- `package.json:57` `test`: `node scripts/run-app-tests.mjs`
- `package.json:58` `posttest`: `pnpm test:project-drive`
- CI runs `pnpm test` (`.github/workflows/verify.yml:66`) and checks that `posttest` still names `pnpm test:project-drive` (line 64). `verify.yml:72-73` separately runs `pnpm test:venue-rehearsal --studio-root studio-parity` and `pnpm test:sponsored-use:paired --studio-root studio-parity`; `scripts/ci-workflow.test.mjs:43-44` pins those two lines. (The rest of `verify.yml` was not read.)

`scripts/run-app-tests.mjs` (27 lines):

- `stages` is `scripts/app-test-stages.json`, a JSON array of argv arrays (line 6).
- `runAppTests({ commands = stages, execute = spawnSync, env = process.env, write = console.log } = {})` validates each stage: an array, first element `node` or `pnpm`, length >= 2, no empty argument and no CR, LF or NUL, else it throws "Invalid App test stage".
- A `pnpm` stage needs `env.npm_execpath`, otherwise: "Run the App suite with pnpm test so its locked package manager is available". So run the suite with `pnpm test`, not `node scripts/run-app-tests.mjs`.
- Stages run **sequentially**, `cwd` = repository root, `stdio: "inherit"`, `shell: false`; the first non-zero status stops the run and is returned.
- `scripts/run-app-tests.test.mjs:29-34` pins that certain stages stay present.

Where things sit in `scripts/app-test-stages.json`:

| Lines | Stage |
|---|---|
| 46-66 | structural `.mjs` stage (`scripts/check-module-boundaries.test.mjs`, `src/server/operational-log-contract.test.mjs` at 55) |
| 67-76 | `src/server/tenant-scope-rules.test.mjs`, `partner-stats-boundary.test.mjs` |
| 109-138 | plain contract stage (`cross-tenant-isolation.test.mjs` 112, `tenant-scope.test.mjs` 113) |
| 139-160 | `--import tsx` stage (`security-membership-regression.test.ts` 149, `venue-never-a-collaborator.test.ts` 150, `cross-tenant-negative.test.ts` 152) |
| 169-247 | the large `--import tsx --import ./src/test/register-server-only.mjs --test` stage (`sentry-scrub.test.ts` 197, `operational-log.test.ts` 198, `account-erasure.test.ts` 215, `account-export.test.ts` 216, `db/tenant.test.ts` 219, `db/comp-redemption.test.ts` 224) |
| 336-339 | `["pnpm","test:venue-issuance"]` |
| 340-343 | `["pnpm","test:venue-console"]` |
| 344-347 | `["pnpm","test:sponsored-use"]` |

**There is no discovery and no completeness check.** A test file runs only if a stage, or an npm script that a stage calls, names it. The only reference to the registry is `scripts/run-app-tests.mjs:6`. A new test file that is not registered silently never runs in `pnpm test` or CI.

### 4.7 Structural and import tests

- `src/lib/venue-console/flags.test.ts:47-66`: "redemption and issuance never read the console switch". It reads `server/actions/comp.ts`, `server/db/comp-redemption.ts`, `server/db/couple-access-term.ts`, `lib/venue-issuance/protocol.ts`, `lib/venue-issuance/service-auth.ts`, `app/api/internal/venue-issuance/route.ts` and every non-test `.ts` in `src/server/venue-issuance/`, and fails if any contains `VENUE_CONSOLE_ENABLED` or matches `/venue-console/`. It does **not** strip comments.
- `flags.test.ts:69-78`: `route.ts`, `handler.ts`, `store.ts` must not match `/@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/`.
- Idiom: `readFileSync(new URL(relative, import.meta.url), "utf8")`.
- `scripts/check-module-boundaries.mjs` governs only `src/modules/{notes,timeline,signal}` and pages under `src/app/app/{notes,timeline,signal,home}` (89, 285). Rule 2 (196-266) fails any file outside a module's own segment that imports `@/modules/<m>`, so console code must not import from `src/modules/`. Rule 3 does not apply to a console route, so nothing forces a gate call on its pages; the console needs its own gate test.
- `scripts/check-route-manifest.mjs` is one-directional (13-16): a new route needs no manifest entry; adding one protects it from silent deletion.
- `partner-stats-boundary.test.mjs` (2.2, idiom 5) is the model for "this read module imports exactly these tables".

### 4.8 Logs and error reporting in tests

- `src/server/operational-log.ts`: `opLog(level: "warn"|"error", scope, message, fields = {})` takes scalars only (`SafeLogFields`), and renders sensitive field names as `[redacted]`; `safeError(error)`, `redactForLog`, `redactEmail`. Its header says the audit log lives in `workspace_events` and `entitlement_events`, and "the operational log must never carry couple planning content or personal data."
- `src/server/operational-log.test.ts`: capture pattern, swap `console.warn` / `console.error` inside try/finally and assert on the joined lines. Use it to assert that a failing console action logs no address, label or code.
- `src/server/operational-log-contract.test.mjs`:
  - Rule 1, a ratchet: `ALLOWED` per-file counts of `console.*` (89-146) over `SEARCH_ROOTS = ["src/server","src/app/api","src/lib/ops","src/lib/analytics","src/modules"]`. Call sites are found with `/console\.(log|error|warn|info|debug)\b/` (192), so `opLog(...)` is not counted. A new file under `src/server/` or `src/app/api/` that calls `console.*` fails until it is recorded.
  - Rule 2, a denylist (154-166): `.title`, `.body`, `.content`, `.description`, `.html`, `.email`, `dietary`, `guest`, `distinctId`, `args.to`, `document-uri`; waiver `// op-log-safe: <reason>` (168).
  - 337-342 pins the audit sink names.
  - `src/lib/venue-console/` is outside the search roots; `src/server/venue-console/` and `src/app/api/**` are inside.
- `src/lib/sentry-scrub.ts`: `isSensitiveFieldName`, `redactCredentialShapes`, `redactSensitiveUrl` (redacts `/(s|share|invite|redeem|oauth)/<segment>` paths and `code|token|state|...` query values), `redactSensitiveText`, `scrubEvent(event, hint)`. `src/lib/sentry-scrub.test.ts:89-92`: `redactSensitiveUrl("https://tasks.test/redeem/GIFT-SECRET")` gives `/redeem/[redacted]`.
- `src/server/venue-issuance/handler.ts:29`: "Never return/log raw libSQL errors, request bodies, codes or their hashes." Errors map from `VenueIssuanceError` codes (`invalid | conflict | not_found | already_claimed | unavailable`, `src/lib/venue-issuance/protocol.ts:28-30`) to 400/404/503/409.
- Test output itself is kept clean by hand where a bearer could appear: `composition.test.cjs:269` replaces `/VENUE-[A-Z0-9-]+/g` and `/[a-f0-9]{64}/g` in error messages; `fixture-worker.cjs` notes "Entitlement notes contain a bearer: never put them on the IPC result".

### 4.9 Migrations as they touch the harness

`drizzle/MIGRATIONS.md`: `drizzle/migration-ledger.json` is the authority. A new migration needs a `forward` policy, an LF SHA-256, a `tasks-migration-receipt/1` and `pnpm db:contract` (`package.json:49`). Do not run `drizzle-kit generate` or `migrate`. Style: plain `CREATE TABLE`, CHECK constraints, `json_valid`, statements separated by `--> statement-breakpoint` (see `0030`, `0041`, `0047`). Latest is `0047_conversation_chat_attachments.sql`; ADR-009 names `0048`. The ledger format and `scripts/check-migration-contract.mjs` were not read.

---

## 5. What the venue console has to add (checklist)

ADR-009 line 143 makes tenant-isolation, payload-allowlist, role and last-owner tests a release gate.

1. **Service shape.** Put services in `src/server/venue-console/*.ts`, first parameter `database` (type `VenueIssuanceDb` or the same `LibSQLDatabase<typeof schema>`), the acting user and venue passed in as already-resolved values, `now` injectable. Keep session resolution in the action or route only.
2. **Event writer.** One function that takes the transaction executor, builds `payload` with `safeVenueEventPayload(kind, payload)`, stores `JSON.stringify(...)`, and is the only writer of `organisation_events`. No update or delete of that table anywhere except the erasure path's actor anonymisation.
3. **Test file per service** under `src/server/venue-console/`, using `freshFileDb` (recipe in section 7).
4. **Same-transaction proof.** For each write action: a trigger `BEFORE INSERT ON organisation_events ... RAISE(ABORT, ...)`, assert the action rejects and every table count is unchanged, drop the trigger, identical retry succeeds (4.5).
5. **Idempotency proof.** Same request key twice: one plan, one event, deep-equal result. Same key with different input: conflict.
6. **Last owner.** Unit rule is already tested (`wouldLeaveNoOwner`, `model.ts:60-68`). Add the database test: two owners demote or remove each other at the same time through two connections; exactly one succeeds and one owner remains (4.5 concurrency pattern).
7. **Roles.** Table-drive over `VENUE_ROLES` x `VENUE_ACTIONS` (`model.ts:17, 20-30`) against the real services, asserting refusal writes nothing and returns the same not-found shape; `venueRoleCan` (`model.ts:50`) is the oracle.
8. **Payload allowlist** as in 2.3, against real service output for each role, plus the separate handover test and the stored-payload test.
9. **Tenant isolation** as in 3.4.
10. **Append-only proof.** A source-inspection test that no file under `src/` contains `.update(organisationEvents` or `.delete(organisationEvents` outside the erasure module (idiom from `cross-tenant-isolation.test.mjs:101-135`), plus a behavioural test that row count only grows across a scripted sequence of actions.
11. **Erasure.** Extend `eraseAccountData` for the organisation tables, add the pairs to the residual list (`account-erasure.test.ts:299-336`), and add a console erasure test modelled on `src/server/venue-issuance/erasure.test.ts`: events remain, the actor reads as a former member, the erased user's id, clerk id and address appear nowhere in `JSON.stringify` of any console read, and erasing a sole owner is not blocked.
12. **Flag tests.** With `VENUE_CONSOLE_ENABLED` off: reads are hidden and writes refused, while `claimCompEntitlement` on an issued code still succeeds. `flags.test.ts:47-66` must keep passing untouched.
13. **Logging.** Use `opLog` and `safeError` in new server files. Add a capture test for at least one failing action (4.8).
14. **Register the tests.** Either extend `test:venue-console` (`package.json:80`) or add a sibling script with `--test-concurrency=1` for the database files and a stage `["pnpm", "<script>"]` beside `scripts/app-test-stages.json:340-343`. Without this the files never run.
15. **Gate.** `pnpm typecheck` (`tsc --noEmit --incremental false`, `package.json:12`), `pnpm db:contract`, `pnpm test`.

---

## 6. Traps found while reading

### 6.1 "Same transaction as issuance" is not available as the code stands

`executeVenueIssuance` owns its transaction (1.6). Three ways through; none was tried, because nothing was run.

- **(a) Two transactions, made safe by replay.** Derive `issuanceId` deterministically from the console's request key, call `executeVenueIssuance(db, ...)`, then write plan rows and the event in a second immediate transaction. Issue replay is already stable (`store.test.ts:45-59, 83-86`), so a retry after a crash between the two completes the second half. Not literally one transaction; the ADR text would need to say so.
- **(b) Pass the outer transaction in.** A Drizzle libSQL transaction has a nested `transaction()` (`node_modules/.pnpm/drizzle-orm@0.45.2_.../node_modules/drizzle-orm/libsql/session.d.ts:39-41`), and the erasure code already nests (`account-erasure.ts:358`). But `VenueIssuanceDb` is the `LibSQLDatabase` class, which declares `batch` (`.../libsql/driver-core.d.ts:5-7`) and the transaction class does not, so this needs a cast; the nested signature takes no `{ behavior: "immediate" }` config. Runtime behaviour of the nested call with that extra argument and with `retryBusy` was not verified.
- **(c) Split `store.ts`.** Export an in-transaction function that takes the executor, used by both `executeVenueIssuance` and the console. Cleanest for the ADR's wording. Constraints: the file is pinned by `flags.test.ts` (no `venue-console` string, no auth import, comments included), the existing `store.test.ts` must stay green unchanged, and the protocol is paired with Studio (`src/lib/venue-issuance/protocol.ts:3-4`).

### 6.2 `plan_redeemed` cannot be written where redemption happens

`plan_redeemed` is an event kind (`model.ts:273`), but `flags.test.ts:47-66` forbids `src/server/db/comp-redemption.ts` and `src/server/actions/comp.ts` from containing the string `venue-console` at all, comments included. The claim transaction therefore cannot import a console event writer. The plan state itself can be derived from the readback (`readback(reader, manifest, now)` returns `available | claimed | withdrawn`, `src/server/venue-issuance/canonical.ts:80`). Whether a `plan_redeemed` row is ever stored, and by what, is undecided in the code.

### 6.3 The forbidden pattern is a substring match

`VENUE_FORBIDDEN_KEY_PATTERN` matches inside longer names, case-insensitively. Keys that will trip a `collectKeys` test: anything containing `code`, `token`, `task`, `note`, `file`, `chat`, `message`, `rank`, `guest`, `budget`, `activity`, `workspace`, `clerk`, `secret`, `fingerprint`, `userId`/`user_id`, `projectId`, `redeemer`/`redeemedBy`, `accountEmail`, `lastActive`/`lastSeen`, `collaborator`, `memberList`. Examples that fail in any venue-facing shape: `invitedByUserId`, `errorCode`, `statusCode`, `messageId`, `fileName`, `profile` (it contains `file`), `notes`, `tokenised`, `tasks`. The existing shape uses `memberRef`, `actor`, `by`, `text`, `at`, which pass. The handover read returns `{ code, link }` by design and must be excluded from the generic scan and tested on its own (2.3 step 3).

### 6.4 A key scan cannot see a raw id in a value

`memberRef`, `actor`, plan `id` and `by` are free-form strings. Only sentinel-value assertions catch a user id, clerk id or `licenseCodeId` leaking through them (2.3 step 1-2).

### 6.5 Do not put venue roles in `settings.ts`

`src/server/venue-never-a-collaborator.test.ts:194-223` fails if `src/server/actions/settings.ts` contains `role = "coordinator"` or `role: "coordinator"` (and other venue-like role strings). `coordinator` is a venue role (`VENUE_ROLES`, `model.ts:17`). Keep staff management in its own action file.

### 6.6 Unregistered tests do not run

See 4.6. Check the stage registry in the same commit as the first test file.

### 6.7 `freshMemoryDb` plus a transaction destroys the database

See 4.3. The symptom is "no such table" after the first transaction.

### 6.8 Foreign keys are off in tests

A cascade or FK rejection that the design relies on will pass tests without ever being exercised (4.3).

### 6.9 `inviteAccepted` is not a clean precedent for payloads

It stores a `userId` in the payload (`schema.ts:1898`). Copying it into an organisation event would breach the ADR and the forbidden pattern.

---

## 7. Recipe: the smallest correct server test file

This skeleton uses only code that exists today: it creates an isolated database with all migrations applied, seeds a user and calls a service function that takes the database as a parameter. Every call in it is copied from a suite already in the stage registry (`src/server/venue-issuance/store.test.ts:24-40, 79-86`). It was written from reading and has not been executed, because nothing could be run in the checkout. Swap the marked lines for the new console service.

File: `src/server/venue-console/<name>.test.ts`

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { freshFileDb } from "@/server/db/memory-test-db";
import { compCodes, meta, users } from "@/server/db/schema";
import { generateCompCode } from "@/lib/comp-code";
import { venueCodeFingerprint, type IssuanceCommand, type IssuanceManifest } from "@/lib/venue-issuance/protocol";
import { executeVenueIssuance } from "@/server/venue-issuance/store";            // swap: the console service under test

const now = Date.parse("2026-09-04T16:00:00.000Z");

/** One disposable database per test: temp file, migrations 0014 onward, foreign keys off. */
async function fixture() {
  const f = await freshFileDb();
  await f.db.insert(users).values({ id: "owner", clerkId: "clerk-owner", initials: "FX", color: "fixture" });
  return f;
}

/** Same shape as the proven builder in src/server/venue-issuance/store.test.ts:24-30. */
function issue(): Extract<IssuanceCommand, { operation: "issue" }> {
  const codes = [{ licenseCodeId: "vlc-" + "1".padStart(32, "0"), code: generateCompCode("VENUE") }];
  const manifest: IssuanceManifest = {
    version: 1, issuanceId: "vi-" + "a".repeat(32), sponsorId: "s-test", sponsorSlug: "test-venue",
    sponsorName: "Synthetic venue", environment: "internal_test", issuedAt: now,
    eligibility: { kind: "standard", reference: "event-synthetic", startsAt: now - 86400000, endsAt: now + 86400000 },
    tier: "wedding", durationDays: 548,
    codes: codes.map(row => ({ licenseCodeId: row.licenseCodeId, codeFingerprint: venueCodeFingerprint(row.code) })),
  };
  return { operation: "issue", manifest, codes };
}

test("the service writes its rows and returns nothing a venue must not see", async () => {
  const f = await fixture();
  try {
    const input = issue();
    const result = await executeVenueIssuance(f.db, input, "internal_test", now);  // swap: call the console service

    assert.equal(result.codes.length, 1);
    assert.equal(JSON.stringify(result).includes(input.codes[0].code), false);
    assert.equal((await f.db.select().from(compCodes)).length, 1);
    assert.equal((await f.db.select().from(meta)).length, 1);
  } finally {
    f.cleanup();
  }
});
```

Run it alone, from the repository root (the register path is relative to it):

```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 src/server/venue-console/<name>.test.ts
```

Then make it part of `pnpm test`: add the file to an npm script and make sure a stage in `scripts/app-test-stages.json` calls that script (4.6). The existing `["pnpm","test:venue-console"]` stage at lines 340-343 already runs `package.json:80`; add the new file there together with `--test-concurrency=1`, or add a sibling script and stage.

Additions when the test needs them (each already practised in the checkout):

- Two connections: `await f.client.execute("PRAGMA journal_mode=WAL")` in the fixture, then the second-client pattern in 4.5.
- Forced rollback: the trigger pattern in 4.5 against `organisation_events`.
- Console services proposed shape, so the same skeleton fits unchanged:
  `export async function <action>(database: VenueIssuanceDb, input: { organisationId: string; actorUserId: string; requestKey: string; ... }, now = Date.now())`.
  This is a proposal, not existing code.
- Venue response checks: import `collectKeys`, `VENUE_FORBIDDEN_KEY_PATTERN`, `VENUE_PLAN_VIEW_KEYS` from `@/lib/venue-console/model` and apply 2.3.

Not read, so not relied on above: `drizzle/migration-ledger.json` and `scripts/check-migration-contract.mjs`; `src/server/auth.ts` and the project authorisation helpers; the remainder of `.github/workflows/verify.yml`; `src/server/tenant-scope-rules.test.mjs` beyond line 120; `parseManifest` beyond `protocol.ts:56` (the recipe therefore reuses the proven fixture values verbatim); the rate-limit and email helpers.
