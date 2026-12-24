# app: app.signalstudio.ie

The signed-in Signal Studio product and the venue console. This repo is PUBLIC: use invented venues and couples only, and don't commit prices, targets or private material (see the workspace `AGENTS.md`).
Read `brand/DESIGN.md` in the workspace root before UI work. Base design tokens come from the npm package `signal-ds`; change those in the `signal-design-system` repo. The app's own layer over them is `src/ds/v3.css` and `src/ds/theme-overrides.css`, edited here.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Rules that bite

- Database: never run `drizzle-kit push` or `migrate` against production. The only ways in are `pnpm db:migrate` (receipt-backed) and the `db-migrate-encrypted` workflow. The old `db-migrate` workflow is retired and stays off. Timeline has its own pair, `pnpm timeline:db:migrate` and `timeline-db-migrate-encrypted`. `pnpm db:contract` is the pre-flight check. Details are in `DEPLOY.md` section 4.
- URLs and names: every signed-in page is at `/{wedding}/{page}`. Build links with `weddingUrl` (or `WeddingLink` and `useWeddingUrl` in a component) and the page constants in `src/lib/product-urls.ts`. Never type a hostname, a route, `/app/` or `workspaceId`. The full contract is in `docs/SUITE_URL_AND_NAMING_CONTRACT.md`.
- Don't put a test file inside a folder with brackets in its name, such as `[wedding]`: `node --test` reads the brackets as a pattern, runs nothing and reports success.
- The venue console (`/venue`, `src/components/venue`, `src/server/venue-console`) sits behind `VENUE_CONSOLE_ENABLED`. An operator sets up each venue at `/venue/set-up`; there is no venue sign-up. A venue may see only what `src/lib/venue-console/types.ts` lists, so adding a field there is a privacy decision for the founder.
- Notes and Inbox are retired (21 Dec 2026). Do not rebuild them or list them as products. Their old addresses open Home. Their data stays on purpose: `src/modules/notes` is data custody for account export and erasure only, and the Notes database, the `notifications` table and `tasks.source_note_id` are kept (see `drizzle/MIGRATIONS.md`).
- Before invite, sharing, guest or template work, read `docs/COLLABORATION_LOOP.md`.
- A product change that alters a decision, risk or feature gets a matching Studio HQ record in the same cycle (`studio/content/hq/...`).

## Checks

- Run the narrowest stage that covers the change (`pnpm test:<stage>`), plus `pnpm typecheck`.
- Use the PR's `verify` CI run as whole-suite evidence; its jobs run in parallel and take about four minutes.
- To merge and deploy, use `pnpm ship <pr>`, or `pnpm ship <pr> <pr> ...` to check and deploy several as one train. Do not hand-roll merge or deploy scripts. See DEPLOY.md section 0.
- UI gets a rendered check at 1920x1080 and 390x844 with a clean console. Demo mode exists for screenshots.

## North star

Experience first, then design, then utility. Someone who has never used a project tool understands the surface unaided; `pnpm first-contact:language` checks the words.
