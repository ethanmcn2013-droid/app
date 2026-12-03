# Venue console map: sessions, authorisation and server conventions

Checkout read (read-only): the App's `feat-venue-console` checkout (branch `feat/venue-console`). (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)
All paths below are relative to that checkout unless they start with a drive letter.
Decision source: `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout.
Nothing was run. Every statement is from reading source; anything not read is in section 13.

Standing of the decision: the founder approved ADR-009 Option 1 (App owns organisations, members and plans; the console issues in process; HQ provisions and reads through signed calls). That covers founder question 1 only. Questions 2 to 9 (ADR L148-155) are open, the section-5 protocol change is not approved, and nothing here authorises production.

---

## 0. What exists today and what does not

Exists (already on this branch):

| Thing | File |
|---|---|
| Console flag and gate | `src/lib/venue-console/flags.ts` |
| Pure rules: roles, actions, plan states, view allowlist, forbidden-key pattern, event payload allowlist | `src/lib/venue-console/model.ts` |
| Review fixture for every console state | `src/lib/venue-console/review-fixture.ts` |
| Tests for the three above | `src/lib/venue-console/{flags,model,review-fixture}.test.ts` |
| Service-to-service issuance (HMAC signed) | `src/app/api/internal/venue-issuance/route.ts`, `src/server/venue-issuance/{handler,store,canonical,erasure}.ts`, `src/lib/venue-issuance/{protocol,service-auth}.ts` |

Does not exist yet (verified by Glob and Grep):

- No organisation tables. `Grep organisation src/server/db/schema.ts` returns nothing. The newest migration is `drizzle/0047_conversation_chat_attachments.sql`; there is no 0048.
- No `src/server/venue-console/` directory, no console server action, no console route under `src/app`.
- No call site of `resolveVenueConsoleGate`, `isVenueConsoleEnabled` or `canVenueConsoleIssue` outside `flags.test.ts`.
- No organisation-membership proof. The only membership proofs are workspace-based (section 3).

---

## 1. Who is signed in

Provider: Clerk (`@clerk/nextjs/server`). Clerk Organizations are not used; identity is mapped to an internal `users` row.

### `src/server/auth.ts` (`import "server-only"`)

| Export | Line | Signature | Notes |
|---|---|---|---|
| `getCurrentUser` | 57 | `(): Promise<UserId>` | Demo and review: `if (isDemoMode()) return DEMO_USER_ID;` (L60). Production without a session throws "Unauthenticated request reached getCurrentUser in production." Calls Clerk `auth()`, then `currentUser()` (L99), then `resolveProvisionedUserId(...)` (L106) and returns the persisted internal `users.id`, which can differ from the Clerk id. |
| `getCurrentUserOrNull` | 135 | `(): Promise<UserId \| null>` | For public routes. |
| `getActiveWorkspace` | 148 | `(): Promise<string>` | Can return `LEGACY_WORKSPACE_ID`. Banned in action files by `src/server/actions/project-authz-contract.test.mjs:266-297`. Not relevant to an organisation, and must not be called from a console action. |
| `getActiveWorkspaceOrNull` | 234 | `(): Promise<string \| null>` | Workspace only. |
| `getCurrentUserAndActiveWorkspaceOrNull` | 242 | `(): Promise<readonly [UserId, string \| null]>` | |
| `listMyWorkspaces` | 274 | | |
| `ACTIVE_WORKSPACE_COOKIE_NAME` | 281 | `"tasks_active_ws"` | Cookie read via `const c = await cookies()`. |

Side effect to know about: `getCurrentUser()` provisions. `src/server/db/ensure-user.ts` `resolveProvisionedUserId(clerkUserId, email?, firstName?, lastName?): Promise<string | null>` (L50-54) creates, in one immediate transaction, the `users` row, a planning period, a personal workspace and an owner `workspace_members` row (L140-270). It is "fresh on every request; it is not authorization and is never cached". So every venue staff member who reaches a console page that calls `getCurrentUser()` gets a personal workspace. The invite landing page avoids this on GET by using Clerk `currentUser()` plus a read-only lookup (`src/app/invite/[token]/page.tsx:104-109`).

### `users` table: `src/server/db/schema.ts:230-246`

`id` text PK (internal id), `clerkId` text unique nullable, `email`, `handle` unique, `name`, `color` notNull, `initials` notNull. Membership tables key on `users.id`, never on the Clerk id.

### Operator gate: `src/server/admin.ts`

`callerIsAdmin(userId: string): boolean` (L14) reads `ADMIN_USER_IDS`; `requireAdmin(): Promise<string>` (L25) throws "Unauthorized: operator-only action". This is the App's only operator concept. Under Option 1 HQ provisions through signed calls, so console code should not need it.

---

## 2. The two gates in front of every signed-in page

### 2a. Edge: `src/proxy.ts` (Next 16 name for middleware)

- `config.matcher` (L295-313): `"/"`, `"/app/:path*"`, `"/s/:path*"`, `"/the-wedding"`, `"/api/:path*"`, `"/sign-in/:path*"`, `"/sign-up/:path*"`, `"/welcome/:path*"`, `"/redeem/:path*"`, `"/invite/:path*"`, `"/settings/:path*"`. A path outside this list never reaches Clerk. `/lab/*` is outside it.
- `isPublicRoute` (L155-189) includes `"/redeem/(.*)"`, `"/invite/(.*)"` and `"/api/internal/(.*)"` (L180, "Not Clerk-protected because the calling service has no Clerk session").
- Protected otherwise: `await auth.protect({ unauthenticatedUrl: new URL(signInUrlForAppReturn(req.nextUrl.pathname + req.nextUrl.search), req.url).toString() })` (L226-237).
- Demo and review skip Clerk entirely: `if (isDemoMode()) return bareChromeContinue(req);` (L201, L280).
- Fails closed with 503 when Clerk is unconfigured in production (L208-212, L285-289).

Consequences for the console:

1. A console route under `/app/...` is Clerk-protected with no proxy change.
2. A new signed service at `/api/internal/venue-directory` is already public to Clerk and must authenticate itself (section 9).
3. Sign-in return is an allowlist. `src/lib/auth/app-return.ts:8-14` `STATIC_APP_PATHS` lists the only `/app` paths a signed-out visitor is returned to; `appAuthReturnPath` (L40-56) returns null for anything else and `signInUrlForAppReturn` (L58-61) then yields plain `/sign-in`. A signed-out staff member opening the console URL loses the destination unless the console path is added to `STATIC_APP_PATHS`.
4. A staff invitation link needs its own return path. `src/lib/auth/invite-intent.ts:2-6` `inviteReturnPath` accepts exactly `/invite/<token>`. A venue invitation under a different path needs an equivalent, or it reuses `/invite/`.

### 2b. Layout: `src/app/app/layout.tsx`

- `export const dynamic = "force-dynamic"` (L23).
- `SharedAppGate` calls `await requireAppAccessTasks("layout")` (L44-58) for every `/app` route.
- The whole shell (sidebar, top bar, `@overlay` parallel slot) wraps every `/app` route.

`src/server/app-access.ts:35-72` `requireAppAccessTasks(site: AppGateSite = "other"): Promise<void>`: production mode only (L39). Passes when the primary email is allowlisted (L50) or the user has at least one `workspace_members` row, joined through `users.clerkId` (L59-65). Otherwise `redirect("/waitlist")` (L68).

Risk for venue staff: this gate runs in the layout, before any page code. A brand-new staff member whose only relationship is an organisation membership has no `workspace_members` row until something calls `getCurrentUser()` or `ensureUserProvisioned()` for them. Invite acceptance and redemption both do that today (layout comment L51-55). A venue invitation acceptance must do the same, or the gate must learn about organisation membership, or staff bounce to `/waitlist`. `src/server/require-app-access.ts` is a "byte-identical four-repo copy and must not be modified"; change `app-access.ts`, not that file.

---

## 3. How project membership and roles are proved today (the pattern to mirror)

### 3a. The proof: `src/server/actions/project-authz.ts`

Doctrine (L19-35): "Authorization expressed as a row filter is not authorization". The proof is its own statement whose only output is a decision.

| Export | Line | Signature |
|---|---|---|
| `ProjectCapabilityKey` | 85 | `keyof ProjectCapabilities` |
| `ArchivePolicy` | 108 | `"enforce" \| "defer"` |
| `ProjectGrant` | 110 | `Readonly<{ ok: true; projectId; role; capabilities; archived }>` |
| `ProjectDenial` | 125 | `Readonly<{ ok: false; reason: "malformed-project" \| "no-active-project" \| "not-a-member" \| "forbidden" }>`. Server-only; never serialised to a client component. |
| `AuthzQueryExecutor` | 143 | `Pick<typeof db, "select">` |
| `proveProjectCapability` | 157 | `(actorUserId: string, projectId: ProjectId, capability: ProjectCapabilityKey, archivePolicy: ArchivePolicy = "defer", executor: AuthzQueryExecutor = db): Promise<ProjectAuthorization>`. One row `.from(workspaceMembers)` (L171), membership as the join root, bound to actor and project. |
| `evaluateProjectCapability` | 186 | Pure: no row gives `not-a-member`; capability withheld gives `forbidden`. |
| `authorizeProjectCandidate` | 239 | `({ candidateProjectId, capability, actorUserId?, archivePolicy? })` for an id from the client. |
| `authorizeStoredProject` | 281 | `({ storedProjectId, capability, actorUserId?, archivePolicy?, executor? })`. "Re-prove inside the writer transaction". |
| `scopeForTask` | 321 | Object-to-tenant resolution with an `// isolation-ok:` justification. |
| `readableProjectOrNull` | 361 | |

Pinned by `src/server/actions/project-authz-contract.test.mjs:177-214`: the proof reads from the membership table first, binds to the resolved actor, keeps `not-a-member` and `forbidden` distinct inside the server, and gates on an explicit capability set (`if (!gate[capability]) return { ok: false`).

### 3b. Roles and capabilities: `src/server/projects/capabilities.ts`

`resolveProjectRole({ membershipRole, workspaceOwnerUserId, actorUserId }): ProjectRole` (L24-37); `projectCapabilities({ role, archived, ownsPlanningPeriod }): ProjectCapabilities` (L64-106). Header: "it is not authorization. Every server action reauthorizes against a fresh membership query".

The console's equivalent already exists as pure rules: `venueRoleCan(role: VenueRole, action: VenueAction): boolean` (`src/lib/venue-console/model.ts:50-52`), with `VENUE_ROLES` (L17) and `VENUE_ACTIONS` (L20-30).

### 3c. Route boundary: `src/server/projects/route-authz.ts`

`RouteProjectDecision` is `ready | archived | unavailable | empty` (L71-106); "`unavailable` deliberately collapses missing, forbidden, deleted and malformed". `resolveProjectForRoute(requested?)` (L241-245) is fresh; `resolveProjectForRouteWithActor` (L232-238) is shared per render through React `cache`. Demo short-circuit: `if (isDemoMode()) return { actorUserId: DEMO_USER_ID, decision: demoDecision() }` (L196).

### 3d. Simple throwing guards: `src/server/planning/authorization.ts`

`requirePlanningPeriodOwner` (L14-37), `requireWorkspaceOwner` (L39-44), `requireWorkspaceOwnerInTransaction(tx, actorUserId, workspaceId)` (L47-53), `requireWorkspaceMember` (L55-75). All throw a neutral "... not found." `type DatabaseTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]` (L12).

### 3e. What the organisation proof should look like (delegated design note, not existing code)

ADR-009 L76-85 requires the organisation to be "resolved on the server from the session and never from client input". Mirroring 3a:

```ts
// proposed, e.g. src/server/venue-console/authz.ts
export type VenueGrant = Readonly<{ ok: true; organisationId: string; role: VenueRole; standing: VenueStanding }>;
export type VenueDenial = Readonly<{ ok: false; reason: "not-a-member" | "forbidden" }>;
export async function proveVenueCapability(
  actorUserId: string, action: VenueAction, executor: Pick<typeof db, "select"> = db,
): Promise<VenueGrant | VenueDenial>
```

- One statement, `.from(organisationMembers)` first, `where userId = actor`, inner join to the organisation for standing.
- Decision through `venueRoleCan(row.role, action)`; never inferred from the row count of a scoped read.
- No organisation id parameter from the client. If one person may belong to more than one venue, the selection rule is an open design point (section 13).
- Re-prove inside the writer transaction with the `tx` executor, as `withGuestListWrite` does.
- Refusals collapse to one neutral answer at the boundary. ADR L112: "another venue's ids return not found".

### 3f. The venue is never a collaborator

`src/server/venue-never-a-collaborator.test.ts` pins that a sponsorship confers no workspace membership, that invite roles clamp to `member | owner` (L194-223) and that `settings.ts` contains no `role = "coordinator"` or `role: "coordinator"` (L216-222). Consequence: organisation roles and invitations must not be written into `src/server/actions/settings.ts`, `workspace_members` or `pending_invites`. They need their own tables and their own action file.

---

## 4. Server actions: conventions

Location: `src/server/actions/*.ts`, each starting `"use server"`. Two styles coexist.

### 4a. Older style: throw

`src/server/actions/planning.ts`, `src/server/actions/settings.ts`. Return `{ ok: true }` or `{ id }` and `throw new Error("user-facing text")` on refusal. First line is the flag guard: `requirePlanningFeature("planningPeriods"); const actorUserId = await getCurrentUser();` (`planning.ts:79-80`). Some return early in demo: `if (isDemoMode()) return { ok: true };` (`planning.ts:219`). Cookie writes: `const store = await cookies(); store.set(NAME, id, { path: "/", sameSite: "lax", httpOnly: true, secure: NODE_ENV === "production", maxAge })` (`planning.ts:991-1000`).

### 4b. Newer style: result object (use this one)

`src/server/actions/wedding-guests.ts:37-76`:

```ts
export type WeddingGuestResult<T = undefined> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: "preview" | "unavailable" | "invalid" | "not-found" | "limit"; message: string }>;

async function withGuestListWrite<T>(projectId, write) {
  if (isDemoMode()) return { ok: false, reason: "preview", message: PREVIEW };
  try {
    const actorUserId = await getCurrentUser();
    const value = await db.transaction(async (tx) => {
      const grant = await authorizeStoredProject({ ..., actorUserId, archivePolicy: "enforce", executor: tx });
      if (!grant.ok) throw new GuestListError("not-found", UNAVAILABLE);
      return write(grant.projectId, actorUserId, tx);
    }, { behavior: "immediate" });
    try { revalidatePath("/app/wedding/guests"); } catch { /* Outside a request (tests) */ }
    return { ok: true, value };
  } catch (error) {
    if (error instanceof GuestListError) return { ok: false, reason: ..., message: error.message };
    opLog("error", "wedding_list", "Write failed", { failureKind: error instanceof Error ? error.name : "unknown" });
    return { ok: false, reason: "unavailable", message: "That didn’t save. Nothing was changed. Try again." };
  }
}
```

Order inside every write: demo refusal, then identity, then one immediate transaction that re-proves authority with the `tx` executor, then the write, then `revalidatePath`, then a typed result. Unknown errors are logged by name only and returned as `unavailable`.

Service layer under it: `src/server/wedding/guests.ts`. `type Executor = Pick<Database, "select" | "insert" | "update" | "delete">` (L46-47). Public `load*` functions short-circuit `if (isDemoMode()) return DEMO_...` (L56-59, L87-90) and then call `*With(db, ...)`. `*With(executor, tenantId, ...)` functions take the handle "so a test can prove its scope". `class GuestListError extends Error { constructor(readonly code, message) }` (L145-149). Ids are `wh-${randomUUID()}`. Updates use `.returning()` and throw not-found on zero rows (L241-246).

### 4c. Input validation

No schema library is used in the files read. Validation is by hand: `typeof` checks, regex, clamps and server-side re-parsing ("a client's grouping is never trusted", `wedding-guests.ts:111-117`). Console inputs already have pure validators: `normalisePlanLabel(raw: unknown): string | null` (`model.ts:138-143`), `MAX_PLANS_PER_REQUEST = 25` (L130), `PLAN_LABEL_MAX = 80` (L132). Email check used today: `/^[^@\s]+@[^@\s]+\.[^@\s]+$/` (`settings.ts`, `inviteMemberByEmailAction`).

### 4d. Logging and telemetry

`opLog(level: "warn" | "error", scope: string, message: string, fields: SafeLogFields = {}): void` (`src/server/operational-log.ts:101-120`); fields are scalars only, so a row cannot be spread into a log. `redactEmail` (L61), `safeError` (L88). `src/server/actions/comp.ts:178-188` rethrows a sanitised error to Sentry: "Never attach the original error or its cause to telemetry".

### 4e. Collision to resolve: result keys and the venue privacy pattern

`VENUE_FORBIDDEN_KEY_PATTERN` (`model.ts:218-219`) matches the keys `code`, `message`, `token`, `userId`, `workspace...`, `activity`, `task`, `note`, `file` among others (asserted in `model.test.ts:116-120`). Both existing refusal shapes use a matching key: `{ ok: false, reason, message }` (4b) and `{ ok: false, code }` (5a). `model.ts:147-152` says the test should fail "if a response or export ever carries another one". Either the console's result envelope uses other key names (for example `reason` plus `text`), or the key test is applied only to the `value` payload. The same applies to a staff list: a `userId` key is forbidden, so staff rows need a membership id.

---

## 5. Route handlers: conventions

Used for JSON APIs, webhooks, cron and service-to-service calls. Thin `src/app/api/**/route.ts` files wire a dependency-injected handler from `src/server/<area>/`.

### 5a. Session-authenticated JSON: `src/server/conversations/http.ts` with `src/app/api/conversations/route.ts`

- Route file: `export const runtime = "nodejs"; export const dynamic = "force-dynamic"; const handle = createConversationHttp({...}); export const GET = handle; export const POST = handle;`
- `createConversationHttp(deps)` (L69) with injected `authenticate`, `controls`, `service`.
- `const fail = (code: ConversationFailure["code"]) => response({ ok: false, code });` (L36) with a code-to-status table (L25-29) and `Cache-Control: private, no-store, max-age=0, must-revalidate` (L19-21).
- Actor only from the session: `if (!body || "actorId" in body || "userId" in body) return fail("invalid_input");` (L133).
- Same-origin check on writes: `request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") === "cross-site"` (L130).
- `boundedJson` size-capped body reader (L46-66); strict field allowlists.
- Catch-all returns `temporarily_unavailable`; no exception text leaves the boundary.

### 5b. Service-to-service, signed: `src/app/api/internal/venue-issuance/route.ts`

```ts
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const environment = process.env.VENUE_ISSUANCE_ENVIRONMENT;
  return handleVenueIssuance(request, {
    database: db,
    enabled: process.env.VENUE_ISSUANCE_ENABLED === "true" && (environment === "internal_test" || environment === "production"),
    environment: environment === "production" ? "production" : "internal_test",
    auth: { secret: process.env.VENUE_ISSUANCE_SECRET ?? "", keyEpoch: process.env.VENUE_ISSUANCE_KEY_EPOCH ?? "", usageSecret: process.env.SPONSOR_USAGE_SERVICE_SECRET },
  });
}
```

`handleVenueIssuance(request: Request, service: VenueIssuanceService): Promise<Response>` (`src/server/venue-issuance/handler.ts:7`): 503 `{ error: "unavailable" }` when disabled, bounded body (`MAX_ISSUANCE_BODY_BYTES = 24_576`, `protocol.ts:7`), `verifyIssuanceRequest` (`src/lib/venue-issuance/service-auth.ts:20`), error code to status (invalid 400, not_found 404, unavailable 503, else 409), `cache-control: no-store`. "Never return/log raw libSQL errors, request bodies, codes or their hashes."

### 5c. Session route that proxies to Studio

`src/app/api/sponsor-programmes/[programmeId]/invitations/route.ts` with `src/server/sponsor-report/proxy.ts`: `const { userId } = await auth(); const { programmeId } = await context.params;`, `sameOriginJsonPost(request)` (proxy.ts L37-43), 2048-byte body cap (L21-36), states `{ state: "forbidden" | "conflict" | "unavailable" }`, and it refuses to run if its secret equals the usage or issuance secret (L71-72, purpose separation).

### 5d. Which to use for the console

- Page reads: server components calling a service function directly.
- Mutations from console UI: server actions in the 4b shape.
- HQ provisioning and reads (Option 1): a new signed route in the 5b shape with its own secret and key epoch, off by default (ADR L91).
- A route handler is only needed for the console itself if something must be fetched outside the action model (for example a CSV export or a print view).

---

## 6. Rate limiting

`src/lib/ratelimit.ts` (`server-only`):

- `type Duration = \`${number} ${"ms"|"s"|"m"|"h"|"d"}\``
- `clientIp(req: Request): string` (L10)
- `allow(name, identifier, limit, window): Promise<boolean>` (L14). Best effort; fails open on an outage.
- `checkAttemptLimit(name: string, identifier: string, limit: number, window: Duration): Promise<RateLimitResult>` (L19). Key `signal:rl:${name}:${identifier}` (L21). Allowed without Redis outside production; fails closed in production.

`src/lib/redis-rate-limit.ts`: `RateLimitResult = { allowed: true } | { allowed: false; reason: "quota" | "config-miss" | "unavailable" }` (L5-7); `checkFixedWindow(key, limit, seconds)` (L42) uses MULTI/EXEC INCR plus EXPIRE NX with a 1500 ms timeout and never retries INCR. Config from `UPSTASH_REDIS_REST_URL/TOKEN` or `KV_REST_API_URL/TOKEN`.

Call-site precedent: `src/server/actions/comp.ts:200-222` `redeemWithinAttemptLimits(userId)`: user bucket then IP bucket (`await headers()`, `x-forwarded-for`), limits declared as constants (L110-113), budget checked before any lookup (L225-233), and mapped as `attempt.reason === "quota" ? "rate-limited" : "unavailable"` (L232).

For the console (ADR L76-85 "a per-venue rate limit"): `checkAttemptLimit("venue-issue", organisationId, N, "1 h")` after the membership proof and before the transaction. The numbers are a design choice; none exists in code.

---

## 7. Idempotency patterns

| Pattern | Where | How |
|---|---|---|
| `meta` receipt plus manifest hash | `src/server/venue-issuance/store.ts:20-34` | Key `issuanceReceiptKey(manifest.issuanceId)` = `"venue-issuance:v1:" + id` (`protocol.ts:31`). Existing receipt with the same `manifestHash` returns the readback only; a different hash is `conflict`. Withdrawal: `withdrawalReceiptKey(id, codeId)` (L32, store L45-53). |
| Composite-PK receipt table | `src/server/db/schema.ts:826-840` `workOperationReceipts` (PK actorId + clientRequestId + operation, `payloadHash`); `pingCommandReceipts` (L1937-1945, PK actorId + commandId, `planHash`) | Client sends `clientRequestId`; `validRequestId(value): value is string` is `/^[A-Za-z0-9_-]{16,128}$/` (`src/lib/conversations/contracts.ts:94-96`). A `receipt` GET reads the outcome of a prior request (`conversations/http.ts:82-83, 109-110`). |
| Conditional update with row count | `store.ts:49-51`; `settings.ts` `acceptInviteAction` (L830-902) | `UPDATE ... WHERE <still valid> RETURNING`, then refuse when the count is not 1. |
| `INSERT OR IGNORE` | `settings.ts` invite accept | Membership insert is harmless on replay. |
| Reuse a live pending row | `settings.ts` `inviteMemberByEmailAction` (L509-718) | A second invite to the same address returns the live one; resend is limited by `lastSentAt` and a one-hour cooldown. |
| Busy retry | `store.ts:59-67` `retryBusy` | Up to 5 retries on `SQLITE_BUSY` with backoff. |

`executeVenueIssuance(database: VenueIssuanceDb, raw: IssuanceCommand, environment: IssuanceEnvironment, now = Date.now()): Promise<IssuanceReadback>` (`store.ts:13`) opens its own transaction: `database.transaction(async tx => ..., { behavior: "immediate" })` (L15, L57). `VenueIssuanceDb = LibSQLDatabase<typeof schema>` (`canonical.ts:11`). ADR L76-85 requires the plan row and the audit event to commit in the same transaction as the issuance. Whether a console transaction handle can be passed as `database` (type and nested-transaction behaviour) was not verified; see sections 12 and 13.

The issuance manifest needs fields a console must supply or derive: `issuanceId` (`/^vi-[a-f0-9]{32}$/`), `sponsorId`, `sponsorSlug`, `sponsorName`, `environment`, `issuedAt`, `eligibility { kind, reference, startsAt, endsAt }`, and per code `licenseCodeId` (`/^vlc-[a-f0-9]{32}$/`) plus `codeFingerprint`; codes match `VENUE-XXXXX-XXXXX` in a restricted alphabet (`protocol.ts:9-21, 51-53, 89`). A console request key maps naturally onto `issuanceId`, since the store is already idempotent on it.

---

## 8. Feature flags

### 8a. Console flag: `src/lib/venue-console/flags.ts` (pure, no `server-only`)

- `VENUE_CONSOLE_ENV_KEY = "VENUE_CONSOLE_ENABLED"` (L21)
- `type VenueConsoleGate = Readonly<{ entryVisible: boolean; writesAllowed: boolean }>` (L28-33)
- `isVenueConsoleEnabled(env = process.env): boolean` (L35-39). Default is `env.NODE_ENV !== "production"`: off in production, on in development and test.
- `resolveVenueConsoleGate(env): VenueConsoleGate` (L46-51)
- `canVenueConsoleIssue(env): boolean` (L58-67): needs `writesAllowed`, `VENUE_ISSUANCE_ENABLED === "true"` and `VENUE_ISSUANCE_ENVIRONMENT` of `internal_test` or `production`.

### 8b. Planning flags as the call-site model

`src/lib/planning/flags.ts:30-51` `resolvePlanningFeatureFlags(env = process.env)`, same default rule. `src/server/planning/flags.ts:8-12`:

```ts
export function requirePlanningFeature(feature: PlanningFeature): void {
  if (!resolvePlanningFeatureFlags()[feature]) throw new Error("This planning feature is not enabled.");
}
```

Write gating: first statement of each action (`src/server/actions/planning.ts:79-80`). Route gating: `if (!resolvePlanningFeatureFlags().contextualOnboarding) redirect("/welcome");` (`src/app/welcome/plan/page.tsx:28`). Contrast: `src/lib/projects/flags.ts:18-24` `isActiveProjectV3Enabled` defaults off everywhere, because "a flag that is on in dev is a flag whose off-path never runs".

### 8c. Structural tests that constrain where console code may live

`src/lib/venue-console/flags.test.ts`:

- L47-66 "redemption and issuance never read the console switch": reads `server/actions/comp.ts`, `server/db/comp-redemption.ts`, `server/db/couple-access-term.ts`, `lib/venue-issuance/protocol.ts`, `lib/venue-issuance/service-auth.ts`, `app/api/internal/venue-issuance/route.ts` and every non-test `.ts` in `src/server/venue-issuance/`. Fails if any contains `VENUE_CONSOLE_ENABLED` or matches `/venue-console/`.
- L69-78 "the issuance route and handler import nothing from authentication": `route.ts`, `handler.ts`, `store.ts` must not match `/@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/`.

So: console server code goes in a new directory (for example `src/server/venue-console/`), never in `src/server/venue-issuance/`. It may import from `venue-issuance`; the reverse is forbidden. ADR L72 adds that the console never imports the request signer (`signIssuanceRequest`, `service-auth.ts:13`). "Redemption does not read the console flag."

---

## 9. Review mode

### 9a. Modes: `src/lib/access-mode.ts`

`type AccessMode = "production" | "development" | "demo" | "review"` (L30). `getAccessMode()` (L50-68): explicit `NEXT_PUBLIC_SIGNAL_ACCESS_MODE ?? SIGNAL_ACCESS_MODE`, but demo and review are coerced to production on a production deployment (L52-54); a Vercel preview defaults to `review`; non-production `NODE_ENV` defaults to `development` (L66-67). `isDemoMode()` (L81-84) is true for demo or review. `isReviewMode()` (L86-88) has no call site under `src/app`. Invariant (L23-27): demo and review never unlock the real database.

### 9b. How a page renders with no database

- Proxy passes everything through (`src/proxy.ts:201, 280`).
- `getCurrentUser()` returns `DEMO_USER_ID` (`auth.ts:60`).
- Each loader returns a fixture before touching the database: `if (isDemoMode()) return DEMO_...` (`src/server/wedding/guests.ts:56-59`).
- Each write returns an inert refusal: `{ ok: false, reason: "preview", message }` (`wedding-guests.ts:37-45`).
- The page tells the client it is sample data: `const sample = isDemoMode();` (`src/app/app/wedding/guests/page.tsx:43`).

Review-only routes inside `/app`: `if (!isDemoMode()) notFound();` (`src/app/app/concepts/page.tsx`, `src/app/app/concepts/[view]/[n]/page.tsx`). Magic review inputs on public routes: `/redeem/REVIEW-SUCCESS` (`src/app/redeem/[code]/page.tsx:52-54`, `comp.ts:160-177`), `/invite/review-valid` (`src/app/invite/[token]/page.tsx:41-54`, with the accept button disabled, L248-260). `DEMO_MODE.md` lists the modes and review routes.

### 9c. Console fixture: `src/lib/venue-console/review-fixture.ts`

- `REVIEW_STATES = ["resting","first-run","payment-due","cancelled","issuing-unavailable","email-unavailable","viewer","owner"]` (L138-141), "Used by the review routes".
- `reviewVenueConsole(state: ReviewState = "resting"): VenueConsoleView` (L152-169). A viewer's data is absent, not hidden.
- `reviewPlanHandover(planId): { code; link } | null` (L184-187). The link is the literal `https://app.signalstudio.ie/redeem/${code}`, and `review-fixture.test.ts:87` asserts that prefix; it does not use `APP_ORIGIN`.
- `VenueConsoleView` (L33-55) is the shape a real loader should return, so pages take one type from both sources.
- `review-fixture.test.ts:10-16` holds the fixture to `VENUE_FORBIDDEN_KEY_PATTERN` in every state.

How the review state is chosen (query parameter or path segment) is not decided in code.

---

## 10. Where the route goes, and the naming contract

Signed-in routes live in `src/app/app/<segment>/page.tsx` (analytics, archived, automations, concepts, files, home, import, inbox, messages, my-tasks, notes, project, settings, tasks, timeline, tools, wedding, your-work). Everything under `/app` inherits the proxy gate, the layout gate and the shell.

Page pattern, newest example `src/app/app/wedding/guests/page.tsx`:

```ts
export const dynamic = "force-dynamic";                               // L14
export const metadata = { title: "Guest list · Signal Studio" };      // L15
await requireAppAccessTasks();                                        // L26
const params = await searchParams ?? {};                              // L27 (Promise in Next 16)
const decision = await resolveProjectForRoute(requested);             // L29
if (decision.kind === "unavailable" || decision.kind === "empty") ... // L30
const sample = isDemoMode();                                          // L43
```

Parallel slot: `src/app/app/@overlay/` has `default.tsx`, `page.tsx` and `[...catchAll]/page.tsx`, all returning null, so a new `/app/<segment>` needs no slot file.

URL and naming contract:

- `docs/SUITE_URL_AND_NAMING_CONTRACT.md` L93: "Do not add a new product hostname, top-level app, URL fragment destination, or alternate product label without updating this contract and the matching Studio decision record in the same release." L133-134: application code emits only canonical destinations. The executable contract is `src/lib/suite-contracts.v1.json`, `src/lib/product-urls.ts`, `src/proxy.ts`, `next.config.ts` (L84-89).
- `src/lib/product-urls.ts`: `APP_ORIGIN` (L12-15); typed path constants (L93-108) with the rule that callers use them, never a literal. Precedent for a surface that is not a product: `AUTOMATIONS_APP_PATH = "/app/automations"` (L172), `AUTOMATIONS_LABEL = "Automations"` (L173), `automationPath(id)` (L177), "a preview surface inside the signed-in app, not a product ... The sidebar and any link use these, never a literal." `productIdFromAppPath` treats unknown `/app/*` paths as "tasks" (L123-128).
- Sidebar: `src/components/shell/shell-nav.ts` `ShellDestination` (L9-22) has `requiresMessages`, `soon` and `preview` and no per-viewer or per-flag field. Destinations are static module constants (L29-82), pinned by `shell-nav.test.ts`. An entry that shows only to venue staff with the console on needs a new conditional, modelled on how `requiresMessages` is applied (that filtering code was not read).

So a console route means: a new constant pair in `product-urls.ts` (path and label), a new `src/app/app/<segment>/`, an entry in `STATIC_APP_PATHS` if sign-in return matters, and an update to the contract document plus a Studio decision record in the same release. The label and the path segment are naming decisions, not yet made in code.

---

## 11. Next.js 16 rules that apply (read from `node_modules/next/dist/docs/01-app/`)

Installed: Next 16.3.8. `next.config.ts` does not enable `cacheComponents`.

- `02-guides/upgrading/version-16.md` L281-293: synchronous `cookies`, `headers`, `draftMode`, `params`, `searchParams` are removed. Always `await`.
- Same file L612-616: `middleware` is `proxy`; the proxy runtime is `nodejs` only.
- Same file L931-935: parallel route slots require `default.js` (already present for `@overlay`).
- Same file L440-548: `revalidateTag` needs a second argument; `updateTag` and `refresh` are new. `revalidatePath` is what this codebase uses.
- `03-api-reference/03-file-conventions/02-route-segment-config/index.md` L19: `dynamic`, `revalidate`, `fetchCache` are removed only when Cache Components is enabled. It is not, so `export const dynamic = "force-dynamic"` stays valid.
- `02-guides/server-actions.md`: actions dispatch "one at a time per client" (L26-30); an action "runs as a POST request against the page that invokes it", "Treat every action as an untrusted entry point" (L78); Origin and Host check, 1 MB default body (this repo sets `experimental.serverActions.bodySizeLimit`, `next.config.ts:371-384`) (L82-85); authenticate, authorise, validate, constrain return values (L87-91); `redirect` throws, so revalidate before it (L72); action ids rotate, so a stale client can see "Failed to find Server Action" (L174).
- `03-api-reference/01-directives/use-server.md` L158: read auth from cookies or headers, never accept tokens as parameters. L194: return only what the UI needs.
- `03-api-reference/03-file-conventions/route.md` L82-97: `context.params` is a Promise; `RouteContext<'/path/[id]'>` helper (L105-121); GET handlers are dynamic by default (L669).
- `03-api-reference/04-functions/cookies.md` L67-83: `.set` and `.delete` only in a Server Function or Route Handler.

Because actions from one client run in sequence, a batch issue must be one action call, not twenty-five.

---

## 12. Build steps for this area (ordered)

1. Add tables and migration 0048 (organisations, organisation_members, organisation_invitations with a hashed token, organisation_plans, organisation_events), in the style of the wedding tables (`schema.ts:1950-1991`: `check(...)`, integer epoch timestamps, `index(...)`). Run `corepack pnpm db:contract`; never `drizzle-kit push` or `migrate` on production (app `AGENTS.md`).
2. Decide tenant-scope governance for the new tables. `TENANT_SURFACES[0].tenantColumns` is `["workspace_id"]` (`src/server/tenant-scope-rules.mjs:152`), so the drift test will not notice organisation-keyed tables, and `STRONG_SCOPE_TOKENS` (L89-120) has no organisation token. To govern them, add the tables to `tables` and an `organisationId` token; otherwise their reads are unguarded by the static gate.
3. Create `src/server/venue-console/` (new directory; never `src/server/venue-issuance/`).
4. `authz.ts`: `proveVenueCapability(actorUserId, action, executor)` per 3e. Resolve the organisation from the member row. No client-supplied organisation id.
5. `flags.ts` (server): `requireVenueConsole()` and `requireVenueConsoleIssue()` wrapping `resolveVenueConsoleGate()` and `canVenueConsoleIssue()`, in the shape of `requirePlanningFeature`.
6. `queries.ts`: `loadVenueConsole(...)`: `if (isDemoMode()) return reviewVenueConsole(state)`; otherwise prove, read, build `VenueConsoleView` through `toVenuePlanView` and `deriveVenuePlanState`. Add `loadVenueConsoleWith(executor, organisationId, ...)` for tests.
7. `service.ts`: `*With(tx, organisationId, actorUserId, ...)` writers with a typed error class like `GuestListError`. Member changes call `wouldLeaveNoOwner` inside the transaction (`model.ts:60-68`). Events are insert-only and go through `safeVenueEventPayload` (`model.ts:309-319`).
8. `src/server/actions/venue-console.ts` (`"use server"`), one wrapper like `withGuestListWrite`, in this order: demo refusal (`preview`); flag guard; `getCurrentUser()`; validate input by hand (`normalisePlanLabel`, `MAX_PLANS_PER_REQUEST`, `validRequestId`); membership proof; `checkAttemptLimit` keyed on the organisation; one immediate transaction that re-proves with `tx`, checks standing, issues, writes plan rows and the event; `revalidatePath`; typed result. Resolve the result-key collision in 4e first.
9. Issue and withdraw through `executeVenueIssuance` in process. Never import `signIssuanceRequest`. Settle how the plan row and event share its transaction (section 13, first question) before writing this step.
10. Route: add `VENUE_..._APP_PATH` and label constants to `src/lib/product-urls.ts`; add `src/app/app/<segment>/page.tsx` with `export const dynamic = "force-dynamic"`, `await requireAppAccessTasks()`, the flag gate (`notFound()` or `redirect`), then the loader; pass `sample = isDemoMode()`. Add the path to `STATIC_APP_PATHS` (`app-return.ts:8-14`). Update `docs/SUITE_URL_AND_NAMING_CONTRACT.md` and the Studio decision record in the same release.
11. Sidebar entry in `src/components/shell/shell-nav.ts`, shown only when `entryVisible` and the viewer is venue staff; update `shell-nav.test.ts`.
12. Staff invitations: own table and own action file. Mirror `settings.ts` mechanics (verified Clerk primary email equals the invite email L788-805; burn with a conditional update in the same immediate transaction as the member insert and the event L830-902; reuse a live invite; one-hour resend cooldown; 7-day expiry; no address in the event payload) but store a token hash, not the token. On accept, make sure the user is provisioned so the layout gate passes (2b).
13. HQ side: `src/app/api/internal/venue-directory/route.ts` in the 5b shape, own secret and key epoch, off by default, with secrets distinct from the issuance and usage secrets (5c precedent).
14. Tests, matching existing practice: behavioural tests on `freshMemoryDb()` (`src/server/db/memory-test-db`, used in `venue-never-a-collaborator.test.ts:26, 107`) for cross-venue isolation, role refusals, last-owner, replay with the same request key, and flag-off; structural tests that console actions never take an organisation id from input and never import the signer. Keep `flags.test.ts:47-78` green.
15. Checks before any claim: `corepack pnpm typecheck`, `lint`, `test`, `build`, `db:contract`, `first-contact:language`, plus a rendered browser check in review mode for each `REVIEW_STATES` entry.

---

## 13. Not verified, or not decidable from code

1. Whether a drizzle transaction handle satisfies `VenueIssuanceDb` (`LibSQLDatabase<typeof schema>`) and how a nested `.transaction(..., { behavior: "immediate" })` behaves on libSQL. This decides whether plan row, event and issuance can commit atomically without changing `store.ts`. `store.ts` is also covered by the "imports nothing from authentication" test, so any refactor there must stay session-free.
2. Whether one user can belong to more than one organisation, and if so how the active one is chosen without client input. ADR text read does not settle it.
3. The per-venue rate-limit numbers, and whether `checkAttemptLimit` failing closed in production (no Redis) is the wanted behaviour for issuance.
4. The route segment and label for the console, and whether the Studio decision record for the naming contract exists.
5. Whether venue staff are meant to see the full app shell (sidebar, projects) or a reduced one. Every `/app` route gets the full shell and a provisioned personal workspace today.
6. Whether `requireAppAccessTasks` should accept an organisation membership directly.
7. How a review state is selected in the URL.
8. Whether `VENUE_FORBIDDEN_KEY_PATTERN` is meant to apply to the whole action result or only its payload.
9. Email sending for plans (`@/server/email`: `emailConfigured`, `sendEmail`) was seen only through its use in `settings.ts`; its signature, the `dev-no-resend` sentinel and its review-mode behaviour were not read in this area.
10. Not read: `docs/COLLABORATION_LOOP.md` (required reading before invitations), `src/server/tenant-scope.test.mjs` in full, `src/lib/suite-contracts.v1.json`, `src/lib/access-allowlist.ts` beyond its exports, `src/server/db/memory-test-db.ts`, `src/server/db/comp-redemption.ts`, the sidebar code that applies `requiresMessages`, `drizzle/MIGRATIONS.md`, `DEPLOY.md`.
11. The test suite was not run (a long run was in progress in that checkout). No statement here is a passing check.
