# Venue console proof folder

This folder holds the text evidence that `../DESIGN.md`, `../BUILD-PLAN.md` and `../decisions.md` cite by file name. A bare file name in a citation in those documents is a path inside this folder. WP-RECORDS committed it on 3 December 2026.

The App repository is public. Every file here was read in full before it was committed and checked for real venue names or lists, real codes or fingerprints, real addresses, secrets, prices, private material and machine paths. What was changed to pass that check is listed below. The three candidate designs were first kept back because they had not been read in full; a second pass the same day read each in full and committed them, so no file is kept privately now for want of a full read. What is left out by design is listed at the end. Nothing in this folder is a founder approval; the founder's answers live in `../decisions.md`.

All venues, couples, people and addresses in these files are invented (for example Glenmara House, Fixture House, `*.example` and `example.invalid` addresses). Codes in the scripts are generated at run time and never printed.

## What is here

### Reports

| File | What it is | Cleaned |
|---|---|---|
| `design-invariants.md`, `design-journeys.md`, `design-operations.md` | The three candidate designs, as the judges read them. `../DESIGN.md` starts from `design-invariants.md` and wins wherever they differ. Founder inputs they quote are recorded in `../decisions.md` | `design-invariants.md`: the founder's name in the planned receipt text (section 2.4) now reads "Founder". `design-journeys.md`: the founder's first name in two rows of the journey table (section 7.1) now reads "An operator" and "The operator". `design-operations.md`: the App worktree path (line 6) and the line that sends proof commands to the worktree now read `<App checkout>`. Nothing else changed in any of the three |
| `judge-correctness.md`, `judge-safety.md`, `judge-buildability.md` | The three judges' reviews of the three candidate designs | Local folder paths rewritten as proof-folder or checkout names (`judge-safety.md` needed no change) |
| `critic-gaps.json` | The completeness critic's findings | One sentence that spoke of a real venue list now reads "any real venue list", with Glenmara House marked as invented; a local fetch time now reads as the date only |
| `prove-atomicity.md` | One transaction for the issuance, the plan rows and the event row (spike source in its appendix) | Checkout and scratch paths rewritten; the type-check output shows `<App checkout>` for the checkout's absolute path |
| `prove-critic-followups.md` | Follow-ups to the critic map | Checkout and scratch paths rewritten |
| `prove-erasure-scope.md` | What the new tables add to erasure, export and the tenant-scope gate | Checkout, lab and scratch paths rewritten |
| `prove-screen-contract.md` | What each screen of the console needs from the server | Checkout, lab and scratch paths rewritten |
| `prove-started-day.md` | Where and when the started day is written | Checkout, lab and scratch paths rewritten |
| `prove-studio-side.md` | The Studio side of a plan issued by the console | Checkout and scratch paths rewritten |
| `prove-use-source.md` | Whether a venue-safe source for use by day exists | Checkout paths rewritten |
| `venue-map/audit-tests.md`, `auth-server.md`, `critic.md`, `redemption-entitlement.md`, `schema-migrations.md`, `signed-services.md`, `ui-shell.md`, `venue-issuance.md` | The code maps of the App (and the completeness critic's map) that the design was written from | Local absolute paths rewritten as checkout names or proof-folder paths; each carries a line saying so |
| `venue-map/email.md` | The code map of the App's email paths | As above, and the address quoted from the example log line in `src/server/operational-log.ts:57` now reads `glenmara.example` (the source line itself is unchanged) |

`prove-critic-followups.md` no longer marks `venue-map/critic.md` as kept privately, because it is now here.

### Scripts and saved output

The scripts were run where their reports say, before they were copied here. They were not run again from this folder. Each copied script carries a header saying what was changed; in every case a path changed, so that the script finds the App from its place in this folder, and in `judge-probes/json-join.mjs` the free-text note of one invented comp code was also reworded to name no one (it is still free text, which is all the probe needs). Two scripts also carry a lint line, for that file only, because the App's `pnpm lint` covers this folder: `attack-probes/last-reader/scrub-size.cjs` loads modules with `require`, as it did when it ran, so its first line turns off `@typescript-eslint/no-require-imports`; `use-source-probes/use-query-check.mjs` names a plain query helper `useByPeriod`, which the React hooks rule mistakes for a hook, so its first line turns off `react-hooks/rules-of-hooks`. Neither line changes what the probe does.

| File | Cited by |
|---|---|
| `spike-0048-sql.mjs` | DESIGN.md section 2 (committed earlier) |
| `spike-sequential-savepoints.mjs` | DESIGN.md decision 2. Its header says not to run it inside the repository |
| `probe-json.mjs` | `judge-safety.md` |
| `probe-code-shape.cts` | `prove-critic-followups.md` sections 8 and 11 |
| `_work/judge-ref-probe.ts` | DESIGN.md decision 5. Its import is extensionless so the App's typecheck resolves it |
| `_work/probe-json-hint.mjs`, `_work/probe-json-use.mjs` | DESIGN.md |
| `judge-probes/apply-design-sql.mjs`, `judge-probes/json-join.mjs` | DESIGN.md (the first) and `judge-correctness.md` (both) |
| `use-source-probes/use-query-check.mjs`, `use-source-probes/gate-check.mjs` | `prove-use-source.md`. The folder was first called `use-source-scratch/` |
| `attack-probes/amend/checks.mjs`, `apply-amended-sql.mjs` and their `.out.txt` | DESIGN.md (committed earlier) |
| `attack-probes/amend/hint-plan.mjs`, `hint-plan.out.txt` | DESIGN.md |
| `attack-probes/gates/skeptic-gates-6-rebuild.mjs`, `.out.txt` | DESIGN.md. The saved output ends at the probe's last printed line; the cleanup stack trace that followed (an `EBUSY` from removing its temporary folder on Windows) was cut, and a closing line says so |
| `attack-probes/last-reader/notes.txt`, `scrub-size.cjs`, `scrub-size.out.txt` | DESIGN.md. In `notes.txt` a local fetch time now reads as the date only |

## What is not here, and why

No file is kept privately now for want of a full read. The three candidate designs, `design-invariants.md`, `design-journeys.md` and `design-operations.md` (about 600 KB together), were first left out because they had not been read in full for the public-repository check. On 3 December 2026 a second pass read each in full, an independent audit read each again, and they were committed with the changes listed above; WP-RECORDS is now complete for them. They still name some files a reader of this repository cannot open: Studio records such as ADR-009 and the HQ decision, and the design lab's files under `LAB/`.

Not committed by design:

- test files and type-checked scratch named by the reports: `_work/started-day-proof.test.ts`, `_work/started-day-fk-probe.test.ts`, `studio-side-proof/`, `erasure-scope-probes/`, `_work/screen-contract-*`, `atomicity-spike-src/` (its source is printed in the appendix of `prove-atomicity.md`) and `tsconfig.spike-dryrun.json`. The App's typecheck includes every `.ts` file in this folder and its test tooling finds `.test.ts` files, so these were left out rather than adapted. The one `.ts` probe that is committed, `_work/judge-ref-probe.ts`, had its import rewritten so that it type-checks where it stands (above);
- `skeptic-c4-reoff.mjs`, which DESIGN.md cites as read by the review and not re-run;
- `attack-survived.json`, the attack round's raw record, which no document cites;
- databases, generated folders and earlier drafts of DESIGN.md (D59).
