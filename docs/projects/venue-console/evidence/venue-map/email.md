# Venue console map: transactional email and invitations

Checkout read: the App's `feat-venue-console` checkout (branch `feat/venue-console`), read-only, on 2 December 2026. Every path below is relative to that checkout unless it is absolute. Line numbers are from that revision. Nothing here was run: no test, build or server. (Proof-folder copy: local absolute paths were rewritten as checkout names, and the example address quoted from `src/server/operational-log.ts:57` is written at `glenmara.example`; nothing else changed.)

Decision in force: ADR-009 Option 1 (the App owns organisations, members and plans; the console issues in process). ADR path: `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout.

Sections marked **Proposal** are recommendations, not existing code.

---

## 0. The short version

- One email wrapper exists: `sendEmail` in `src/server/email.ts`. Provider is Resend. Templates are plain string functions in the same file. There is no template directory, no React Email, no outbox table and no provider webhook.
- `sendEmail` never throws, and with no API key it returns `{ ok: true, id: "dev-no-resend" }`. `ok` alone is never proof of a send. The practised rule is: sent only when `ok && id && id !== "dev-no-resend"`.
- "Not configured" is detected with `emailConfigured` before calling `sendEmail`, and the caller returns a link for manual handover instead.
- The project invitation flow (`src/server/actions/settings.ts:482-1045`, route `src/app/invite/[token]/`) is the pattern for staff invitations, with one hard difference: it stores the token in plaintext as the primary key and lists it back to owners. ADR-009 line 62 forbids that for `organisation_invitations`. Use the hashed-token helpers in `src/server/share-token.ts`.
- No email in the App or in Studio carries a venue code or a redeem link to a couple today. The one code-carrying template, `studentCodeEmailHtml`, has no caller.
- Redeem link format: `<app origin>/redeem/<encodeURIComponent(code)>`, route `src/app/redeem/[code]/page.tsx`.
- Redaction lives in two files: `src/lib/sentry-scrub.ts` (Sentry) and `src/server/operational-log.ts` (logs). Neither recognises a bare `VENUE-XXXXX-XXXXX` string. The code is protected only when it sits under a key named `code` or in a literal `/redeem/<x>` path.
- None of the ADR tables exist yet. A grep for `organisation_(invitations|plans|members|events)` across `src` and `drizzle` finds nothing. `src/lib/venue-console/` holds only `flags.ts`, `model.ts`, `review-fixture.ts` and their tests.

---

## 1. Sending email

### 1.1 The wrapper

`src/server/email.ts`

| Lines | Symbol | Notes |
|---|---|---|
| 1 | `import "server-only"` | Server only. Tests must stub `server-only`. |
| 7 | `const KEY = process.env.RESEND_API_KEY` | Read once at module load. |
| 8 | `const FROM = process.env.RESEND_FROM ?? \`Signal Tasks <${CONTACT_EMAIL}>\`` | One sender for every email. No per-email `from`, no `reply_to`. |
| 9 | `const BCC_DEV = process.env.RESEND_BCC_DEV` | When set, every send is blind-copied (line 59). |
| 11 | `export const resend: Resend \| null` | `null` without a key. |
| 12 | `export const emailConfigured = Boolean(KEY)` | The "is email available" check. |
| 14-22 | `type SendArgs = { to: string; subject: string; html: string; text?: string }` | Not exported. One recipient, no attachments, no headers, no tags. |
| 35-71 | `export async function sendEmail(args: SendArgs): Promise<{ ok: boolean; id?: string; error?: string }>` | The only send entry point. |

Behaviour of `sendEmail`, exactly:

1. No key and `NODE_ENV === "development"` (39-47): `console.warn("[email] not configured, would have sent:", { to, subject, preview })`, where `preview` is the first 120 characters of `text` or `html`. Then returns `{ ok: true, id: "dev-no-resend" }` (53).
2. No key anywhere else (48-52): `opLog("error", "email", "RESEND_API_KEY is unset; send skipped", { recipient: redactEmail(args.to) })`, then the same `{ ok: true, id: "dev-no-resend" }`.
3. With a key (56-63): `resend.emails.send({ from: FROM, to, bcc: BCC_DEV ? [BCC_DEV] : undefined, subject, html, text })`.
4. Provider error (64-66): `{ ok: false, error: res.error.message }`.
5. Success (67): `{ ok: true, id: res.data?.id }`. `id` can be undefined.
6. Thrown (68-70): `{ ok: false, error: (e as Error).message }`.

It never throws and never retries.

### 1.2 Configuration

- `package.json:169` `resend` `^6.12.2`.
- `src/env.ts:27` lists `RESEND_API_KEY` in `RECOMMENDED_IN_PRODUCTION`: a boot warning, not a fatal error.
- `src/app/api/health/digest/route.ts:23` reports `resend: Boolean(process.env.RESEND_API_KEY)`.
- `DEPLOY.md:52-54` documents `RESEND_API_KEY` and `RESEND_FROM`; `DEPLOY.md:185` documents `RESEND_BCC_DEV`.
- No Resend webhook exists. `src/app/api/webhooks/` holds only `clerk/route.ts` and `stripe/route.ts`. Bounces and complaints are not received.

### 1.3 Existing callers (the full set)

| Caller | Lines | What it shows |
|---|---|---|
| `src/server/actions/settings.ts` | 34, 626-649 | Project invite. Checks `emailConfigured` first; requires a real provider id. The best model. |
| `src/server/actions/share.ts` | 33, 353-363 | Share link email. Returns `result.error` to the caller. |
| `src/server/actions/nudge.ts` | 17, 253, 265-272 | Fire and forget; `console.warn("[nudge] email send failed", err)`. Not a model to copy. |
| `src/app/api/cron/digest/route.ts` | 140, 186 | Digest; reports through `pingStudio` (171-181). |
| `src/modules/timeline/server/guest-http.ts` | 34-37 | Timeline guest email, with a readiness gate. |
| `src/modules/timeline/server/guest-notifications.ts` | 163-272 | The only durable send state machine in the repo. |

---

## 2. Templates

Where they live: all in `src/server/email.ts`, as exported functions that return an HTML string built with a template literal and inline styles.

| Lines | Signature |
|---|---|
| 80-112 | `inviteEmailHtml(input: { workspaceName: string; inviterName: string; acceptUrl: string; expiresLabel: string }): string` |
| 119-159 | `digestEmailHtml(digest, recipientName)` |
| 162-176 | `studentCodeEmailHtml(code: string, redeemUrl: string): string` — no caller in `src` |
| 179-194 | `shareLinkEmailHtml(workspaceName: string, url: string, fromName: string): string` |
| 196-206 | `function escapeHtml(s: string): string` — private, escapes `& < > " '` |

Conventions as practised:

- Every interpolated value passes through `escapeHtml`, including URLs in `href` in the two newer templates (`email.ts:172`, `email.ts:191`). The invite template interpolates `acceptUrl` raw at line 101; do not copy that.
- A plain-text part is passed by the caller, not built by the template: `text: \`${inviterName} added you to ${workspaceName}. Accept the invite: ${acceptUrl}\`` (`settings.ts:644`).
- Subjects are built at the call site: `` `${inviterName} added you to ${workspaceName} on Tasks` `` (`settings.ts:642`).
- Two templates live outside the file, each with its own copy of `escapeHtml`: `nudgeEmailHtml` (`src/server/actions/nudge.ts:44-73`, helper at 31-41) and the Timeline guest emails (`src/modules/timeline/server/guest-http.ts:37`, `guest-notifications.ts:163-177`).
- `studentCodeEmailHtml` is the only existing layout that shows a code in a monospace box above a single link (`email.ts:170-172`). Its copy is student copy and cannot be reused as is.

The existing copy says "Tasks", "workspace", "Three editing guests on Free" (`email.ts:96-99`). None of that is venue language.

**Proposal.** Add two functions beside the others, using the private `escapeHtml`:

```ts
export function venuePlanEmailHtml(input: { venueName: string; label: string; redeemUrl: string; code?: string }): string
export function venueStaffInviteEmailHtml(input: { venueName: string; inviterName: string; role: "owner" | "coordinator" | "viewer"; acceptUrl: string; expiresLabel: string }): string
```

`label` is meant for the email: `src/lib/venue-console/model.ts:135-136` says the label "is shown back to the venue and put in the email to the couple". `normalisePlanLabel` (`model.ts:138-143`) rejects `<`, `>` and control characters but not `&` or quotes, so it still needs `escapeHtml`.

---

## 3. "Not configured" and delivery confirmation

Three conventions, all practised:

**3.1 Check before sending.** `settings.ts:623-629`:

```ts
// The invite is durable and email-bound even without a mail provider. Do not
// call sendEmail's legacy no-key success shim or record delivery evidence.
const acceptUrl = `${siteUrl()}/invite/${encodeURIComponent(token)}`;
if (!emailConfigured) {
  revalidatePath("/app/settings");
  return { ok: true, email: trimmed, sent: false, reason: "email-unavailable", acceptUrl };
}
```

**3.2 Only a real provider id counts.** `settings.ts:646`:

```ts
if (!result.ok || !result.id || result.id === "dev-no-resend") {
```

leads to `reason: "delivery-unconfirmed"`.

**3.3 The transport gate with port injection.** `src/modules/timeline/server/guest-notifications.ts:179-191`:

```ts
/** Required real transport gate: the existing no-key dev shim is never a successful delivery. */
export async function createGuestNotificationTransport(port?: {
  emailConfigured: boolean; resend: unknown | null;
  sendEmail(input: GuestNotificationMessage): Promise<{ ok: boolean; id?: string }>;
}): Promise<GuestNotificationTransport> {
  const email = port ?? await import("@/server/email");
  const configured = email.emailConfigured && email.resend !== null;
  return { configured, async send(input) {
    if (!configured) return { state: "failed" };
    const result = await email.sendEmail(input);
    return result.ok && result.id && result.id !== "dev-no-resend" ? { state: "sent", providerMessageId: result.id } : { state: "unknown" };
  } };
}
```

Note the mapping: a provider rejection (`ok: false`) also becomes `unknown` here, not `failed`.

The console already has a place for the not-configured state: `VenueConsoleView.emailAvailable` (`src/lib/venue-console/review-fixture.ts:39-40`, "False when email cannot be sent. A plan can still be made as a code and link.").

Timeline's wider readiness gate, for reference (`guest-http.ts:35`): `!isDemoMode() && emailConfigured && Boolean(process.env.CRON_SECRET) && guestSigningAvailable(...) && (NODE_ENV !== 'production' || isRedisConfigured())`.

---

## 4. How outcomes are recorded today

There is no central email log. Each flow records its own way:

| Flow | Record | Where |
|---|---|---|
| Project invite | `pending_invites.last_sent_at` plus a `workspace_events` row `{ kind: "inviteSent", payload: { role } }`, written in one immediate transaction only after a confirmed send | `settings.ts:654-682` |
| Project invite, audit write fails after the provider accepted | Re-proves owner access and invite liveness; returns `delivery-unconfirmed` (with the link only when the invite is proved live) or `invite-no-longer-active` | `settings.ts:683-714` |
| Nudge | Nothing durable; `console.warn` | `nudge.ts:265-272` |
| Share | Error string returned to the caller | `share.ts:363` |
| Digest | `pingStudio` | `src/app/api/cron/digest/route.ts:171-181` |
| Timeline guest delivery | Durable row: `status` (`pending`, `sending`, `sent`, `failed`, `unknown`, `suppressed`), `attemptId`, `claimedAt`, `providerMessageId`, `sentAt`, `failedAt`, `lastErrorCode` (`provider_rejected`, `delivery_unconfirmed`, `interrupted_claim`, `dispatch_unconfirmed`, `recipient_unavailable`). "Claim commits before any physical send. Sending/unknown rows are never automatically retried." | `guest-notifications.ts:193-272` |

What the venue model already expects (`src/lib/venue-console/model.ts`):

- `PlanSendState = "none" | "sent" | "failed"` (92), from "the plan's own row".
- `deriveVenuePlanState({ capacity, send })` (100-106): capacity wins; `failed` gives `send_failed`, `sent` gives `sent`, otherwise `ready`.
- `RESEND_COOLDOWN_MS = 60 * 60 * 1000` (113) and `resendAvailableAtMs({ state, delivery, lastSentAtMs })` (121-128): a failed send can be retried at once; a sent one waits out the cooldown; `delivery: "code"` returns null.
- Event kinds `plan_sent`, `plan_resent`, `plan_send_failed` carry no payload at all; `staff_invited` and `staff_joined` carry `["role"]` only (`model.ts:267-300`), enforced by `safeVenueEventPayload(kind, payload)` (309-319).

ADR-009 line 63 gives `organisation_plans` "delivery (`email` or `code`), the address the venue typed, send state and times" and forbids "the code, its fingerprint, the redeeming user, the project, anything inside a plan". Line 64 forbids "an address, a code, a fingerprint" in `organisation_events`.

**Proposal: send columns on `organisation_plans`**, modelled on the Timeline delivery row:

| Column | Purpose |
|---|---|
| `delivery` | `email` or `code` |
| `recipient_email` | the address the venue typed, lower-cased; null for `code` |
| `send_state` | `none`, `sending`, `sent`, `failed`, `unknown` |
| `send_attempt_id` | random id written at claim; the settle update matches on it |
| `send_claimed_at` | integer ms |
| `last_sent_at` | integer ms; feeds `resendAvailableAtMs` |
| `send_failed_at` | integer ms |
| `provider_message_id` | Resend id |
| `last_error_code` | fixed enum, never the provider's message text |

Map the stored state to the three-value `PlanSendState` for the view. `sending` and `unknown` have no slot in the model today; see open questions.

Units trap to avoid repeating: `pending_invites.last_sent_at` is documented as epoch seconds (`src/server/db/schema.ts:1871-1873`) but the action writes and compares milliseconds (`settings.ts:574, 598, 660`), while `workspace_events.created_at` is seconds (`settings.ts:678`). Pick one unit per column and say so in the column name or comment.

---

## 5. How tests fake email

Four patterns are in use. None of them touches the network.

**5.1 Module redirect (the invite-arrival harness).** `src/test/register-invite-arrival.mjs:23` installs a Node `registerHooks` resolve hook that redirects any module resolving to `/src/server/(db/index|auth|email).(ts|js)` to `src/test/invite-arrival-boundaries.cjs`. Lines 8-21 also stub `server-only`, `@clerk/nextjs/server`, `@clerk/nextjs`, `next/headers` and `next/cache`.

`src/test/invite-arrival-boundaries.cjs:25-35`:

```js
exports.sendEmail = async args => {
  if (!fixture().mailEnabled) throw Error("Email must not be sent");
  fixture().mailCalls.push(args);
  await fixture().onMailSend?.();
  return { ok: true, id: "fixture-provider-accepted" };
};
```

`inviteEmailHtml` throws "Email must not be composed" when mail is off, and `emailConfigured` is a getter over `fixture().mailEnabled`. The fixture is `globalThis.__inviteArrival`. `onMailSend` lets a test change state at the moment the provider is called (revocation during send, lost permission).

Run by `package.json:74`: `"test:invite-arrival": "node --import tsx --test src/server/invite-arrival.test.ts src/lib/auth/invite-intent.test.ts"`, which `pretest` runs (`package.json:56`).

**5.2 vm loader with a boundary map.** `src/server/actions/nudge.test.ts:58-69`: `"@/server/email": { emailConfigured: true, sendEmail: async (message) => { sent.push(message); } }`.

**5.3 Seeded module.** `src/server/projects/service-lifecycle.test.ts:190-193`: `seed("@/server/email", { sendEmail: async () => ({ ok: true }), inviteEmailHtml: () => "" })`.

**5.4 Port injection.** `src/modules/timeline/server/guest-notifications.test.ts:42-49` passes a fake port to `createGuestNotificationTransport`, including a case that proves `"dev-no-resend"` is not a delivery.

Test databases: `src/server/db/memory-test-db.ts:27` `freshMemoryDb()` and `:75` `freshFileDb()` apply every `drizzle/NNNN_*.sql` named `>= "0014_"`, with foreign keys off. The newest migration is `drizzle/0047_conversation_chat_attachments.sql`, so a new `0048_*.sql` is picked up without registration.

Test registration: `package.json:57` `"test": "node scripts/run-app-tests.mjs"` runs the stages in `scripts/app-test-stages.json`, which already lists `operational-log-contract`, `invitation-code-security`, `sentry-scrub`, `operational-log.test`, `invite-lifecycle-contract`, `venue-console`, `nudge.test` and `guest-notifications`. A new test file must be added to a stage there or it does not run.

**Proposal.** For the plan email, inject the transport (5.4) so the send, the "not configured" case and the shim case are each one small test. For staff invitations, copy the invite-arrival harness (5.1): it is the only pattern that runs the real action against real Drizzle queries.

---

## 6. The project invitation flow, end to end

`docs/COLLABORATION_LOOP.md` is product guidance only (role defaults 72-78, "Avoid: complex permissions" 52-57, acceptance test 88-90). It has no token, expiry or email mechanics. The mechanics are all in code.

### 6.1 Storage

`src/server/db/schema.ts:1852-1878` `pendingInvites` (migration `drizzle/0019_invites_and_workspace_events.sql`):

- `token` text primary key. The token is stored in plaintext.
- `workspaceId` (FK, cascade), `email`, `invitedByUserId`, `role` default `member`, `createdAt`, `expiresAt`, `lastSentAt` integer, `acceptedAt`, `acceptedByUserId`.

`src/server/db/schema.ts:1889-1905` `workspaceEvents`: `id`, `workspaceId`, `userId`, `kind`, `payload` text default `'{}'` ("No PII in the payload (email addresses excluded)"), `createdAt` integer epoch seconds, index on `(workspaceId, createdAt)`.

### 6.2 Constants

`src/server/actions/settings.ts:482-489`:

```ts
const INVITE_EXPIRY_DAYS = 7;
const INVITE_RESEND_COOLDOWN_MS = 60 * 60 * 1000;
const FALLBACK_BASE = "http://localhost:3001";
function siteUrl(): string { return process.env.NEXT_PUBLIC_SITE_URL ?? FALLBACK_BASE; }
```

### 6.3 Create and send

`inviteMemberByEmailAction(email: string, inviteRole?: "member" | "owner", projectId?: string)` — `settings.ts:509-718`. Returns `{ ok: true; email: string; sent: boolean; reason?: "already-member" | "cooldown" | "email-unavailable" | "delivery-unconfirmed" | "invite-no-longer-active"; acceptUrl?: string }`.

1. Normalise: `email.trim().toLowerCase()`, test `/^[^@\s]+@[^@\s]+\.[^@\s]+$/`, throw "That doesn’t look like an email." (520-523).
2. Clamp the role on the server (526-527).
3. Prove `manageProject` with `provedSettingsProject` (532-536; helper at 131-147).
4. Member cap `canAddMember` (537-541).
5. Already a member: return `{ sent: false, reason: "already-member" }`, no email (545-558).
6. Look up the invite for workspace + email (574-588).
7. Live invite: if `now - lastSentAt < INVITE_RESEND_COOLDOWN_MS` return `reason: "cooldown"`; otherwise reuse the same token and expiry (593-603).
8. Otherwise mint a token and insert, inside `db.transaction(..., { behavior: "immediate" })` with `assertProjectNotDeleting` (604-621).
9. Build `acceptUrl` (625). Not configured: return the link, `reason: "email-unavailable"` (626-629).
10. Compose and send (630-645). Unconfirmed: return the link, `reason: "delivery-unconfirmed"` (646-649).
11. Evidence transaction (654-682): conditional update of `lastSentAt` that re-checks token, workspace, email, `acceptedAt IS NULL`, `expiresAt > now`, with `.returning()`; throws when not exactly one row; then inserts the `inviteSent` event.
12. If that transaction fails (683-714): re-prove owner access and invite liveness before returning any link.

Token: `mintInviteToken()` (`settings.ts:724-733`), 32 bytes from `globalThis.crypto.getRandomValues`, base64url without padding, 256 bits. Event id: `mintEventId()` (736-740), 12 random bytes as hex. Both are private to the file.

### 6.4 Resend

There is no resend action. The UI calls `inviteMemberByEmailAction` again (`src/components/app/settings/sections/members.tsx:160, 227`) and handles the reasons at 169-188 and 232-264. A resend reuses the same token, which is possible only because the token is stored in plaintext.

### 6.5 List and revoke

- `listPendingInvitesAction(projectId?: string): Promise<PendingInviteRead[]>` (`settings.ts:961-1002`). `manageProject` only; a refused read returns `[]`. `PendingInviteRead` (951-959) includes `token`, so the owner can copy the link at any time.
- `revokePendingInviteAction(token: string, projectId?: string): Promise<{ ok: true; token: string }>` (`settings.ts:1009-1045`). Sets `expiresAt = new Date()` and keeps the row ("stays as an audit trail"). Throws "That invite was already accepted or has been revoked." on zero rows. The `WHERE` is token + workspace only; it does not test `acceptedAt`. Revocation writes no `workspace_events` row.
- UI call for revoke: `members.tsx:212`.

### 6.6 Acceptance

`acceptInviteAction(token: string): Promise<{ ok: true; workspaceId: ProjectId; workspaceSlug: string; workspaceName: string; redirectTo: string }>` — `settings.ts:755-943`.

1. Load the row by plaintext token (763-773). Errors: "This invite link doesn’t exist." / "This invite has already been accepted." / "This invite has expired. Ask the owner for a fresh one." (775-783).
2. Identity is Clerk's verified primary email, not the local mirror (788-805): `clerkCurrentUser()`, find `primaryEmailAddressId`, require `verification.status === "verified"`, compare lower-cased to the invite's address.
3. Re-check the cap (809-813).
4. One immediate transaction (830-902):
   - `assertProjectNotDeleting`, project not archived (832-836).
   - Burn the token with a conditional update on token, workspace, email, role, `acceptedAt IS NULL`, `expiresAt > now`, `.returning()`; zero rows throws (840-856).
   - Update the `users.email` mirror (862-865).
   - `INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role)` with the invite's role (869-872).
   - Read the membership back (874-877).
   - Prepare the Drive grant intent (884-888).
   - Insert `inviteAccepted` event `{ userId, role }` (891-898).
5. After commit: Drive grant execution (907-918), active-project cookies (925-933), `revalidatePath("/app", "layout")` (935).

### 6.7 The route

- `src/app/invite/[token]/page.tsx`: `export const dynamic = "force-dynamic"` (17). `params: Promise<{ token: string }>` (95-100). `loadInvitePreview` (40-93) with demo tokens `review-valid`, `review-expired`, `review-accepted` (41-54). The GET only previews; it never consumes. It uses `clerkCurrentUser()` and a read-only `users` lookup because "The shared auth helper provisions on read" (104-109). The invited address is shown only when the signed-in verified address matches (229-237). Wrong account: `SignOutButton redirectUrl={inviteAuthUrl("sign-in", \`/invite/${token}\`)}` (274). Signed out: a link to `inviteAuthUrl("sign-in", ...)` (283). Demo mode shows a disabled button (248-260).
- `src/app/invite/[token]/accept-button.tsx`: client island; calls `acceptInviteAction(token)` then `router.replace(result.redirectTo)`.
- `src/app/invite/[token]/layout.tsx`: wraps in `ClerkRuntimeProvider` unless `isDemoMode()`.
- `src/lib/auth/invite-intent.ts`: `inviteReturnPath(value)` accepts only `/^\/invite\/([A-Za-z0-9_-]{1,128})\/?$/` (line 4); `inviteAuthUrl(mode: "sign-in" | "sign-up", invitePath)` (8-12).
- `src/lib/auth/app-return.ts`: `appAuthReturnPath` allows a fixed set of `/app...` paths and query keys (8-56); `signInUrlForAppReturn` (58-61); `signInRedirectProps` (64-77) gives invite paths `forceRedirectUrl`, `signUpForceRedirectUrl` and `signUpUrl`, and falls back to `/app` for anything it rejects.
- Consumers: `src/app/sign-in/[[...sign-in]]/page.tsx:22-44`, `src/app/sign-up/[[...sign-up]]/page.tsx:24-98`.
- `src/proxy.ts` (Next 16 renamed middleware to proxy; see `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:11`): `isPublicRoute` includes `"/redeem/(.*)"` (162) and `"/invite/(.*)"` (163); `config.matcher` includes `"/redeem/:path*"` (309) and `"/invite/:path*"` (310). Matcher values must be constants (`proxy.md:134-136`). Non-public routes call `auth.protect({ unauthenticatedUrl: signInUrlForAppReturn(pathname + search) })` (232-236). Demo mode bypasses (201, 280).
- `src/app/robots.ts:45-46` disallows `/redeem` and `/invite`.

### 6.8 Erasure

`src/server/account-erasure.ts:938-940` deletes the invites of an erased workspace; `988-993` deletes invites the erased user minted or accepted.

### 6.9 Tests

- `src/server/invite-arrival.test.ts` (real action, real queries, disposable file DB under `work/`): no mail provider (107-139); provider accepted then audit rollback (141-170); provider accepted after revocation returns no link (172-191); lost owner permission (193-214); failed re-proof stays uncertain (216-240); accept sets cookies and destination (242-266); wrong account, unverified, signed out (293-309); revoked at the boundary (311-316); revocation during identity resolution (318-324); archived project (326-330); replay after removal (332-341); audit failure rolls back membership and token together (343-348); concurrent accept (350-358); existing membership keeps its role (360-365); page GET (387-442); sign-in and sign-up intent, rejected redirects (444-476); client button (478-498); member cap (508-515); orphaned invite (517-524).
- `src/server/invite-lifecycle-contract.test.ts`: eight SQL invariants over `freshMemoryDb` (expired, accepted, revoked, double accept, role, events with no address in the payload, cooldown, existing member).
- `src/lib/auth/invite-intent.test.ts`.
- `src/server/tasks-security-regression.test.mjs:833-895`: source-order guards (email check and cap check before the membership insert; `db.transaction(` before the token burn; burn before insert; role read from the invite; `inviteSent` and `inviteAccepted` present; `payload.*trimmed` absent). `assertDemoGuardBefore(source, name, boundary)` (148-158) requires `isDemoMode()` before listed boundaries for registered actions (examples at 458 and 499-501).

---

## 7. Organisation (venue staff) invitation: reuse and differ

### 7.1 Reuse as is

| What | Where | How |
|---|---|---|
| `sendEmail`, `emailConfigured` | `src/server/email.ts:35, 12` | Same wrapper; check `emailConfigured` first. |
| The result shape `sent` + `reason` | `settings.ts:513-519` | Keep `already-member`, `cooldown`, `email-unavailable`, `delivery-unconfirmed`. |
| Real-id rule | `settings.ts:646` | `ok && id && id !== "dev-no-resend"`. |
| Address normalisation | `settings.ts:520-521` | Lower-case, same regex. |
| Server-side role clamp | `settings.ts:526-527` | Clamp to `VENUE_ROLES` (`model.ts:17`). |
| One-hour cooldown | `model.ts:113` `RESEND_COOLDOWN_MS` | Already defined for the console; do not add a second constant. |
| Seven-day expiry | `settings.ts:482` | Same convention. |
| Revoke by expiring, keep the row | `settings.ts:1027-1036` | `expires_at = now`. |
| Identity = Clerk verified primary email | `settings.ts:788-805` | Copy exactly. |
| Atomic burn + membership + event | `settings.ts:830-902` | Conditional `UPDATE ... RETURNING` inside one immediate transaction. |
| Evidence only after a confirmed send, with liveness re-check | `settings.ts:654-682` | Same shape, writing `organisation_events`. |
| GET previews, POST consumes | `src/app/invite/[token]/page.tsx:40-93, 229-237` | Same page structure; hide the invited address until it matches. |
| Sign-in and sign-up return | `src/lib/auth/invite-intent.ts`, `src/lib/auth/app-return.ts:64-77` | Same mechanism, new allowlisted path. |
| Test harness | `src/test/register-invite-arrival.mjs`, `src/test/invite-arrival-boundaries.cjs` | Copy for the organisation flow. |
| Hashed token helpers | `src/server/share-token.ts` | See 7.3. |

### 7.2 Must differ

1. **Token at rest.** ADR-009 line 62: `organisation_invitations` holds "organisation, address, role, hashed token, expiry" and never "a plaintext token". The project flow stores it in plaintext and lists it (`schema.ts:1852`, `settings.ts:951-959`). Store only the hash.
2. **No listing or copying of links.** With only a hash stored, the link exists once, at mint. The list read returns address, role, sent date and inviter, which is exactly the fixture shape `invitations: ReadonlyArray<Readonly<{ email: string; role: VenueRole; sentOn: string; by: string }>>` (`review-fixture.ts:53`).
3. **Resend rotates.** A resend cannot reuse the old link. Mint a new secret, replace the hash, and the earlier emailed link stops working. Revoke and list address the row by its id, not by token.
4. **Membership target.** `organisation_members` with `owner` / `coordinator` / `viewer`, never `workspace_members`. `src/server/venue-never-a-collaborator.test.ts` pins that a venue role is not project membership (`model.ts:38-40`).
5. **Venue from the session.** No `projectId` parameter, no active-project cookie writes, no `provedSettingsProject`. Authorise with `venueRoleCan(role, "staff.manage")` (`model.ts:50-52`).
6. **Audit.** `organisation_events` through `safeVenueEventPayload`, kinds `staff_invited` and `staff_joined`, payload `{ role }` only. The value must match `/^[a-z_]{1,24}$/` (`model.ts:302`) or it is dropped silently.
7. **Last-owner rule.** `wouldLeaveNoOwner` (`model.ts:60-68`) runs "in the member service, inside the write's transaction, and deliberately not as a database trigger" so erasure is never blocked.
8. **No member cap, no Drive grant intent.** Drop `canAddMember` and `prepareCurrentMemberDriveGrantIntent`.
9. **Gate.** Every write checks `resolveVenueConsoleGate().writesAllowed` (`src/lib/venue-console/flags.ts:46-51`), plus `isDemoMode()` before any boundary.
10. **First owner.** The first owner invitation has no inviting session. Where it originates is not decided in code I read; see open questions.
11. **Copy.** Venue language, not "Tasks" or "workspace".
12. **Routing.** A new path needs an entry in `isPublicRoute` and `config.matcher` in `src/proxy.ts`, a return-path allowlist entry (the regex at `invite-intent.ts:4` matches only `/invite/<token>`), and a `robots.ts` disallow.
13. **Erasure.** Add `organisation_invitations` to `src/server/account-erasure.ts` beside the `pending_invites` deletes (938-940, 988-993). Events survive without naming the person.

### 7.3 The hashed-token helpers

`src/server/share-token.ts`:

| Lines | Export |
|---|---|
| 72-74 | `generateShareSecret(): string` — `randomBytes(32).toString("base64url")`, 43 characters |
| 77-79 | `generateSharePublicId()` — `sl_` + 24 hex |
| 82-84 | `isShareSecretShape(value)` — `/^[A-Za-z0-9_-]{43}$/` |
| 90-92 | `isResolvableShareToken` |
| 104-109 | `hashShareToken(secret): string` — sha256 hex; throws `TypeError` on a bad shape |
| 119-122 | `shareHashesEqual(left, right)` — constant time |

Lookup precedent: `src/server/actions/share.ts:286-305` resolves a secret by `tokenHash`. A second precedent with expiry and send state: `src/modules/timeline/server/guest-services.ts` (`guestDigest` 16, `tokenShape` 17, mint 23, confirmation hash + 24 hour expiry + state `sending` written before the send 40-43, one-hour cooldown 37, settle 46).

A 43-character base64url secret fits the existing `inviteReturnPath` character class and length limit, should the route be nested under `/invite`.

---

## 8. Redeem link, route and code format

### 8.1 Link format

`<app origin>/redeem/<encodeURIComponent(code)>`. Evidence:

- `src/lib/venue-console/review-fixture.ts:186`: `` link: `https://app.signalstudio.ie/redeem/${code}` ``.
- `src/lib/venue-console/review-fixture.test.ts:87` asserts `/^https:\/\/app\.signalstudio\.ie\/redeem\/VENUE-/`.
- `src/server/venue-issuance/composition.test.cjs:159` asserts `"https://app.example.invalid/redeem/" + encodeURIComponent(code)`.
- Studio, ref `origin/release/january-2027`, `src/lib/venue-fulfilment/store.ts:214`: `redeemUrl: new URL("/redeem/" + encodeURIComponent(row.code), appOrigin).href` (read with `git show` in the Studio worktree).

Origin: use `APP_ORIGIN` (`src/lib/product-urls.ts:12-15`, `NEXT_PUBLIC_APP_URL ?? suiteContracts.origins.app`). Project invites and share links use a different variable, `NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001"` (`settings.ts:487-489`, `share.ts:342-343`); nudge uses `APP_ORIGIN` (`nudge.ts:257`). The two can disagree in a misconfigured environment.

### 8.2 The code

- Shape: `/^VENUE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/` (`src/lib/venue-issuance/protocol.ts:89`).
- `src/lib/comp-code.ts`: `CODE_ALPHABET` (22), `CODE_BODY_LENGTH = 10` (25), `MINIMUM_CODE_ENTROPY_BITS = 48` (34), `generateCompCode(prefix: string): string` (55-76), `isCurrentCompCodeShape` (86-92).
- `venueCodeFingerprint(code)` at `protocol.ts:33`.
- Storage: `comp_codes.code` is the plaintext primary key (`src/server/db/schema.ts:950-961`). A grant stores `notes = \`comp:${code}\`` (`src/server/db/comp-redemption.ts:74`).

### 8.3 Reading the code for a plan (send or handover)

The plan row never holds the code (ADR-009 line 63). It holds the issuance id and the licence code id. To get the code:

1. `readManifest(reader, issuanceId): Promise<IssuanceManifest>` — `src/server/venue-issuance/canonical.ts:39-48`.
2. `manifest.codes.find(item => item.licenseCodeId === id)`.
3. `readCode(reader, manifest, expected)` — `canonical.ts:49-55`; returns the `comp_codes` row, so `row.code` is the plaintext code. It throws `VenueIssuanceError("conflict")` on any integrity mismatch.
4. `readback(reader, manifest, now): Promise<IssuanceReadback>` — `canonical.ts:56-83` — gives each code's `state`: `available`, `claimed` or `withdrawn`.

`VenueIssuanceDb` is `LibSQLDatabase<typeof schema>` (`canonical.ts:11`). `executeVenueIssuance(database, raw, environment, now = Date.now()): Promise<IssuanceReadback>` is at `src/server/venue-issuance/store.ts:13`; the codes arrive in the command (`store.ts:26-31`), so the caller mints them.

Direction of imports: `src/lib/venue-console/flags.test.ts:47-66` fails if any redemption or issuance source mentions `VENUE_CONSOLE_ENABLED` or imports from `venue-console`. The console may import from `venue-issuance`; never the reverse. Lines 69-78 also fail if the issuance route, handler or store reach for a session.

### 8.4 The route

`src/app/redeem/[code]/page.tsx`:

- `force-dynamic`.
- Signed out: `redirect(\`/sign-up?redirect_url=${encodeURIComponent(\`/redeem/${encodeURIComponent(code)}\`)}\`)` (46-50). The code now sits in a second URL, percent-encoded, in a query string.
- Signed in: `redeemCompCodeAction(code)` runs during the GET render (52-54). `COMP-REDEMPTION-SECURITY-REVIEW.md:64` records this: "/redeem/[code] page still invokes redemption during server rendering."
- Renders `<RedeemResultCard code={code.toUpperCase()} result={result} />` (61).
- Demo codes `REVIEW-SUCCESS`, `REVIEW-EXPIRED`, `REVIEW-USED` (15-32).

`src/server/actions/comp.ts`: `redeemCompCodeAction(rawCode: string): Promise<RedeemResult>` (154-189). Attempt limits are checked before any lookup: 10 per user per 10 minutes and 40 per IP per hour (110-113, 200-233). `requestStudentCodeAction` always returns `unavailable` (257-262).

Sign-up bridge: `src/app/sign-up/[[...sign-up]]/page.tsx:22` `REDEEM_PATH = /^\/redeem\/([A-Za-z0-9-]+)\/?$/`; lines 33-41 call `lookupSponsorByCode` (`src/server/db/venue-welcome.ts:157-185`) for a signed-out visitor and render the sponsor name and the code (65-80).

After redemption: `src/app/welcome/page.tsx:82` `detectVenueWelcome(me, ws)`; with contextual onboarding on it redirects to `/welcome/plan?context=wedding_season` (86-87); otherwise it applies the wedding template and redirects to `/app/tasks?welcome=venue&v=<sponsorSlug>` (95-119).

### 8.5 Existing code-carrying email

None. `studentCodeEmailHtml` (`email.ts:162-176`) has no caller, and `src/server/tasks-security-regression.test.mjs:495-497` pins that the student action does not call `sendEmail`. On the Studio ref above, `prepareVenuePacket` is documented as a private operator packet returned for manual delivery, and a grep of `src/lib/venue-fulfilment` and `scripts/venue-fulfilment.ts` found no email sending. The plan email is new work.

---

## 9. Code custody: rules and redaction helpers

### 9.1 The stated rules

| Rule | Source |
|---|---|
| "The code is read from `comp_codes` only at the moment a coordinator asks to copy or print it, and is never logged." | ADR-009 line 66 |
| `organisation_plans` never holds "the code, its fingerprint"; `organisation_events` never holds "an address, a code, a fingerprint" | ADR-009 lines 63-64 |
| "Database errors can contain the bearer code and sponsor fields in SQL parameters. Never attach the original error or its cause to telemetry." Then a fixed `Error` with only `tags: { action: "redeem-comp-code" }`. | `src/server/actions/comp.ts:180-187` |
| "Never return/log raw libSQL errors, request bodies, codes or their hashes." | `src/server/venue-issuance/handler.ts:29` |
| "No bearer codes in manifests, readbacks or usage provenance. Only the issue envelope carries them." | `src/lib/venue-issuance/protocol.ts:3-4` |
| "no ambient connection and no bearer code returned" | `src/server/venue-issuance/canonical.ts:90` |
| The plan view never carries the code: "the code or its fingerprint (read separately, on request, to copy or print)" | `src/lib/venue-console/model.ts:154-156` |
| Handover is "a separate read that only an owner or coordinator can make, one plan at a time, and it is recorded" | `src/lib/venue-console/review-fixture.ts:172-175` |
| Error privacy: fixed safe Error, no cause | `docs/execution/january-2027/COMP-REDEMPTION-SECURITY-REVIEW.md:41` |
| The privacy conclusion "does not certify all Sentry automatic instrumentation, request URL collection, provider SDK behavior, or infrastructure logs" | same file, line 46 |

ADR line 66 names copy and print as the only read moments. Sending the plan email is a third read moment the ADR does not name. Record it as a delegated decision or raise it; do not leave it implicit.

### 9.2 Sentry: `src/lib/sentry-scrub.ts`

| Lines | Export | What it does |
|---|---|---|
| 24-41 | `isSensitiveFieldName(value: string): boolean` | Key-name test. Matches `authorization`, `cookie`, `credential`, `password`, `passphrase`, `secret`, `token(s)` as a word part, and exactly `code`, `oauth_code`, `auth_code`, `code_verifier`, `state`, `api_key`, and others. `code` is kept narrow on purpose: a key such as `planCode` or `venue_code` does not match. |
| 63-65 | `redactCredentialShapes(value)` | Google token shapes and sealed envelopes only (`CREDENTIAL_SHAPE` 59-60). No `VENUE-` shape. |
| 67-80 | `redactSensitiveUrl(value)` | See below. |
| 86-102 | `redactSensitiveText(value)` | "The one string transform used at every telemetry/logging boundary." Shapes, then URLs, then `Bearer`/`Basic`, then `key: value` pairs (`SENSITIVE_TEXT_PAIR` 82-83). |
| 175-220 | `scrubEvent(event, hint)` | User reduced to `{ id }`; request `cookies`, `data`, `query_string` deleted; `request.url` passed through `redactSensitiveText`; sensitive headers dropped; breadcrumbs to Clerk, Stripe, Svix, Drive upload and `/api/(webhooks|auth)/` dropped; then a recursive scrub that drops sensitive keys. |

The URL rule, exactly (`sentry-scrub.ts:72-79`):

```ts
const withoutBearerPaths = withoutUserInfo.replace(
  /\/(s|share|invite|redeem|oauth)\/[^/?#]+/gi,
  "/$1/[redacted]",
);
return withoutBearerPaths.replace(
  /([?&#](?:code|token|(?:access|refresh|id)_token|state|client_secret|authorization|password|credential|signature|upload_id)=)[^&#\s]*/gi,
  "$1[redacted]",
);
```

So `/redeem/VENUE-AAAAA-BBBBB` and `/invite/<token>` are redacted in any string that passes through the scrubber, and so is `?code=`.

Applied at: `src/instrumentation.ts:26, 36` (`beforeSend: scrubEvent`, both runtimes) and `src/instrumentation-client.ts:34-43` (client `beforeSend`, which drops the event if the scrubber cannot load).

### 9.3 Logs: `src/server/operational-log.ts`

| Lines | Export |
|---|---|
| 48-51 | `SafeLogFields` (scalars only) |
| 61-66 | `redactEmail(value)` — `alice@glenmara.example` becomes `<email@glenmara.example>` (the source's own example address, written here at `glenmara.example`) |
| 79-81 | `redactForLog(value)` |
| 88-91 | `safeError(error)` |
| 101-120 | `opLog(level: "warn" \| "error", scope: string, message: string, fields: SafeLogFields = {})` — sensitive key names print `[redacted]` |

Enforced by `src/server/operational-log-contract.test.mjs`:

- RULE 1 (89-146): the `ALLOWED` ratchet. A new server-scope file containing `console.*` fails until it is recorded. Server scope (69-77) is `src/server/`, `src/app/api/`, `src/lib/ops/`, `src/lib/analytics/` and any path containing `/server/`.
- RULE 2 (154-166): `DENIED` identifiers in a log call, including `.email`, `.html`, `.title`, `.body`, `.content`, `args.to`, `guest`.
- Waiver: a comment `// op-log-safe: <reason>` (168).

### 9.4 Venue response allowlist: `src/lib/venue-console/model.ts`

- `VENUE_PLAN_VIEW_KEYS` (158-171) and `toVenuePlanView` (194-211), built key by key. Includes `recipientEmail`; excludes any code.
- `VENUE_FORBIDDEN_KEY_PATTERN` (218-219) forbids any key matching `code`, `fingerprint`, `token`, `secret`, `user_?id`, `workspace`, and more, anywhere in what a venue receives. `collectKeys` (222-231) walks the value.
- `safeVenueEventPayload` (309-319): there is no key under which an address or a code can be written.

### 9.5 Analytics and headers

- `src/lib/public-analytics-boundary.ts:15`: `ANALYTICS_EXCLUDED_ROOTS = ["/p", "/s", "/share", "/embed"]`. `/redeem` and `/invite` are not in it.
- `src/lib/bare-artifact-path.ts:35-37`: `isBareArtifactPath` is `/s` only.
- `src/components/analytics/google-tag.tsx:27-30` returns null only for those two checks or when not `enabled`. It is mounted at `src/app/layout.tsx:112` with `enabled={process.env.VERCEL_ENV === "production"}`. So the Google tag renders on `/redeem/<CODE>` and on `/sign-up?redirect_url=...` in production.
- `src/instrumentation-client.ts:22-31`: client Sentry with `tracesSampleRate: 0.1`. `src/instrumentation.ts:24, 34`: the same on the server. A search of `src` finds no `beforeSendTransaction`. `beforeSend` handles error events.
- `next.config.ts:96`: global `Referrer-Policy: strict-origin-when-cross-origin` (applied at 391-394). Only `/s` gets `no-referrer` and `X-Robots-Tag` (119-130, 401-404). `/p` and `/share` get the analytics-free CSP (407-414). `/redeem` gets none of these.

### 9.6 Gaps, as read in code

These are statements about what the code does and does not match. I did not observe what GA4 or Sentry actually transmit.

1. No helper redacts a bare `VENUE-XXXXX-XXXXX`. A code inside an error message, a log message string or an unkeyed value passes through `redactSensitiveText` unchanged. The only such replace in the repo is in a test (`src/server/venue-issuance/composition.test.cjs:269`).
2. The sign-up redirect carries the code as `redirect_url=%2Fredeem%2F<CODE>`. The path regex needs a literal `/redeem/` and `redirect_url` is not in the query-key list, so that URL string is not redacted by `redactSensitiveUrl`.
3. `/redeem` is not excluded from the Google tag, and there is no transaction scrubber.
4. `isSensitiveFieldName` matches the key `code` exactly. Any other key name for the code is not dropped.
5. `sendEmail` in development prints the first 120 characters of the body (`email.ts:43-47`). `RESEND_BCC_DEV` copies every body, code included, to a second mailbox (`email.ts:59`).

---

## 10. Step lists

All of section 10 is **Proposal**.

### 10.1 Before any code-carrying email exists

1. Add a `VENUE-` shape to `CREDENTIAL_SHAPE` (`src/lib/sentry-scrub.ts:59-60`) or a sibling pass in `redactSensitiveText`, with a case in `src/lib/sentry-scrub.test.ts`.
2. Make the redeem redirect not carry the code in a second URL, or add `redirect_url` handling to `redactSensitiveUrl`. Decide which with the owner of the redemption area.
3. Decide whether `/redeem` joins `ANALYTICS_EXCLUDED_ROOTS` and gets `no-referrer`. This changes behaviour for a live route, so it is a decision, not a tidy-up.
4. Confirm whether `RESEND_BCC_DEV` is set in any environment that will send plan emails.

### 10.2 Plan email: first send

File suggestion: `src/server/venue-console/plan-email.ts` for the transport and send service; the template in `src/server/email.ts`.

1. Gate: `resolveVenueConsoleGate().writesAllowed`; `isDemoMode()` before any boundary; session to organisation member; `venueRoleCan(role, "plans.issue")`.
2. Normalise the address: `trim().toLowerCase()` and the regex at `settings.ts:521`. Normalise the label with `normalisePlanLabel`.
3. If `!emailConfigured || resend === null`: do not call `sendEmail`. Leave `send_state = 'none'`, report `emailAvailable: false`, and let the venue hand over by code and link.
4. Claim before sending: one immediate transaction, conditional `UPDATE organisation_plans SET send_state='sending', send_attempt_id=?, send_claimed_at=? WHERE id=? AND organisation_id=? AND delivery='email' AND send_state IN ('none','failed') RETURNING id`. Zero rows means another coordinator has it; return without sending.
5. Read capacity and the code: `readManifest`, find by `licenseCodeId`, `readCode`, `readback`. If the state is not `available`, settle as not sent and stop.
6. Build `redeemUrl = new URL("/redeem/" + encodeURIComponent(row.code), APP_ORIGIN).href`. Keep the code and the link in local variables only.
7. Compose `venuePlanEmailHtml(...)` and a `text` part. The subject must not contain the code.
8. `const result = await sendEmail({ to, subject, html, text })`.
9. Map: `result.ok && result.id && result.id !== "dev-no-resend"` is `sent`; `!result.ok` is `failed` with `last_error_code = 'provider_rejected'`; anything else is `unknown` with `'delivery_unconfirmed'`. Never store or log `result.error`.
10. Settle: one immediate transaction, conditional update matching `send_attempt_id`, set state, `last_sent_at` or `send_failed_at`, `provider_message_id`; insert `organisation_events` with kind `plan_sent` or `plan_send_failed` and `safeVenueEventPayload(kind, {})`.
11. Return `toVenuePlanView(...)`. Never return the code, the link or the provider id.

Rules that hold throughout: no `console.*` in the new file (or it must be added to `ALLOWED`); no `opLog` field named or containing the address beyond `redactEmail`; never wrap a database error as a `cause`; never put the code in an `Error` message.

### 10.3 Plan email: resend

1. Same gate, with `venueRoleCan(role, "plans.resend")`.
2. Compute `resendAvailableAtMs({ state, delivery, lastSentAtMs })` (`model.ts:121-128`). If it is null or in the future, return a cooldown result without sending.
3. Claim with the cooldown in the `WHERE`: `send_state='failed' OR (send_state='sent' AND last_sent_at <= ?)`.
4. Steps 5 to 11 of 10.2, with event kind `plan_resent` on success.

The code does not change between sends, so a duplicate email is a nuisance, not a second grant.

### 10.4 Handover (copy or print)

1. Gate; `venueRoleCan(role, "plans.handover")`; one plan per call.
2. Read the code as in 8.3; build the link.
3. Insert an `organisation_events` row. `VENUE_EVENT_KINDS` (`model.ts:267-280`) has no handover kind today; one is needed for "it is recorded".
4. Return `{ code, link }`, the shape of `reviewPlanHandover` (`review-fixture.ts:184-187`). This is the one response exempt from `VENUE_FORBIDDEN_KEY_PATTERN`; keep it out of any payload that test walks.

### 10.5 Staff invitation: create and resend

1. Gate; demo guard; session to member; `venueRoleCan(role, "staff.manage")`.
2. Normalise the address; clamp the role to `VENUE_ROLES`.
3. Already a member of this organisation: return `{ sent: false, reason: "already-member" }`.
4. Find the live invitation for organisation + address. If live and `now - last_sent_at < RESEND_COOLDOWN_MS`: return `reason: "cooldown"`.
5. `const secret = generateShareSecret(); const tokenHash = hashShareToken(secret);`
6. One immediate transaction: insert a new row (`expires_at = now + 7 days`), or for a resend replace `token_hash` on the live row.
7. `acceptUrl = new URL("<route>/" + secret, APP_ORIGIN).href`.
8. `!emailConfigured`: return `{ sent: false, reason: "email-unavailable", acceptUrl }`. This is the only moment the link can be shown.
9. `sendEmail` with `venueStaffInviteEmailHtml`. Unconfirmed: `{ sent: false, reason: "delivery-unconfirmed", acceptUrl }`.
10. Evidence transaction: conditional update of `last_sent_at` where `token_hash` matches and the row is still live, `.returning()`; insert `organisation_events` `staff_invited` with `safeVenueEventPayload("staff_invited", { role })`.
11. If the evidence transaction fails: re-prove membership and liveness before returning any link, as `settings.ts:683-714` does.

### 10.6 Staff invitation: revoke and list

- Revoke by invitation id scoped to the organisation: `SET expires_at = now WHERE id=? AND organisation_id=? AND accepted_at IS NULL RETURNING id`; throw on zero rows.
- List returns `{ email, role, sentOn, by }` only (`review-fixture.ts:53`). Never a token or a hash.

### 10.7 Staff invitation: accept

1. Page: `params` is a Promise; `force-dynamic`; GET previews only. Validate shape with `isShareSecretShape` before hashing (`hashShareToken` throws on a bad shape). Look up by `token_hash`. Use `clerkCurrentUser()` directly, not the provisioning helper. Show the invited address only when it matches the signed-in verified address.
2. Action: load by hash; reject missing, accepted, expired.
3. Clerk verified primary email equals the invitation address, lower-cased.
4. One immediate transaction: conditional burn (`accepted_at IS NULL AND expires_at > now`, `.returning()`); insert into `organisation_members` with the invitation's role; read the membership back; insert `organisation_events` `staff_joined` with `{ role }`.
5. Redirect to the console. No project cookies.

### 10.8 Registrations a new file trips

1. `src/proxy.ts`: add the invitation route to `isPublicRoute` (near 162-163) and to `config.matcher` (near 309-310). Constants only.
2. `src/lib/auth/invite-intent.ts` and `src/lib/auth/app-return.ts`: allow the new return path, with tests in `src/lib/auth/invite-intent.test.ts`.
3. `src/app/robots.ts:45-46`: disallow the new path.
4. `src/lib/sentry-scrub.ts:73`: if the route is not under `/invite/`, add its first segment to the bearer-path list.
5. `src/server/operational-log-contract.test.mjs`: no `console.*` in new server files, or record them in `ALLOWED`.
6. `src/server/tasks-security-regression.test.mjs`: register the new actions for `assertDemoGuardBefore`.
7. `scripts/app-test-stages.json`: add each new test file to a stage.
8. `drizzle/0048_*.sql` plus `corepack pnpm db:contract` (repo contract, `AGENTS.md`); never `drizzle-kit push` or `migrate` against production.
9. `src/server/account-erasure.ts`: delete organisation invitations for an erased user or organisation.
10. `src/lib/venue-console/flags.test.ts`: keep issuance and redemption sources free of any `venue-console` import.

---

## 11. Risks

1. **False delivery.** `sendEmail` returns `ok: true` with no key. Any caller that checks only `ok` records a send that did not happen.
2. **Code leak through the redeem flow.** The code is in the redeem URL, then in a second percent-encoded URL on sign-up, on pages that load the Google tag in production and sample Sentry traces, with no transaction scrubber and a `strict-origin-when-cross-origin` referrer policy. Emailing links at scale raises the exposure of an existing gap.
3. **No redaction for a bare code.** One stray interpolation into an error or log message is not caught by any helper.
4. **`RESEND_BCC_DEV`.** If set where plan emails are sent, a second mailbox receives every couple's address and code.
5. **Provider-side copy.** Resend holds the email body, which contains the code by necessity. The security review does not certify provider behaviour (`COMP-REDEMPTION-SECURITY-REVIEW.md:46`).
6. **Plaintext token by imitation.** Copying the project flow literally stores a plaintext token and returns it in a list read, against ADR-009 line 62.
7. **Resend invalidates the earlier link.** With hashed tokens, a resend rotates the secret. A recipient who opens the older email gets "expired". The copy must say so.
8. **Unknown outcome.** A crash between claim and settle leaves `sending`. `PlanSendState` has three values and no place for `sending` or `unknown`. Mapping them to `sent` hides a failure; mapping to `failed` allows an immediate duplicate.
9. **Signed-in GET redeems.** A link scanner or a prefetch with a signed-in session consumes the plan (`redeem/[code]/page.tsx:52-54`). A venue coordinator who clicks the couple's link while signed in redeems it into their own account.
10. **Sponsor name by code.** The sign-up page resolves and shows the sponsor for any well-formed code to a signed-out visitor (`sign-up/[[...sign-up]]/page.tsx:33-41`). I found no rate limit on that lookup.
11. **Wrong origin in links.** Two origin variables exist (`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`); the second falls back to `http://localhost:3001`.
12. **One sender identity.** `FROM` defaults to `Signal Tasks <contact address>`. A couple receives the venue's plan from "Signal Tasks" unless `RESEND_FROM` or the wrapper changes.
13. **No bounce signal.** No Resend webhook exists, so `sent` means "provider accepted", never "delivered". A mistyped address stays `sent`.
14. **Silent audit loss.** `safeVenueEventPayload` drops any value that does not match `/^[a-z_]{1,24}$/`. A role or state value with a hyphen or capital disappears without an error.
15. **Units.** The `last_sent_at` seconds/milliseconds mismatch in the project flow will be copied unless the new column states its unit.
16. **Programme gate.** ADR-009 line 143: "production migration, flags, real email and live billing are each separately authorised. This ADR authorises none of them." The workspace contract allows no outbound communication before 21 January 2027; rehearsals use isolated test data.

---

## 12. Not read, and open questions

Not read or not verified:

- What GA4 and Sentry actually transmit from `/redeem/<code>` and the sign-up redirect. The gaps in 9.6 are from reading regexes and mount conditions.
- Whether `RESEND_BCC_DEV` or `RESEND_FROM` is set in any environment, and which sending domain is verified in Resend.
- Clerk's redirect behaviour beyond how this repository calls it.
- `src/server/admin.ts`, `src/lib/redis-rate-limit.ts`, and `guest-notifications.test.ts` beyond the grep hits.
- Studio's `venue-fulfilment` beyond `prepareVenuePacket` and a grep for email sending on `origin/release/january-2027`.
- Whether a lint or boundary rule forbids importing `src/modules/timeline/server/*` from venue console code. If one does, copy the ten-line transport pattern rather than import it.
- Which responses the model tests walk with `VENUE_FORBIDDEN_KEY_PATTERN`; `src/lib/venue-console/model.test.ts` was not re-read for this map.

Questions the code cannot answer:

1. Does the plan email show the code as text as well as the link, or the link only?
2. Is sending the email an accepted third moment to read the code from `comp_codes`, beside copy and print (ADR-009 line 66)?
3. Should `/redeem` join the analytics exclusions and get `no-referrer` before any code is emailed?
4. Which origin variable do plan and staff links use? `APP_ORIGIN` is recommended.
5. Which sender name and address do venue emails use, and is a reply-to wanted?
6. How long is the address a venue typed kept after the plan is started or withdrawn (ADR-009 open question 5)?
7. How do `sending` and `unknown` map to the three-value `PlanSendState`?
8. Where does the first owner invitation originate, given no inviting session exists?
9. May a staff invitee sign up through the invitation, or must they already have an account?
10. What is the staff invitation route path: under `/invite/` (already public, already redacted) or a new root?
11. When email is not configured, may the staff invitation link be shown once to the inviter for manual handover, as the project flow does?
12. Is a handover event kind to be added to `VENUE_EVENT_KINDS`?
