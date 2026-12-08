# app: app.signalstudio.ie

The signed-in Signal Studio product and the venue console. This repo is PUBLIC: use invented venues and couples only, and don't commit prices, targets or private material (see the workspace `AGENTS.md`).
Read `../brand/DESIGN.md` before UI work. Design tokens are vendored at `src/ds/tokens.css` from `scripts/ds-vendor.mjs`. Never hand-edit that file.

<!-- BEGIN:nextjs-agent-rules -->
This is not the Next.js you know: APIs and conventions differ from training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Rules that bite

- Database: never run `drizzle-kit push` or `migrate` against production. The only ways in are `pnpm db:migrate` (receipt-backed) and the `db-migrate` workflow. `pnpm db:contract` is the pre-flight check. Details are in `DEPLOY.md` section 4.
- URLs and names: use the constants in `src/lib/product-urls.ts`, never a typed hostname or route. The full contract is in `docs/SUITE_URL_AND_NAMING_CONTRACT.md`.
- Venue console work sits behind `VENUE_CONSOLE_ENABLED`. Nothing in it touches production.
- Before invite, sharing, guest or template work, read `docs/COLLABORATION_LOOP.md`.
- A product change that alters a decision, risk or feature gets a matching Studio HQ record in the same cycle (`studio/content/hq/...`).

## Checks

- Run the narrowest stage that covers the change (`pnpm test:<stage>`), plus `pnpm typecheck`.
- Locally, the full `pnpm test` crashes at stage 6 on this Windows machine (native crash in an assistant test). Use the draft PR's `verify-exact-head` CI run as whole-suite evidence.
- UI gets a rendered check at 1440x900 and 390x844 with a clean console. Demo mode exists for screenshots.

## North star

Experience first, then design, then utility. Someone who has never used a project tool understands the surface unaided; `pnpm first-contact:language` checks the words.
