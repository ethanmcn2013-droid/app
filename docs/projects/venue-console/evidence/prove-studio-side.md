# The Studio side of a plan issued by the App's console

Written 2 December 2026 by a research subagent. Read-only against both repositories. Nothing was committed, pushed, installed or sent. No network call was made and no production data was touched. The only files written are this report and two proof tests beside it.

## Where things were read

| Short name | Path | Revision |
|---|---|---|
| `app:` | the App's `feat-venue-console` checkout | branch `feat/venue-console`, HEAD `86971d49` |
| `studio:` | the Studio `feat-january-venue-fulfilment` checkout | HEAD `1f77d0e0` |
| `studio@4ed9be64:` | same repository, read with `git show 4ed9be64:<path>` | `release/january-2027`, the only place the usage ingest exists |
| `ADR Lnn` | `docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout | line nn |

The venue fulfilment files and the redeem lookup are identical at `1f77d0e0` and `4ed9be64` (checked with `git diff --quiet 4ed9be64 -- <file>`).

Each claim below carries one of three grades.

- **RUN**: a test I wrote executed it and passed against the code as it stands.
- **READ**: I read the source at the cited line and did not execute it.
- **NOT VERIFIED**: I did not read or run it. Section 8 lists every one.

During this session another agent added an untracked directory, `app:src/server/venue-console/__spike__/`. It was present before and after my runs. I did not create, read or change it.

## 0. The answer in six lines

1. **The couple is not affected.** A console-issued plan redeems entirely inside the App. The redeem page, the claim, the welcome and the tier check read only the App's own tables and call nothing in Studio. RUN.
2. **Studio is blind to the plan.** Every Studio reader that starts from `venue_fulfilment_requests` or `license_codes` returns nothing for it. The public page at `signalstudio.ie/redeem/<code>` says the code does not match anything. RUN.
3. **Use by that couple is accepted by Studio and then thrown away.** The App still sends task-created events for a console plan. Studio stores them with no venue, never counts them in any venue's figures, and deletes them after 35 days. READ at `4ed9be64`, not run.
4. **The manifest's `eligibility.kind` and `eligibility.reference` are inert.** Nothing in either repository shows them to a couple, a venue or an email. `kind` must be one of three words. `reference` is read by nothing after parsing. The window is checked once, at issue, and never again. RUN and READ.
5. **The console should not need the service's secret.** The store reads no secret. What "single switch" needs is one gate in front of the console's one call to the store, proved equal to the route's own gate. RUN and READ.
6. **`venue-directory` cannot reuse the existing signed read.** That read needs a manifest hash HQ does not hold, and it returns code fingerprints. The directory needs its own enumerating read that returns neither. RUN.

## 1. What was run

Both tests live in `studio-side-proof/` beside this report. (Proof-folder copy: only local absolute paths were rewritten. The two `.test.ts` files are not committed to the proof folder, because the App's typecheck would pick them up; see its README.md.) Each uses temporary database files that are removed afterwards, replaces `globalThis.fetch` with a function that counts and throws, and uses an invented venue ("Fixture House").

**App side.** From the App checkout:

```
node --import tsx --import ./src/test/register-server-only.mjs --test --test-concurrency=1 <...>/studio-side-proof/console-born-plan.proof.test.ts
```

Result on the final run: 5 tests, 5 pass, 0 fail. `git status --porcelain` in the App checkout was the same before and after (`?? src/server/venue-console/`, the other agent's directory).

**Studio side.** From the Studio worktree, same command with `<...>/studio-side-proof/studio-sees-nothing.proof.test.ts`.

Result on the final run: 1 test, 1 pass, 0 fail. `git status --porcelain` was the same before and after (`?? work/`, already there).

What each test establishes is cited where it is used below as "App proof n" or "Studio proof".

## 2. The couple's journey

### 2.1 Where the link points

The link a console hands over is `<App origin>/redeem/<code>`. The review fixture already writes it that way (`app:src/lib/venue-console/review-fixture.ts:186`), and Studio's own operator packet does the same for the plans it issues today (`studio:src/lib/venue-fulfilment/store.ts:214`, built from the App origin). READ.

### 2.2 What the App does, step by step

| Step | What happens | Evidence |
|---|---|---|
| Signed-out visitor opens the link | Redirect to `/sign-up?redirect_url=<encoded /redeem/CODE>` | `app:src/app/redeem/[code]/page.tsx:46-50` READ |
| Sign-up page | Looks the sponsor up by code in `comp_codes`, shows "`<venue name>` is covering this." and the code | `app:src/app/sign-up/[[...sign-up]]/page.tsx:33-41, 59-61, 74-79`; reader `app:src/server/db/venue-welcome.ts:157-185` READ |
| Signed-in visitor lands on `/redeem/<code>` | The page calls `redeemCompCodeAction(code)` during the GET render | `app:src/app/redeem/[code]/page.tsx:52-54` READ |
| Before any lookup | Identity, then attempt limits: 10 per user per 10 minutes, 40 per address per hour | `app:src/server/actions/comp.ts:110-113, 200-222, 229-233` READ |
| Provisioning | `ensureUserProvisioned`, outside the claim transaction | `app:src/server/actions/comp.ts:237` READ |
| Claim | One immediate transaction over `comp_codes`, `entitlements`, the project proof and `workspaces`. It reads `source_type`, `sponsor_slug` and `sponsor_name` from the code's notes and nothing else from the manifest | `app:src/server/db/comp-redemption.ts:24-31, 38-82` READ; App proof 1 RUN |
| Term | Start plus 548 days, or later if the couple's own project carries a wedding date | `app:src/server/db/comp-redemption.ts:64-67` READ; App proof 1 RUN (548-day floor) |
| What the couple is shown from the notes | Nothing. The machine JSON is filtered out | `app:src/lib/comp-notes.ts:39`, `app:src/server/actions/comp.ts:245` READ |
| Later tier checks | Local `entitlements` row grants on its own. A shared database outage keeps valid local access | `app:src/server/db/entitlements.ts:78-85, 102` READ |

**Does any of it call Studio or read something only Studio holds? No.** App proof 1 issues a console-shaped manifest in process, claims it, reads the claim's provenance, and asserts zero network calls with all four `VENUE_ISSUANCE_*` variables deleted. RUN. The redeem action contains no write to the shared entitlements database (`app:src/server/actions/comp.ts:224-249`, READ). The two outside dependencies in the journey are Clerk (sign-in) and the Redis attempt limiter, which are the same for every plan today.

**Does anything fail because `venue_fulfilment_requests` has never seen the issuance? Not for the couple.** The App never reads that table. It lives in Studio's database.

### 2.3 What is different on the Studio side

| Studio reader | What it returns for a console-born plan | Evidence |
|---|---|---|
| `readVerifiedVenueIssuance` (used to attribute use to a venue) | `null`, because there is no fulfilment request row and the function returns early when it is missing | `studio:src/lib/venue-fulfilment/canonical.ts:38-39`; Studio proof RUN |
| `readVenueRuntimeState` | Rejects with `unavailable` before it would call the App | `studio:src/lib/venue-fulfilment/runtime-state.ts:11-13`; Studio proof RUN (runtime called 0 times) |
| `listVerifiedVenueIssuances` (the population for use reports) | `{ issuanceIds: [], nextCursor: null, complete: true }` | `studio:src/lib/venue-fulfilment/canonical.ts:9-31`; Studio proof RUN |
| `lookupRedemption`, behind `signalstudio.ie/redeem/<code>` | `{ state: "invalid" }`, shown as "That code doesn't match anything." | `studio:src/lib/redeem/lookup.ts:50-67`, `studio:src/app/redeem/[code]/page.tsx:195-208`; Studio proof RUN |

So a couple who types a console code into the Studio redeem page, or a venue that reuses a card printed with the Studio address, reaches a dead end on a perfectly good plan. The App's own comment still says couples arrive from there (`app:src/app/redeem/[code]/page.tsx:41`). **Every console link, card and email must point straight at the App.**

**A trap for whoever builds the HQ half.** If someone later copies a console plan into Studio's `license_codes` with its issuance id as the batch, and no fulfilment record, the Studio page stops saying "invalid" and starts saying a fault occurred (`state: "network_error"`), for a valid plan, without ever reaching the App. Studio proof RUN (step 5; zero network calls). The cause is `studio:src/lib/redeem/lookup.ts:70-75` routing any batch that starts `vi-` to the runtime read, which throws `unavailable`, caught at `:103-106`. A partial mirror is worse than no mirror.

### 2.4 Use by the couple

READ at `4ed9be64`, not run.

- The App records a use intent for any canonical issuance, console-born included, because `readCanonicalVenueClaim` reads the App's own manifest (`app:src/server/sponsored-use/capture.ts:40-75`; App proof 1 RUN shows the claim proof returns `sponsorId` and `eligibilityKind`).
- The App posts it to Studio and accepts only an exact `{"ok":true}` (`app:src/server/sponsored-use/delivery.ts:50-72`).
- Studio asks its own records who the venue is. `canonical()` uses `readVerifiedVenueIssuance` (`studio@4ed9be64:src/lib/sponsored-use/usage-runtime.ts:44-50`), which is `null` for a console plan (2.3).
- Studio then stores the event with `sponsorId: null`, `attributionState: "unattributed"`, `attributionReason: "canonical-proof-unavailable"`, and answers 200 (`studio@4ed9be64:src/lib/sponsored-use/verified-ingest.ts:31-45, 51-78`). The App sees success.
- Daily rollups are per `sponsorId` (`usage-jobs.ts:25-35`), so the event enters no venue's figures. The eligible population excludes the plan (`usage-runtime.ts:62-89`).
- A nightly repair re-asks the App about the oldest 100 unattributed events (`verified-ingest.ts:79-91`). Console events can never be repaired, so more than 100 of them can sit at the head of that queue and starve real repairs until they age out.
- Usage events older than 35 days are deleted (`usage-erasure.ts:24-27`).

Consequence for the console design: the "use by day and by week" strip has no source for console-born plans today. Studio's ingest cannot answer for them, and the App holds no aggregate.

### 2.5 Hazards in the journey that a console makes more likely

These exist today for operator-issued plans. A console that puts links in front of venue staff every day raises the odds.

1. **A signed-in GET redeems.** The claim runs during page render (`app:src/app/redeem/[code]/page.tsx:52-54`). A coordinator who opens the couple's link while signed in to the App consumes the plan into their own project, which also applies the wedding template to it (`app:src/server/db/comp-redemption.ts:76-80`). The console must never render the redeem link as something staff click, and the copy-link control must copy, not navigate.
2. **The code appears in a second address.** The sign-up redirect carries the code inside `redirect_url` (`app:src/app/redeem/[code]/page.tsx:48-49`). The brief allows the code in the redeem link only. Whether analytics or error reporting records that second address is NOT VERIFIED.
3. **A withdrawn plan gives the couple misleading words twice.** The sign-up page still says "`<venue>` is covering this." because `lookupSponsorByCode` does not check for withdrawal (`app:src/server/db/venue-welcome.ts:157-185`, READ). After sign-up the claim answers `expired` (App proof 4 RUN), and the copy sends them to "Signal Studio support" (`app:src/components/redeem/redeem-copy.ts:15-18`), which cannot see console plans (2.3). The right person to ask is the venue.

## 3. The manifest a console issue must build

### 3.1 Well-formed values

| Field | Rule | Evidence |
|---|---|---|
| `eligibility.kind` | Exactly `standard`, `founding` or `pilot`. `console`, `venue`, `active`, `payment_due` and the empty string are refused | `app:src/lib/venue-issuance/protocol.ts:59`; App proof 5 RUN |
| `eligibility.reference` | 3 to 160 characters matching `/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/`. No spaces, no `@`, cannot start with a colon | `app:src/lib/venue-issuance/protocol.ts:76`; App proof 5 RUN |
| `eligibility.startsAt`, `endsAt`, `issuedAt` | Safe positive integers up to 8e15 (milliseconds) | `app:src/lib/venue-issuance/protocol.ts:47-50, 60` READ |
| Window | `startsAt <= issuedAt < endsAt` | `app:src/lib/venue-issuance/protocol.ts:61`; App proof 2 RUN |
| Clock and environment | `issuedAt <= now` and `manifest.environment` equals the deployment's environment | `app:src/server/venue-issuance/store.ts:19`; App proof 2 RUN |

One finding that matters for safety: **a code value is itself a well-formed reference.** `VENUE-AAAAA-BBBBB` parses as a reference (App proof 5 RUN). The pattern does not keep a code, or anything a user typed, out of the manifest. The reference must be composed on the server from values the server already holds.

### 3.2 What readers, welcome copy and emails do with them

Nothing a person ever sees.

- **The code row.** The store writes `comp_codes.notes` with exactly these keys: `sponsor_slug`, `sponsor_name`, `source_type`, `studio_tier`, `studio_duration_days`, `venue_issuance`. No eligibility block, no reference. App proof 1 RUN.
- **Claim provenance.** `readCanonicalVenueClaim` returns `eligibilityKind` and never the reference or the code (`app:src/server/venue-issuance/canonical.ts:122`; App proof 1 RUN). The App's own proof type for usage drops even the kind (`app:src/server/sponsored-use/provenance.ts:16-20, 55-59`, READ).
- **Welcome and plan copy.** The couple-facing readers use only `sponsor_name`, `sponsor_slug` and `source_type` (`app:src/server/db/venue-welcome.ts:49-100`, `app:src/server/db/plan-summary.ts:94-102`, `app:src/server/db/couple-access-term.ts:39-55`, READ).
- **Emails.** A search of the App's source for `eligibility` finds it only in `protocol.ts:59-61, 75-76` and `canonical.ts:86-87, 122-123` (plus tests). No email path reads the sponsor name or eligibility. READ, by search.
- **Studio.** `eligibility.kind` is read at `studio:src/lib/venue-fulfilment/store.ts:102` (an audit reason for Studio's own operator fulfilments) and carried at `canonical.ts:49` for verified issuances, which a console plan never is. `reference` is read by nothing outside the parser. READ, by `git grep` at both revisions.

So the choice of `kind` and `reference` is a record-keeping choice, not a behaviour choice. That is the reason to be honest in it: the manifest is immutable and hashed (`app:src/lib/venue-issuance/protocol.ts:34`), and it is the only durable statement of why a plan was allowed to exist.

### 3.3 A value that never pretends to be payment evidence

Today the reference means "the evidence that permitted this issue". Studio fills it with a payment event id for paid venues, of the form `ev-<18 hex>` (`studio:src/lib/venue-fulfilment/store.ts:72-78`, `studio:src/lib/entitlements-db/audit-core.ts:58`), or a pilot reference for pilots (`store.ts:67-69`).

**Delegated decision (not a founder approval):**

- `reference` = `venue-console:v1:<sponsorId>:r<directory revision>`, for example `venue-console:v1:hq-sponsor_fixture-1:r1`. It names what truly permitted the issue: the directory state HQ last set for that venue. It parses (App proof 1 and 5 RUN, including a 96-character sponsor id). It cannot be mistaken for a payment event, because it does not start `ev-`. It contains no person, address or code.
- `kind` = the commercial type HQ supplied through `venue-directory` (`standard`, `founding` or `pilot`). The App does not derive it from standing. Standing words (`pilot`, `active`, `payment_due`, `cancelled`) and eligibility kinds are different vocabularies, and only HQ knows which commercial type a venue is.
- The composer lives in the console's own module. It must not live in `protocol.ts` or anywhere under `src/server/venue-issuance/`, because `app:src/lib/venue-console/flags.test.ts:62-65` fails if any of those files contains the text `venue-console`.
- This needs `organisations` to store `kind`, the window and a `revision`. ADR L60 lists the window only.

### 3.4 The window, and what the store returns outside it

Proved by App proof 2 (RUN). In every case below the store throws `VenueIssuanceError` with code `invalid`, and writes zero `comp_codes` rows and zero `meta` rows:

- `issuedAt` equal to `endsAt` (the upper edge is exclusive);
- `issuedAt` after `endsAt`;
- `issuedAt` before `startsAt`;
- `issuedAt` later than the store's clock;
- manifest environment different from the deployment's.

`issuedAt` equal to `startsAt` is accepted (the lower edge is inclusive).

Three consequences for the console.

1. **`invalid` says nothing.** It is the same code a malformed manifest gets (`store.ts:14` parses before the transaction). The console must check the window itself, in its one policy module, and return its own typed reason ("the venue's giving period has ended") before it generates any code. It should still treat a store `invalid` as a fault to report, not a message to show.
2. **The window is checked once.** It is frozen in the manifest and never read at redemption (`app:src/server/db/comp-redemption.ts:38-82` reads no manifest). A plan given on the last day of the window stays redeemable after it. That matches the delegated default that nothing already given is broken by standing.
3. **A conflict to settle before building.** ADR L133 says the window "follows the paid period" under monthly billing. The delegated default says `payment_due` does not pause giving. Those cannot both hold if the window is one paid month: the day a payment is late the window has lapsed and the store refuses every issue. **Delegated decision:** HQ sets a window that outlasts a missed payment (the allowance year is the natural choice), and standing, not the window, is what pauses giving. If HQ wants the window to be the pause, the `payment_due` default has to change, and that is a founder question (question 3).

## 4. The service secret and the single switch

### 4.1 Should console issuance require `VENUE_ISSUANCE_SECRET` and `VENUE_ISSUANCE_KEY_EPOCH`?

**No. Delegated decision.**

- The store reads no secret and no flag (`app:src/server/venue-issuance/store.ts:13-56`, READ). App proof 1 issues, claims and reads provenance with `VENUE_ISSUANCE_ENABLED`, `VENUE_ISSUANCE_ENVIRONMENT`, `VENUE_ISSUANCE_SECRET` and `VENUE_ISSUANCE_KEY_EPOCH` all deleted. RUN.
- The secret proves who an HTTP caller is (`app:src/lib/venue-issuance/service-auth.ts:20-30`). The console has no HTTP caller. Its proof of who is asking is the session and the membership row.
- Requiring it would put the HMAC key within reach of session code, which is the thing ADR L72 exists to prevent ("the App cannot sign a request to itself").
- It would add a way to fail that tells nobody anything: a venue could not give a plan because a variable used by a different caller was missing.
- A console-born plan never passes through the signed route in its life. HQ reads it through `venue-directory` (section 5), not through the issuance read.

The cost, stated so it is chosen knowingly: in an environment where the secret is unset the service route answers 503 to everyone (`app:src/server/venue-issuance/handler.ts:8`) while the console can still issue. That is consistent with ADR L80, which names the switch and the environment, not the secret.

Pin it with two tests: secret unset and switch on, the console issues; secret set and switch off, the console refuses. That shows the switch is the control and the secret is not.

### 4.2 What "single switch" needs in code

**How it is true today.** The store has no gate. The only gate is in the handler (`handler.ts:8`), fed by the route (`app:src/app/api/internal/venue-issuance/route.ts:12-13`): `VENUE_ISSUANCE_ENABLED === "true"` and an environment of `internal_test` or `production`. The switch stops all issuance only because the handler is the store's only caller. I confirmed that by search: the one non-test importer of the issuance store is `handler.ts`, and `signIssuanceRequest` is imported by test files only. READ, by search.

**What changes.** The console becomes a second caller of a function that checks nothing. From then on the sentence is true only if the code makes it true. `canVenueConsoleIssue` already repeats the expression (`app:src/lib/venue-console/flags.ts:58-67`, pinned by `flags.test.ts:28-39`), but it returns a boolean only and nothing calls it yet (search for callers outside `flags.ts` and tests returned nothing).

What is needed:

1. **One helper that returns the environment as well as the answer.** Shape: `{ on: false } | { on: true, environment: "internal_test" | "production" }`, computed exactly as the route does (`route.ts:12-14`). The console takes the manifest's `environment` and the store's `environment` argument from this one value and from nowhere else. If the console chose both itself, the fence at `store.ts:19` would compare a value with itself.
2. **Checked at action time.** Inside the server action, immediately before the store call. Not only when the page renders: the switch can move between render and submit.
3. **Issue and withdraw both.** ADR L76 says "every issue and withdrawal requires all of". The route gates all three operations the same way.
4. **Console reads are not gated by it.** The register must still show plan states with issuance off, and `VENUE_CONSOLE_ENABLED` off must never break an issued plan or a redemption. Read through the canonical readers, not through the store's `read` operation, so the store has exactly two callers.
5. **The route does not import the helper.** The route must not change (ADR L72), it may not contain the text `venue-console` (`flags.test.ts:64`), and it is one of the files pinned by hash in `experience/critical-fixtures.json` (per the critic map, 2.8; NOT VERIFIED by me). So there are two copies of one rule, and they need a test that they cannot drift.
6. **The drift test is behavioural, not a text match.** For a matrix of environments (switch unset, `"true"`, `"TRUE"`, `"1"`, environment unset, `nonsense`, `internal_test`, `production`), call the real route's `POST` in process with a valid synthetic secret and an unsigned JSON request, and call the helper. The route answers 503 exactly when the helper says off (`handler.ts:8`), and 401 exactly when it says on (`handler.ts:25`). `app:src/server/venue-issuance/composition.test.cjs:42-50` is the precedent for calling the real route in process.
7. **A structural pin on who may call the store.** The only non-test files that import `executeVenueIssuance` are `handler.ts` and exactly one console module. That module exports only wrappers that check the helper first.
8. **A structural pin on the signer.** No non-test file under `src/` imports `signIssuanceRequest`, and no console file mentions `VENUE_ISSUANCE_SECRET` or `VENUE_ISSUANCE_KEY_EPOCH`. The critic map notes this half of the ADR's pin does not exist yet (2.15).
9. **A zero-rows test.** Switch unset: a console issue returns a typed refusal, and `comp_codes`, `meta`, plan rows and events are all unchanged. `app:src/server/venue-issuance/store.test.ts:60-74` is the idiom.
10. **What the switch must never stop.** Redemption, an issued plan, the console's reads, and `venue-directory`. HQ must be able to set a venue to `cancelled` while issuance is off. Today `VENUE_ISSUANCE_ENABLED` is read in two places only: `route.ts:12` and `flags.ts:64` (search, READ). Keep it that way plus the one helper.

`VENUE_CONSOLE_ENABLED` is a second, narrower gate. Off, it rejects console writes. It is not the switch that stops all issuance, because the service route still issues with the console off.

## 5. `venue-directory`

Nothing called `venue-directory` exists in either repository. A search of `src` and `scripts` in the App at HEAD, and in Studio at `1f77d0e0`, at `4ed9be64` and on the records branch, returns nothing. **Every shape below is a proposal**, made as a delegated decision.

### 5.1 Why it cannot lean on the existing signed service

- The existing `read` needs `issuanceId` and `manifestHash` (`app:src/lib/venue-issuance/protocol.ts:24`). HQ has neither for an issuance the console made. With the wrong hash the service answers 409 `{"error":"conflict"}`. App proof 3 RUN.
- With the right hash it answers 200 and the body contains each code's fingerprint. App proof 3 RUN. A fingerprint is `sha256("venue-code:v1:" + code)` with no secret in it (`protocol.ts:33`), over a space of about 2^49.5 codes (`app:src/server/actions/comp.ts:100-101`). That is within reach of offline guessing, so a fingerprint should be treated as the code. (The time it would take is my arithmetic from a general-knowledge hash rate, NOT VERIFIED.) Today that is acceptable because Studio already holds the codes it issued. For console plans HQ holds no code, and the directory must not hand it the next best thing.
- **The directory must never return a manifest hash either.** Whoever holds the hash and the issuance secret can call the existing `withdraw` (`store.ts:36-53`), which would withdraw a venue's plan with no console event and no allowance accounting.

### 5.2 Purpose separation

| Thing | Issuance (exists) | Directory (proposed) |
|---|---|---|
| Path | `/api/internal/venue-issuance` | `/api/internal/venue-directory` |
| Purpose label in the signed bytes | `venue-issuance.v1` (`service-auth.ts:10`) | `venue-directory.v1` |
| Headers | `x-venue-issuance-timestamp`, `-epoch`, `-signature` | `x-venue-directory-timestamp`, `-epoch`, `-signature` |
| On switch | `VENUE_ISSUANCE_ENABLED` | `VENUE_DIRECTORY_ENABLED`, exactly `"true"`, off everywhere by default, development included |
| Secret | `VENUE_ISSUANCE_SECRET` | `VENUE_DIRECTORY_SECRET`, at least 32 characters |
| Key epoch | `VENUE_ISSUANCE_KEY_EPOCH` | `VENUE_DIRECTORY_KEY_EPOCH`, same character rule |
| Replay window | 300,000 ms, no nonce (`service-auth.ts:27`) | Its own constant, same value, plus revision ordering (5.4) |
| Body limit | `MAX_ISSUANCE_BODY_BYTES = 24_576` (`protocol.ts:7`) | Its own `MAX_DIRECTORY_BODY_BYTES`, about 4,096. The largest command is a provision with one address and one name |
| Signer and verifier | `service-auth.ts` | Its own file. Do not generalise the issuance signer: that file is pinned and scanned, and the copy is about 25 lines |

Rules that go with the table:

- **Refuse to run on a shared secret.** The handler answers 503 when the directory secret equals `VENUE_ISSUANCE_SECRET`, `SPONSOR_USAGE_SERVICE_SECRET` or any other internal-route secret. The precedent is `validIssuanceAuth`, which refuses when the issuance secret equals the usage secret (`service-auth.ts:5-8`), and three other routes already read the issuance secret only to compare it with their own (`app:src/app/api/cron/sponsored-use/route.ts:16` with `app:src/server/sponsored-use/delivery.ts:57`; `app:src/app/api/internal/sponsored-use/provenance/route.ts:17` with `app:src/lib/sponsored-use/service-auth.ts:19-20`; `app:src/server/sponsor-report/proxy.ts:19, 72`). READ.
- **A different purpose label matters even if someone does share a secret by mistake.** A signature made for the issuance path cannot verify on the directory path, because the label and the path are both inside the signed bytes.
- **One shared name, deliberately: the environment label.** The directory should read `VENUE_ISSUANCE_ENVIRONMENT` as the deployment's one label. The organisation it writes feeds manifests whose environment must equal the issuance environment (`store.ts:19`). Two labels that could disagree would make every issue fail `invalid`. The directory must not read `VENUE_ISSUANCE_ENABLED`.
- **Independent of both other switches.** It works with `VENUE_CONSOLE_ENABLED` off and with `VENUE_ISSUANCE_ENABLED` unset.
- **Where the files go.** `src/app/api/internal/venue-directory/route.ts`, `src/server/venue-directory/`, `src/lib/venue-directory/`. Not under `src/server/venue-issuance/` or `src/lib/venue-issuance/`: `flags.test.ts:57-65` scans those directories.

### 5.3 Requests

One `POST`, a JSON body, an `operation` field, exact key sets (an unknown or missing key is `invalid`, as `protocol.ts:55` does), and `null` for absent values. Example values are invented.

**Provision an organisation and invite its first owner**

```json
{ "operation": "provision", "environment": "internal_test",
  "sponsor": { "sponsorId": "hq-sponsor_fixture-1", "sponsorSlug": "fixture-venue", "sponsorName": "Fixture House" },
  "terms": { "revision": 1, "standing": "pilot",
             "eligibility": { "kind": "pilot", "startsAt": 1796083200000, "endsAt": 1827619200000 },
             "allowance": 80 },
  "owner": { "email": "owner@fixture-house.example" } }
```

- `sponsorId` is the shared `sponsors.id`, the same id Studio puts in its own manifests (`studio:src/lib/venue-fulfilment/store.ts:93`). `sponsorSlug` must equal HQ's slug, or HQ's redeemed figures will not count the plans (6.1).
- Keyed by `sponsorId`. The App stores a hash of the canonical command, never the command, because the command holds an address.
- The same bytes again return the same readback and send no second invitation. The same `sponsorId` with different content is 409 `conflict`.
- The response never contains the invitation link or its token. The invitation leaves through an injected sender.
- `allowance` is a number or `null`. No price appears anywhere.

**Set standing, eligibility window and allowance**

```json
{ "operation": "set_terms", "environment": "internal_test", "sponsorId": "hq-sponsor_fixture-1",
  "terms": { "revision": 2, "standing": "active",
             "eligibility": { "kind": "standard", "startsAt": 1796083200000, "endsAt": 1827619200000 },
             "allowance": 80 } }
```

- The whole `terms` object is replaced. One revision orders all three values. HQ raises an allowance by sending a higher number with the next revision.
- `standing` is one of `pilot`, `active`, `payment_due`, `cancelled` (`app:src/lib/venue-console/model.ts:72-73`).
- A standing change writes a `standing_changed` event with `from` and `to` (`model.ts:298`).

**Read an organisation**

```json
{ "operation": "read_organisation", "environment": "internal_test", "sponsorId": "hq-sponsor_fixture-1", "reader": "reconcile" }
```

**Read console-issued plans**

```json
{ "operation": "read_plans", "environment": "internal_test", "sponsorId": "hq-sponsor_fixture-1", "cursor": null, "reader": "reconcile" }
```

- `reader` is `reconcile` (a machine keeping counts in step; writes nothing) or `operator` (a person in HQ looking at a venue; writes one `hq_view` event, which has no payload, `model.ts:299`). ADR L94 makes an operator's read an event. A nightly count is not an operator's read, and writing an event for each would bury the real ones.

### 5.4 Replay and ordering

The existing service has no nonce. Its defence is that every command is idempotent. The directory needs the same property by construction, because a captured request can be replayed for five minutes:

- `provision`: idempotent on `sponsorId` and the stored hash.
- `set_terms`: applied only when `revision` is greater than the stored one. Equal with the same content returns the readback. Equal with different content, or lower, is 409. Without this, a replayed older call could switch a cancelled venue back on (the critic map raises the same point at 3.9).
- `read_*` with `reader: "operator"`: the event's id is derived from the sponsor and the signed timestamp, so a replay writes nothing new.

### 5.5 Responses

Errors are a fixed vocabulary with `cache-control: no-store`, as `handler.ts:6` does: 503 `unavailable`, 401 `unauthorized`, 400 or 413 `invalid`, 404 `not_found`, 409 `conflict`. An unknown sponsor and a sponsor provisioned under the other environment both answer `not_found`.

**Organisation readback** (returned by `provision`, `set_terms` and `read_organisation`):

```json
{ "version": 1, "checkedAt": 1796169600000,
  "organisation": {
    "sponsorId": "hq-sponsor_fixture-1", "sponsorSlug": "fixture-venue", "sponsorName": "Fixture House",
    "environment": "internal_test", "provisionedAt": 1796083200000,
    "terms": { "revision": 2, "standing": "active",
               "eligibility": { "kind": "standard", "startsAt": 1796083200000, "endsAt": 1827619200000 },
               "allowance": 80 },
    "allowanceYear": { "startsAt": 1796083200000, "endsAt": 1827619200000, "counted": 1, "remaining": 79 },
    "members": { "owners": 1, "coordinators": 0, "viewers": 0 },
    "firstOwnerInvitation": "accepted" } }
```

- `allowanceYear` comes from the same single policy module the console uses, so HQ and the venue can never see different numbers.
- `members` is counts only. `firstOwnerInvitation` is `none`, `pending`, `accepted` or `expired`.
- No address, no name of a person, no invitation link or token.

**Plans page** (returned by `read_plans`):

```json
{ "version": 1, "checkedAt": 1796169600000, "sponsorId": "hq-sponsor_fixture-1",
  "plans": [
    { "licenseCodeId": "vlc-00000000000000000000000000000001", "issuanceId": "vi-cccccccccccccccccccccccccccccccc", "issuedAt": 1796090000000, "state": "claimed" },
    { "licenseCodeId": "vlc-00000000000000000000000000000002", "issuanceId": "vi-cccccccccccccccccccccccccccccccc", "issuedAt": 1796090000000, "state": "withdrawn" } ],
  "nextCursor": null, "complete": true }
```

- `state` is `available`, `claimed` or `withdrawn`, from the canonical readback (`protocol.ts:26`), which is where the truth lives. Recommend a fourth visible state, `conflict`, for an issuance whose stored manifest no longer verifies, so one bad record does not fail a whole page.
- Ordered by insertion with an opaque cursor, the same shape Studio already uses for its own lists (`{ ..., nextCursor, complete }`, Studio proof RUN shows that shape).
- **Never in this response:** a code, a fingerprint, a manifest hash, a label, a wedding date, any address, a user id, a project id, or the day a couple started.

### 5.6 Gaps in the ADR's verb list

1. **A first invitation that expires or went to a mistyped address cannot be recovered.** Nor can a venue whose only owner was erased. The four operations have no way to invite again. Smallest fix: a fifth operation, `invite_owner`, allowed only while the organisation has no owner. It replaces any pending invitation.
2. **Name and slug are frozen at provision.** They are also frozen inside every issued manifest and code row. Renaming a venue needs a decision about old plans before it needs a verb.
3. **The allowance year's start is not on the wire.** The delegated default is the day the venue joined. The proposal uses the App's own provision time and returns it as `provisionedAt`. A venue that really joined earlier cannot be backdated without a field.

### 5.7 What a structural test should pin

1. The directory route, handler and store import nothing from authentication. Same expression as `flags.test.ts:76`.
2. The purpose label, the path, the three header names and the three variable names all differ from the issuance ones. Compare the constants.
3. Directory files contain no `VENUE_CONSOLE_ENABLED` and no `VENUE_ISSUANCE_ENABLED`, and import nothing from the console's flags.
4. No non-test file under `src/` imports the directory signer. The App never calls itself. The same pin for `signIssuanceRequest` (4.2 item 8).
5. Directory files live outside `src/server/venue-issuance/` and `src/lib/venue-issuance/`.
6. **An exact key allowlist per response.** Do not reuse the venue-facing forbidden pattern here: `licenseCodeId` contains "code" and would trip it (`app:src/lib/venue-console/model.ts:218-219`, a substring match per the audit-tests map, 6.3). HQ's allowlist and the venue's are different lists on purpose, and no venue-facing response may contain `licenseCodeId`.
7. **A value scan as well as a key scan.** Seed a plan with a known code, fingerprint, manifest hash, label, typed address, wedding date, user id, project id, invitation token and owner address. Assert none of those values appears in any directory response body.
8. **A golden signature vector.** A fixed secret, epoch, timestamp and body, with the expected signature and the expected command hash, kept in a JSON file the Studio half can copy byte for byte when it is built.
9. With nothing configured, the real route's `POST` answers 503 and writes nothing. Only `POST` is exported.
10. The route handler reads the other secrets only to compare them, and passes none of them on.

### 5.8 What a rehearsal script inside the App repo can do

The Studio caller is not built. A rehearsal inside the App can play HQ, because the App owns the signer's definition and the handler.

**How it is built.** Follow the two precedents already in the repository: a small runner that starts the test with an allowlisted environment and synthetic secrets (`app:scripts/sponsored-use/run-venue-rehearsal.mjs:11-13`), and a test that forbids `fetch` and calls a real route export in process (`app:src/server/venue-issuance/composition.test.cjs:23, 42-50`). The database is `freshFileDb()` (`app:src/server/db/memory-test-db.ts:75-101`), a temporary file with every migration from `0014_` applied. Either register the test in the stage list or run it from its own package script; an unregistered test does not run (audit-tests map, 6.6).

**The walk.** The script signs each command with the directory signer and calls the handler in process with an injected service: database, synthetic secret, `internal_test`, a fixed clock, and a sender that captures the invitation instead of sending it.

1. Provision Fixture House. Expect 200, standing as sent, invitation `pending`, no members.
2. Send the same bytes again. Same readback. The sender was called once in total.
3. Same `sponsorId`, different name. Expect 409.
4. Take the captured invitation and accept it through the console's own accept function as an invented person. `read_organisation` shows one owner.
5. Give two plans through the console's server function, not over HTTP.
6. An invented couple claims one through `claimCompEntitlement`.
7. The console withdraws the other.
8. `read_plans` returns two rows, `claimed` and `withdrawn`. The value scan of 5.7 item 7 passes.
9. `read_organisation` shows the allowance figures the policy module predicts: the started plan counts, the withdrawn one has gone back.
10. `set_terms` with the next revision and `cancelled`. A console issue is refused with a typed reason. The started plan still resolves to its tier. The directory still reads.
11. Replay the earlier `set_terms`. Expect 409, standing unchanged.
12. `set_terms` back to `active` with a higher allowance. Giving works again.
13. Authentication: change one signed element at a time (method, path, a query string, a timestamp 300,001 ms out, the epoch, one body byte, the signature, a signature made with the issuance label, the issuance header names). Each is 401 and no row count changes. The idiom is `app:src/server/venue-issuance/store.test.ts:60-74`.
14. An oversized body is 413. A wrong content type is 400.
15. Switches: with `VENUE_ISSUANCE_ENABLED` unset the console's issue is refused and writes nothing, while the directory, the couple's claim and the console's reads all still work. With `VENUE_DIRECTORY_ENABLED` unset the real route answers 503 and the console still works.
16. Print a summary of counts and states only. No code, token or address.

**What it cannot stand in for.** That Studio produces the same bytes (the golden vector of 5.7 item 8 narrows this, and a paired run closes it). How Studio's client treats origins and redirects. That two deployments hold the same secret and the same environment label. Clock skew between two hosts. Real email. HQ's operator roster gate (`studio:src/lib/venue-fulfilment/store.ts:19-25`). Whether HQ actually reconciles its issued count from `read_plans`. The Redis attempt limiter.

## 6. Other things on the Studio side a console-issued plan would surprise

### 6.1 HQ's numbers stop adding up

- HQ's "issued" is a count of `license_codes` rows (`studio:src/lib/partners/stats.ts:79-86`). The console never writes there.
- HQ's "redeemed" comes from the App's partner statistics, counted by `json_extract(notes, '$.sponsor_slug')` (`app:src/app/api/internal/partner-stats/route.ts:73-76, 104-112`). A console plan is counted there whenever its slug equals HQ's.
- So a venue can show more redeemed than issued. Remaining and drift are worked out from `codesIssued` and `codeAllotment` (`studio:src/lib/hq/access.ts:147, 161`, `studio:src/lib/account/live/project-venue-access.ts:187-191`), which the console never touches.

### 6.2 Two allowances that do not know about each other

Studio's operator path limits by `codeAllotment` against `codesIssued` (`studio:src/lib/venue-fulfilment/store.ts:80-85`). The console limits by the organisation's allowance. A plan issued by the operator script is invisible to the console and is not counted in the venue's 80. A plan issued by the console is not counted against Studio's allotment. Until HQ reconciles from `read_plans`, a venue served both ways can receive more than either limit. **Delegated decision to propose:** once a venue is provisioned in the console, the operator script is not used for it.

### 6.3 The operator path cannot serve a monthly venue anyway

Studio's paid check wants exactly one payment event of the fixed annual amount whose term ends 365 days after it was paid (`studio:src/lib/entitlements-db/venue-payment-proof.ts:22-25`, used at `store.ts:72-78`). A non-pilot venue billed monthly is refused as `invalid`. For such a venue the console is the only way to give a plan. That is a reason to get the directory right, not a problem with it.

### 6.4 A console plan cannot be honestly copied into Studio's tables

`license_codes.code` is required and unique (`studio:src/lib/entitlements-db/schema.ts:394`), and HQ never receives a console code. `venue_fulfilment_requests` requires an operator id and name and a request body (`schema.ts:926-943`), and no operator made the request. Any copy would have to invent values. A partial copy breaks the public page (2.3). HQ needs a second source it reads, as ADR L131 says, not a mirror.

### 6.5 The spent code value already reaches the shared database and an HQ screen

A daily sweep in the App copies every live local grant into the shared entitlements database with `source: "compliments"` and `sourceRef` set to the grant's note, which is `comp:<CODE>` (`app:src/server/db/reconcile-entitlements.ts:20-21, 74-84`; note written at `app:src/server/db/comp-redemption.ts:74`). HQ renders `sourceRef` on its entitlements page (`studio:src/app/hq/entitlements/[lookup]/page.tsx:141`). This is existing behaviour for every venue code, and console plans inherit it.

Three things follow.

- ADR L93 says the console never writes into `signal-entitlements`. True of console code. Not true of the plan: once started, a row for it appears there by this sweep.
- The brief says codes never appear anywhere but the redeem link. A spent code is no longer a credential, but its value sits in a second database and on a screen. If the write fails, the error object is logged (`reconcile-entitlements.ts:89-92`); whether that error carries the parameters is NOT VERIFIED.
- The row arrives as `compliments`, not `venue_edition`, with no sponsor. HQ's wedding-date tool refuses anything that is not `venue_edition` (`studio:src/lib/entitlements-db/codes.ts:626`). To HQ a started console plan looks like an unattributed gift.

### 6.6 HQ's revoke button does not end a started plan

The decision record says that after a couple starts a plan "only HQ can end it". As the code stands, HQ cannot.

- HQ's revoke sets the shared row's status to `revoked` (`studio:src/lib/entitlements-db/writes.ts:188-221`).
- The App reads only active shared rows (`app:src/lib/entitlements-shared/reads.ts:129-143`), but the local grant is considered on its own and still grants the tier (`app:src/server/db/entitlements.ts:78-85`).
- The sweep does not put the shared row back (`app:src/lib/entitlements-shared/writes.ts:32-45` returns the existing row whatever its status), so HQ keeps showing "revoked" while the couple keeps access.
- I found no App writer that ends a started comp grant. Epoch-zero expiry is written only for purchases (`app:src/server/stripe-access.ts:126, 201`) and for unclaimed code withdrawal (`store.ts:49`).

This gap exists today for every plan redeemed in the App. The console does not create it, but ADR-009 and the decision record lean on it. If HQ must be able to end a started plan, that is a sixth directory operation and a new App writer, and it should be designed with care for the couple, not added quietly.

### 6.7 Use reports leave console plans out

Covered in 2.4. The summary: monthly reports and any figure Studio derives from usage exclude console-born plans, and more than 100 unrepairable events can hold up the nightly repair of real ones.

### 6.8 Identity must line up exactly

The manifest's `sponsorId` must be the shared `sponsors.id`, and its `sponsorSlug` must equal HQ's slug, or HQ's redeemed counts and any later reconciliation miss the plans. Both are frozen in every issued manifest and code row. A rename in HQ after the first plan splits a venue's figures.

### 6.9 The App's report proxy points at a Studio route that is not there

`app:src/server/sponsor-report/proxy.ts` proxies to Studio's `/api/sponsor-programmes/...` and is enabled only for `internal_test`. I found no such route in Studio at either revision read. Not a console problem, but it is the path someone would reach for to feed the "use by week" strip, and it has nothing behind it.

## 7. Delegated decisions made in this report

All are delegated decisions under the approved programme. None is a founder approval, and none touches founder questions 2 to 9 or ADR-009 section 5.

1. Console issuance does not require, and does not read, the issuance service secret or key epoch (4.1).
2. `VENUE_ISSUANCE_ENABLED` with a valid environment gates console issue and withdraw at action time, through one helper that also supplies the environment; console reads and the directory are not gated by it (4.2).
3. `eligibility.reference` is `venue-console:v1:<sponsorId>:r<revision>`, composed on the server; `eligibility.kind` is supplied by HQ (3.3).
4. The eligibility window outlasts a missed payment; standing is what pauses giving (3.4). The alternative needs the founder.
5. `venue-directory` has its own path, purpose label, headers, switch, secret, key epoch, replay constant and body limit, shares only the environment label, and refuses to run on a shared secret (5.2).
6. Mutations are ordered by a revision; provision is idempotent by sponsor and stored hash (5.4).
7. Directory responses never carry a code, fingerprint, manifest hash, label, date, address, user, project or invitation token (5.5).
8. `reader` distinguishes a machine reconcile from an operator's look, and only the second writes `hq_view` (5.3).
9. Proposed, not built: an `invite_owner` operation for an ownerless organisation (5.6), and a rule that a provisioned venue is no longer served by the operator script (6.2).

## 8. Not verified

1. Studio's usage ingest behaviour for a console plan (2.4) was read at `4ed9be64` and not run. The usage ingest does not exist in the Studio worktree I could run tests in.
2. No paired App and Studio rehearsal was run. `studio:src/test/venue-app-worker.ts` was not read.
3. Whether analytics or error reporting records the sign-up address that carries the code in `redirect_url` (2.5).
4. Whether the libSQL error logged at `app:src/server/db/reconcile-entitlements.ts:89-92` includes statement parameters (6.5).
5. The time to recover a code from its fingerprint (5.1). The space size is from the App's own comment; the rate is general knowledge, not measured.
6. That `experience/critical-fixtures.json` pins the issuance route and service files by hash (4.2 item 5). Taken from the critic map.
7. The transaction mode of the production libSQL client.
8. Whether a shared golden vector already exists for the issuance protocol between the two repositories.
9. How Studio's issuance client handles origins and redirects.
10. `app:src/server/venue-issuance/erasure.test.ts` was not read. What erasing a couple does to a console plan's state as HQ would read it is therefore not covered here.
11. The other agent's `app:src/server/venue-console/__spike__/` files were not read.
12. Of the eight maps, I read `signed-services.md` in full, `venue-issuance.md` sections 1 and 8 to 17, and the short versions, risks and open questions of `email.md`, `redemption-entitlement.md`, `schema-migrations.md`, `auth-server.md`, `audit-tests.md` and `ui-shell.md`. I read the parts of `critic.md` that concern HQ and the directory. I did not read the remaining sections.
13. No `venue-directory` code exists. Sections 5.2 to 5.8 are designs, and nothing in them has been run.
14. The full `pnpm test` was not run, by instruction.
