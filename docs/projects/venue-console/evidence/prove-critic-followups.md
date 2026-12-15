# Critic follow-ups: fact gaps closed from the code

Step key: critic-followups. Written 2 December 2026.

Checkout read: the App's `feat-venue-console` checkout, branch `feat/venue-console`, HEAD `86971d49`, clean tree. All paths below are relative to that checkout unless they name the proof folder. (Proof-folder copy: only local absolute paths were rewritten.)

Input: the critic map `venue-map/critic.md` (245 lines, read in full after it appeared at about 20:44) and the maps beside it.

What was run (read only, no installs, no network, no database writes):

- `node scripts/experience/critical-fixtures.mjs` at HEAD. Exit 0.
- `node scripts/check-performance-budgets.mjs --report` against the `.next` directory already in the checkout.
- One probe, `probe-code-shape.cts` in this proof folder, run with `node --import tsx --import ./src/test/register-server-only.mjs <probe>`. It imports four pure functions and prints results. It opens no database.

Everything else is from reading files. Where a document and the code disagree, the code wins and section 13 says so.

## 0. The gap list

Left to the agents working in parallel, and not answered here: how issuance, plan rows and the event share one transaction (critic 1.4, 2.2); where the started day and the redeemed event come from (2.4); the source for use by day and week (2.11); the Studio side of console-issued codes, the manifest's eligibility block and the venue-directory shapes (2.15, 2.16, part of 2.21); erasure, export and the tenant-scope gate (part of 2.21); the screen-by-screen server contract (2.5, 2.17 to 2.20).

| # | Gap (a question of fact) | Raised by | Result |
|---|---|---|---|
| 1 | Which existing files are hash pinned, what a new file needs, who writes the pins | critic 2.8, task | Closed, section 1 |
| 2 | What "prod migrations current" does to a pull request carrying 0048 | critic 2.9, task | Closed from code, section 2. Branch protection not verifiable |
| 3 | How the budgets treat a new route and how much headroom exists | critic 2.10, task | Closed with a measurement, section 3. Build provenance inferred |
| 4 | Which structural tests restrict where console code may live or what it may name | me | Closed, section 4 |
| 5 | Rate limiting outside production, and what a per-venue limit needs in tests and rehearsal | critic 2.13, task | Closed, section 5 |
| 6 | The invitation acceptance path for a person with no account, and the `/app` gate for staff | critic 2.12, task | Closed, section 6. Clerk dashboard mode not verifiable |
| 7 | How a shell entry is shown or hidden for a member versus a non-member | task | Closed, section 7 |
| 8 | Where a code or invitation secret can reach analytics, Sentry, logs or a second database | critic 2.14, 2.21, me | Closed in part, section 8 |
| 9 | The first-contact language checker's rules | task | Closed, section 9 |
| 10 | How test stages are registered and whether anything catches an unregistered file | task | Closed, section 10 |
| 11 | Whether `generateCompCode("VENUE")` passes `parseIssuanceCommand` | critic 2.1 | Closed by a run, section 11 |
| 12 | Whether a hashed share token can be recovered for a resend | critic 1.6 | Closed, section 12 |

## 1. Hash pins and the experience registry (blocks every pull request if missed)

The design-quality workflow runs on every pull request (`.github/workflows/design-quality.yml:6-9`) and runs `experience:self-test` (`:55`), `experience:validate` (`:58`), `experience:fixtures` (`:61`) and `experience:test` (`:70`).

New files:

- A new source file needs no entry in `experience/critical-fixtures.json`. The check requires at least 16 keys in `renderedSourceInputs` (`scripts/experience/critical-fixtures.mjs:473`) and then verifies only the keys that are listed: each must exist, sit under `src/`, `public/`, `experience/materiality-source-fixtures/` or be `experience/runtime-policy.ts`, and match its sha256 (`:474-478`). Nothing compares the list with the tree.
- Proof: `renderedSourceInputs` has 2057 keys and `git ls-files src` has 2087 files. The three files under `src/lib/venue-console/` (`model.ts`, `flags.ts`, `review-fixture.ts`) are not listed, and `node scripts/experience/critical-fixtures.mjs` at HEAD printed "clean - 39/39 critical experiences mapped, 24 rendered, 15 source-contract, 29 deterministic cases x 4 breakpoints" with exit 0.
- A new `page.tsx`, `loading.tsx`, `error.tsx` or `not-found.tsx` does need an entry in `experience/registry.json`. `scripts/experience/validate.mjs` lists those four names as special files (`:21-26`), discovers routes (`:233-278`) and fails with "discovered experience is not registered" (`:336-358`). The registry has 111 experiences today (39 critical, 29 core, 43 supporting). Only critical entries need a fixture mapping (`critical-fixtures.mjs:361`, `:440-441`), so registering the console pages as core or supporting avoids a fixture requirement. `tasks.page.app-tools` is core, which is a precedent for a signed-in tool page.

Edits to existing files:

- Almost every existing source file the console will touch is pinned, so each edit needs its hash refreshed in `experience/critical-fixtures.json` in the same commit. A whole-repository search found `renderedSourceInputs` only at `critical-fixtures.mjs:473` and `:474`, so no script writes these hashes. `--write` rewrites only `experience/registry.json` (`:589-590`). Past commits edited the hashes by hand (`4371e67e` changed one line, `9b14aa34` changed 14).
- Confirmed pinned (each key is present in `renderedSourceInputs`): `src/server/db/schema.ts`, `src/proxy.ts`, `src/server/account-erasure.ts`, `src/server/account-export.ts`, `src/server/account-unified-erasure.ts`, `src/server/email.ts`, `src/lib/sentry-scrub.ts`, `src/components/shell/shell-nav.ts`, `src/components/shell/shell-nav.test.ts`, `src/components/shell/app-sidebar.tsx`, `src/components/shell/app-shell.tsx`, `src/components/shell/launcher/launcher-catalog.ts`, `src/components/app/suite-command-root.tsx`, `src/components/app/conversation-navigation-runtime.tsx`, `src/app/app/layout.tsx`, `src/lib/auth/app-return.ts`, `src/lib/auth/invite-intent.ts`, `src/server/app-access.ts`, `src/lib/product-urls.ts`, `src/app/robots.ts`, `src/server/tenant-scope-rules.mjs`, `src/server/tenant-scope.test.mjs`, `src/server/actions/settings.ts`, `src/app/globals.css`, `src/ds/v3.css`, `src/server/db/comp-redemption.ts`, the redeem, invite, sign-up and sign-in pages, `src/server/venue-issuance/store.ts`, `src/server/venue-issuance/canonical.ts`, `src/lib/venue-issuance/protocol.ts`, `src/server/operational-log.ts`, `src/server/operational-log-contract.test.mjs`, `src/server/db/reconcile-entitlements.ts`, `src/lib/ratelimit.ts`, `src/lib/redis-rate-limit.ts`, `src/server/auth.ts`, `src/server/db/ensure-user.ts`, `src/server/actions/comp.ts`, `src/server/db/memory-test-db.ts`, `src/env.ts`, `src/server/share-token.ts`, `src/app/api/cron/digest/route.ts`.
- Four of those pages are also critical registry entries with their own source hash (the invite page is `tasks.page.invite-by-token`, hash `9f228082d6081c05`). Editing one needs the registry hash refreshed too; `validate.mjs:328-334` reports the drift. `experience/reviews/2026-10-06-record-panel/README.md:56` says a mapped critical fixture's hash "is refreshed by `pnpm experience:fixtures:write`"; other changed registered sources were refreshed with receipts written by `pnpm experience:review` (`experience/reviews/2026-10-05-port-home-overview/README.md:177`).
- `pnpm experience:review` needs `--id`, `--evidence` and `--attestation` pointing at a green critical Playwright run (`scripts/experience/review-materiality.mjs:385`). It writes a receipt file (`:161`). Not verified: whether it also refreshes the registry hash, because lines 60 to 384 were only searched, not read.

## 2. The "prod migrations current" check and migration 0048

- The workflow runs on pull requests whose base is `main`, on pushes to `main`, daily and by hand (`.github/workflows/db-migration-drift.yml:7-14`). There is no draft filter. The job is named at `:22` and the step at `:43-47` passes the production database secrets.
- `scripts/db/check-prod-migrated.mjs` exits 2 with no secrets (`:10-15`), exits 1 when any migration file is pending against production (`:20-30`) and exits 2 on error (`:35-37`). Pending comes from `migrationStatus` in `scripts/db/migrate.mjs:475-495`.
- So a pull request to `main` that adds `drizzle/0048_*.sql` fails this job, draft or not, until production has applied 0048. A pull request to any other base branch does not trigger the workflow. `verify.yml` runs on every pull request whatever the base (`.github/workflows/verify.yml:4-6`).
- `DEPLOY.md:239-243` calls it "The required production-drift check" and says branch protection and the drift check stay intact. `DEPLOY.md:245-250` describes the candidate-commit route for releasing a migration.
- Consequence for this build: the console work cannot merge to `main` under the programme rule "nothing may touch production". It has to stay on its task branch or target an integration branch until a release is authorized. Not verified: whether the check is a required status in branch protection (GitHub settings, not code) and which base the console pull request will use.

## 3. Performance budgets and a new route

- The checker needs an existing build (`scripts/check-performance-budgets.mjs:247-253`), reads the shared runtime from the build manifest (`:268-286`) and sums every `.js` file under `.next/static/chunks` into one total (`:288-295`). There is no per-route budget: `contracts/venue-surface-performance-budgets.v1.json:89-92` declares per-route measures unmeasured. A new route is therefore just extra bytes in the global total, and a larger new chunk can also move the largest-chunk measure.
- Ceilings: shared runtime 170 target, 247 ceiling (`:12-13`); total client JavaScript 936 target, 1198 ceiling (`:24-25`); largest chunk 63 target, 63.1 ceiling (`:36-37`). The rule for raising a ceiling is at `:8`.
- Measured with `--report` against the build in the checkout: shared runtime 245 KB, total client JavaScript 1195.5 KB, largest chunk 63.1 KB. Headroom is 2.5 KB on the total and none on the largest chunk.
- A runtime flag does not remove a route's client chunks from the build. The only build-time exclusion precedent is the concepts alias in `next.config.ts:325-334`.
- CI builds at `.github/workflows/verify.yml:93` and runs the budgets at `:108-111`.
- Not verified: that the measured `.next` was built from HEAD. Its manifest is stamped 19:45 and HEAD was committed 19:15 on 2 December with a clean tree, so it is likely but not proven. Headroom on the CI runner (Linux) was not measured.

## 4. Structural tests that restrict where console code may live

All of these read source text. They are in the test stage list (section 10), so they run in `pnpm test`.

1. Issuance and redemption may not know the console exists. `src/lib/venue-console/flags.test.ts:47-66` reads `src/server/actions/comp.ts`, `src/server/db/comp-redemption.ts`, `src/server/db/couple-access-term.ts`, `src/lib/venue-issuance/protocol.ts`, `src/lib/venue-issuance/service-auth.ts`, the internal issuance route and every non-test `.ts` file in `src/server/venue-issuance/`, and fails if any contains the console flag name or the text `venue-console`. A console wrapper around `executeVenueIssuance` therefore cannot live in `src/server/venue-issuance/` under a name or import containing `venue-console`, and none of those files may import from `src/lib/venue-console/`.
2. The issuance store may not reach for a session. `flags.test.ts:69-78` fails if `route.ts`, `handler.ts` or `store.ts` contains `@/server/auth`, `@clerk/`, `getCurrentUser`, `getActiveWorkspace` or `cookies()`. The console must resolve the staff member outside the store and pass the actor in as data. `executeVenueIssuance(db, input, environment, now)` is exported from `src/server/venue-issuance/store.ts` and called at `handler.ts:27` and in `store.test.ts:83`.
3. Staff invitations cannot reuse the project invitation table with new roles. `src/server/venue-never-a-collaborator.test.ts:194-222` requires `pending_invites.role` to be typed exactly `"member" | "owner"`, `workspace_members.role` exactly `"owner" | "member"`, both clamps in `settings.ts`, and no `role = "venue"`, `"sponsor"`, `"coordinator"` or `"supplier"` (or the `role:` form) anywhere in `settings.ts`. Venue staff need their own tables in 0048 and their own actions outside `settings.ts`.
4. The project invite page may not carry plan or seat words. The same file at `:264-290` strips comments from `src/app/invite/[token]/page.tsx` and fails on "seats", "seat", "pricing", "Upgrade", "trial", the euro sign, "No card", "on Free", "on Team" and "editing guests". A venue branch added to that page inherits the rule.
5. Any new server file that calls `console.*` fails until it is recorded. `src/server/operational-log-contract.test.mjs` walks `src/server`, `src/app/api`, `src/lib/ops`, `src/lib/analytics` and `src/modules` (`:56-62`), treats those paths and any path containing `/server/` as server scope (`:69-76`), and fails for a logging file not in `ALLOWED` (`:233-237`) or over its recorded count (`:243-244`). The fix it names is `opLog` from `src/server/operational-log.ts` (`:85-86`). Each site is also checked against denied shapes such as `.email`, `.html`, `.title`, `.body` and `args.to` (`:154-165`) unless it carries an `op-log-safe:` waiver (`:168`).
6. No file under `src/app/app` or `src/components/app` may call or import the allowlist-only `requireAppAccess` (`src/server/app-gate-parity.test.mjs:40-45`, `:99-124`). Console pages must use `requireAppAccessTasks` or rely on the layout gate.
7. Every non-test `.ts` file in `src/server/actions/` is scanned for a call to the bare `getActiveWorkspace(` and fails if one is found (`src/server/actions/project-authz-contract.test.mjs:266-296`). A console actions file placed there is covered automatically.
8. Code outside a module may not import it. `scripts/check-module-boundaries.mjs:196-262` allows imports of `src/modules/timeline` only from that module, `src/app/app/timeline/`, `src/app/s/` and four named bridges. Console code cannot import from `src/modules/timeline/server/*`. The page-gate rule (`:286-330`) applies only to pages inside the module route segments, so it does not reach a new console route.
9. The forbidden-key check covers fixtures and the plan view only. `VENUE_FORBIDDEN_KEY_PATTERN` (`src/lib/venue-console/model.ts:218-219`) is asserted in `model.test.ts:108`, `:112`, `:120` and `review-fixture.test.ts:13`. It is not applied to any real server response, because none exists yet. Every new console read needs its own `collectKeys` assertion. Note that the pattern matches the substrings `code`, `token`, `member_list`, `workspace`, `activity`, `file`, `note` and `task`, so a payload key such as `planCode` or `activityByWeek` would fail it.

## 5. Rate limiting outside production

- `checkAttemptLimit` returns allowed without touching Redis when `NODE_ENV` is not `production` and Redis is not configured (`src/lib/ratelimit.ts:19-22`). `allow()` at `:14-17` is best effort.
- `isRedisConfigured()` is true if any one of the four Redis environment values is non-blank (`src/lib/redis-rate-limit.ts:27-30`), so a partial configuration enters the closed path. `redisConfig()` needs a complete pair with an https origin and path `/` (`:14-24`).
- With no usable configuration `checkFixedWindow` returns `{ allowed: false, reason: "config-miss" }` (`:46-47`). It posts INCR and EXPIRE NX to `/multi-exec` with a 1500 ms deadline (`:10`, `:58-62`), returns quota when the count passes the limit (`:72`) and unavailable on any failure (`:75`).
- The only caller today is redemption: `src/server/actions/comp.ts:200-222`, with 10 per user per 10 minutes and 40 per address per hour (`:110-113`), and a mapping of quota to "rate-limited" and anything else to "unavailable" (`:232`).

What a per-venue limit needs:

- In `node --test`, `NODE_ENV` is unset, so the helper always allows. A test that must see a refusal has to follow `src/modules/timeline/lib/redis-rate-limit.test.ts:7-25`: set `NODE_ENV` to production, set the two `KV_REST_API_*` values and stub `globalThis.fetch`. That file is stage 51 (`test:redis`, `package.json:141`).
- In a rehearsal run with `next build` and `next start`, `NODE_ENV` is production. Without Redis the helper returns config-miss, so issuing through it would be refused as unavailable, as redemption already is. The rehearsal needs either a local Redis-compatible REST endpoint or a console limit that does not depend on Redis.
- A limit counted in the App database (issuances per venue per window, in the same transaction as the write) works in tests, in rehearsal and in production with no extra service. This is a design choice for the builders, recorded here as a delegated recommendation, not a founder decision.
- Not verified: whether hosted previews set the Redis variables.

## 6. Invitation acceptance for a person with no account

The path, step by step:

1. `/invite/<token>` is public (`src/proxy.ts:163`). The page never provisions: it uses Clerk's current user and a read-only lookup (`src/app/invite/[token]/page.tsx:104-109`). It shows the invited address only when it matches (`:229-237`), a wrong-account state (`:265-279`) and, signed out, a link built by `inviteAuthUrl("sign-in", ...)` (`:280-291`).
2. `inviteAuthUrl` (`src/lib/auth/invite-intent.ts:8-12`) only accepts a path matching `/^\/invite\/([A-Za-z0-9_-]{1,128})\/?$/` (`:4`).
3. Sign-up reads that path (`src/app/sign-up/[[...sign-up]]/page.tsx:31`) and renders Clerk's form with a forced redirect back to it (`:87-95`). Sign-in does the same (`src/app/sign-in/[[...sign-in]]/page.tsx:38-41`). `signInRedirectProps` gives invite paths a forced redirect and sends anything else to `appAuthReturnPath(value)` or `/app` (`src/lib/auth/app-return.ts:64-77`). `STATIC_APP_PATHS` has no venue path (`:8-14`).
4. Back on the invite page, the accept action checks Clerk's verified primary email (`src/server/actions/settings.ts:788-805`) and then calls `getCurrentUser()` (`:822`), which provisions.
5. Provisioning (`src/server/db/ensure-user.ts:146-270`) inserts the `users` row with the Clerk id as its id (`:200-203`), a planning period (`:237-246`), a workspace named "Personal" (`:248-257`) and an owner row in `workspace_members` (`:265-268`). The Clerk `user.created` webhook does the same (`src/app/api/webhooks/clerk/route.ts:160-181`, `src/server/db/clerk-user-provision.ts:20`, `:77`).

What this means for venue staff:

- The `/app` gate admits the allowlist or anyone with any `workspace_members` row (`src/server/app-access.ts:50`, `:59-65`), else redirects to `/waitlist` (`:68`). Outside production it returns early (`:39`). Every provisioned user holds the personal owner row, so a staff member passes the gate once provisioned. A venue accept action must call `getCurrentUser()` before it redirects into `/app`, or a webhook delay could send the person to the waitlist.
- The side effect is real: every staff member gets a "Personal" project they did not ask for.
- A venue invitation at a new path (for example `/invite/venue/<token>` or `/venue-invite/<token>`) is not accepted by the invite regex, so the sign-in round trip would drop the person on `/app` and lose the invitation. Either the venue invitation uses the existing `/invite/<token>` shape with a token the page can tell apart, or `invite-intent.ts`, `app-return.ts`, `proxy.ts` and both auth pages all change (all pinned, section 1). Section 8 shows a second reason to keep the existing shape.
- Existing couple-side copy on the sign-up page promises "Eighteen months, or three months past your wedding, whichever is later." (`src/app/sign-up/[[...sign-up]]/page.tsx:70-72`). That is existing code, not a console promise. The console must not repeat it from a venue-entered date, because ADR-009 section 5 is undecided and the term stays 548 days.
- Not verified: Clerk's sign-up mode. `src/lib/access-allowlist.ts:4-8` says it is Restricted in the dashboard. If that is true, a staff member with no account may be unable to sign up at all unless Clerk allows it for them. This is account configuration and cannot be read from code.

## 7. Showing or hiding the console entry in the shell

- `requiresMessages` is not what hides the Chat group in the sidebar. It is used by `src/components/shell/shell-nav.ts:17`, `:183`, the launcher catalog (`launcher/launcher-catalog.ts:40`, `:154`, `:339`) and the launcher panel (`launcher/launcher-panel.tsx:134`, `:481`), and pinned by `shell-nav.test.ts:159`.
- The sidebar takes a `messagesEnabled` prop (`src/components/shell/app-sidebar.tsx:184-198`), writes it to a DOM attribute on the aside (`:608`) and renders the group conditionally (`:686-716`).
- The prop is decided on the server in `src/components/app/conversation-navigation-runtime.tsx:14-25` (demo true; otherwise the flag and the actor's availability; any error gives false) and passed by `ConversationShellSidebar` (`:73-76`), which the layout mounts in a Suspense boundary (`src/app/app/layout.tsx:132-138`).
- The command palette does not get the prop. It reads the DOM attribute (`src/components/shell/app-shell.tsx:119-121`, `src/components/app/suite-command-root.tsx:6`, `:200`) and has its own destination list (`:37`).
- The wedding tools are the precedent for a group that appears for some people only: `WEDDING_DESTINATIONS` (`shell-nav.ts:202-206`) and `weddingTools` (`app-sidebar.tsx:384-414`). Breadcrumbs come from `crumbsForPath` (`shell-nav.ts:262-284`).
- The layout does not rerun on client navigation (`layout.tsx:99-110`). A server-decided entry appears only after a full load or `revalidatePath("/app", "layout")`. The venue accept action must call that, as the project accept action does (`settings.ts:935`, taken from the email map and not reread here).
- So a member-only console entry needs: a cached server check of venue membership beside `canShowMessages`, a new prop on the sidebar, a DOM attribute for the palette, entries in `shell-nav.ts`, the launcher catalog and the palette list, and a test beside `shell-nav.test.ts`. Five of those files are pinned (section 1).

## 8. Where a code or an invitation secret can leak

Sentry redaction, proved by the probe:

- `redactSensitiveUrl` replaces one path segment after `/s/`, `/share/`, `/invite/`, `/redeem/` or `/oauth/` (`src/lib/sentry-scrub.ts:72-75`). Its query-key list (`:76-79`) does not include `redirect_url`.
- `/invite/SECRETSECRET` becomes `/invite/[redacted]`. `/redeem/VENUE-AAAAA-BBBBB` becomes `/redeem/[redacted]`.
- `/invite/venue/SECRETSECRET` becomes `/invite/[redacted]/SECRETSECRET`: the secret survives. `/venue-invite/SECRETSECRET` is unchanged.
- `/sign-up?redirect_url=%2Fredeem%2FVENUE-AAAAA-BBBBB` and `/sign-in?redirect_url=%2Finvite%2FSECRETSECRET` are unchanged. This affects the existing redeem and invite sign-in round trips today, not only the console.

Browser analytics and Sentry on the redeem and invite pages:

- The analytics boundary excludes only `/p`, `/s`, `/share` and `/embed` (`src/lib/public-analytics-boundary.ts:15`). A contract test pins exactly those four (`src/server/public-surface-analytics-contract.test.mjs:28-40`).
- The Google tag is mounted in the root layout and enabled only when `VERCEL_ENV` is production (`src/app/layout.tsx:112`). It returns nothing on the four excluded roots and on `/s` (`src/components/analytics/google-tag.tsx:29-30`, `src/lib/bare-artifact-path.ts:35-37`). So in production it renders on `/redeem/<code>` and `/invite/<token>`, with a plain `gtag('config', id)` and no page-location override (`google-tag.tsx:38-41`).
- Browser Sentry initialises everywhere except those four roots, with `tracesSampleRate: 0.1` (`src/instrumentation-client.ts:22-30`). `beforeSend` scrubs error events (`:34-37`). The file's own comment says transactions do not pass through `beforeSend` (`:19-21`), and the file has no transaction hook.
- So the code does not stop the redeem link's address, which contains the code, from reaching Google Analytics or a sampled Sentry transaction in production. The binding rule says codes never appear in analytics or Sentry. Adding `/redeem` and `/invite` to the boundary would close both at once, because both readers share it. That edit touches a pinned contract and is a privacy decision, so it is raised here and not assumed.
- Not verified: what `gtag('config')` and the Sentry SDK actually transmit by default (library behaviour, not in this repository), and the server-side Sentry configuration, which was not read.

Email:

- With no Resend key and `NODE_ENV` equal to development, `sendEmail` writes `to`, `subject` and the first 120 characters of the body to the console (`src/server/email.ts:39-47`). An invitation link in the first 120 characters of the text would be printed. Elsewhere it logs only a redacted recipient through `opLog` (`:48-52`) and returns a dummy success (`:53`). A `RESEND_BCC_DEV` value adds a blind copy (`:59`).
- A production-mode rehearsal with no key therefore sends nothing and logs no body. A venue invitation email should keep the link out of the first 120 characters of its text, or the development preview will show a live secret.

Codes at rest:

- Redemption stores the App entitlement with `notes` set to `comp:<code>` (`src/server/db/comp-redemption.ts:74`, matched at `:44`).
- The daily reconcile sweep copies `row.notes` into the shared entitlements database as `sourceRef` (`src/server/db/reconcile-entitlements.ts:73-83`), where it is stored as written (`src/lib/entitlements-shared/writes.ts:61-72`).
- `writeSharedEntitlement` is not a no-op without configuration: `entitlementsDb()` throws when `ENTITLEMENTS_DATABASE_URL` is unset (`src/lib/entitlements-shared/client.ts:24-31`). The sweep catches it, counts a failure and logs the row id and the error (`reconcile-entitlements.ts:87-92`). The configuration error text is static.
- So a redeemed code exists in plain text in the App `entitlements.notes` column and, where the shared database is configured, in a second database. A database column is not a log, analytics, Sentry or an address, so this is not a breach of the binding rule as written, but a console read of entitlements must never return `notes`. Critic 2.14 is confirmed.

## 9. The first-contact language checker

Source: `scripts/check-first-contact-language.mjs`, read in full. It is stage 21 and `pnpm first-contact:language`.

- It scans `src/**/*.tsx` only (`:43`), with exclusions at `:44`. It does not scan `.ts` files, so copy held in a `.ts` constants module is not checked.
- Two term lists: discipline words (`:24-29`) and technical words (`:33-37`).
- It extracts JSX text and prose-like strings (`:48-49`, `:55-56`), skips class attributes and non-copy shapes (`:59-61`), and treats a string as prose when it has two or more alphabetic words, one capitalised word of four or more letters, or an all-caps word of two or more (`:72-79`).
- Comments are stripped (`:121-125`). A sentence that refuses a term is exempt (`:131-132`, `:138-151`). Matching is lowercased with word boundaries.
- It is a ratchet in both directions against a baseline of 7 entries (`:87-118`, `:192-193`) and exits 1 on any difference (`:224`).
- It does not check em dashes or exclamation marks. The prose pattern admits both. No other script was found that enforces them outside the home-overview harness, and that search was by file name only, so treat it as not verified.
- A single capitalised word from the term lists inside a `.tsx` string trips it, including an invented name. Fixture names for venues and couples should be checked against `:24-37` before they are committed.

## 10. Test stages

- `scripts/run-app-tests.mjs:6` loads `scripts/app-test-stages.json` and runs its 52 stages in order (`:9-23`). There is no discovery. `scripts/run-app-tests.test.mjs:29-34` pins the contents of only three stages.
- `package.json:56-58` holds pretest, test and posttest. The venue scripts are `test:venue-issuance` (`:79`, three named files, concurrency 1) and `test:venue-console` (`:80`, three named files). They are stages 31 and 32.
- A new test file runs only if its path is added to a script or a stage. For console work that means adding each new file to `test:venue-console` (or a new script that is then added as a stage).
- The one completeness check is narrow: `scripts/check-journey-coverage.mjs` (`:41`, `:54-81`, `:91-150`) fails only for test files named in `contracts/sponsored-journey-coverage.v1.json`. It runs at `verify.yml:102-105`. Its segments include `venue_reads_metrics`. An unregistered new file that is not in that manifest is never run and nothing reports it.
- Where the structural tests of section 4 run: operational-log contract and module boundaries in stages 11 and 12, the action scan, gate parity and the analytics contract in stage 22, the never-a-collaborator test in stage 23 (`scripts/app-test-stages.json:150`).

## 11. Code shape (critic 2.1)

`generateCompCode` returns prefix, hyphen, five characters, hyphen, five characters (`src/lib/comp-code.ts:55-76`, alphabet at `:22`). `parseIssuanceCommand` checks the code against a pattern at `src/lib/venue-issuance/protocol.ts:89`. The probe generated 5000 codes with `generateCompCode("VENUE")` and all 5000 were accepted by `parseIssuanceCommand`. `src/server/venue-issuance/store.test.ts:25` already builds inputs the same way.

## 12. Hashed tokens (critic 1.6)

`src/server/share-token.ts` creates a secret from random bytes in base64url, stores only a sha256 hex digest, and compares digests in constant time. Nothing reverses a digest. A resend must create a new secret and replace the stored digest, so the earlier link stops working. This matches the critic's reading.

## 13. Where a map and the code disagree

- `auth-server.md` section 10 reads as if the sidebar filters by `requiresMessages`. It does not. The sidebar uses the `messagesEnabled` prop (section 7).
- `audit-tests.md` 4.6 says there is no completeness check for tests. That is right for arbitrary files, but the journey coverage check does fail for files named in its manifest (section 10).

## 14. Gaps I could not close

1. Clerk's sign-up mode (Restricted or open). Dashboard state. It decides whether a staff member with no account can sign up at all.
2. Whether "prod migrations current" is a required status in branch protection, and which base branch the console pull request will target. GitHub settings and a delivery choice.
3. Whether the measured `.next` was built from HEAD `86971d49`, and the budget headroom on the CI runner. A fresh build was out of scope here (no long runs requested) and CI was not queried.
4. What `gtag('config')` and the Sentry browser SDK transmit for a page address by default, and the server-side Sentry configuration. Library behaviour and an unread file.
5. Whether hosted previews set `VENUE_CONSOLE_ENABLED`, the Redis variables, the Resend key or `ENTITLEMENTS_DATABASE_URL`. Hosting configuration.
6. Whether `pnpm experience:review` refreshes a registry hash as well as writing a receipt. `scripts/experience/review-materiality.mjs` lines 60 to 384 were searched, not read.
7. Whether any checker outside the home-overview harness enforces "no em dash, no exclamation mark" on rendered copy. Searched by file name only.
8. `authInterrupts` in `next.config.ts`: the `experimental` block starts at `:351` and a search for `authInterrupts` found nothing, and no `forbidden` or `unauthorized` file exists under `src/app`. The Next.js 16 documentation in `node_modules/next/dist/docs/` was not read, so how a console page should refuse a non-member (not-found versus a redirect) is not verified against the framework.
9. `settings.ts:935` (`revalidatePath` after accepting a project invitation) is cited from the email map and was not reread.
10. Banned-language source in Studio `BRAND.md` was not read.
