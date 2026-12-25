#!/usr/bin/env node

/**
 * Route-manifest characterisation gate — guards every known route segment
 * directory under src/app against silent deletion.
 *
 * The manifest is the full set of canonical route directories after the
 * wedding moved into the path (24 December 2026), less the marketing routes cut
 * in the 2026-08-12 estate consolidation. If any listed
 * directory stops existing the gate fails, surfacing the accidental drop
 * before it reaches CI or a phase merge.
 *
 * Intentionally one-directional: new routes added by later phases are NOT
 * an error — only removals are caught. This keeps the gate useful across
 * the full migration lifecycle without requiring a manifest update for
 * every new route a phase introduces.
 *
 * Run: node scripts/check-route-manifest.mjs
 * Wired into: package.json "test" chain, after check-module-boundaries.mjs.
 */

import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const appDir = path.join(root, "src", "app");

/**
 * Every route segment directory that must exist. Paths are relative to
 * src/app. Dynamic segments use Next.js bracket notation verbatim (the
 * filesystem uses literal brackets).
 *
 * Grouped by category for readability; order within a group is
 * alphabetical. The gate does not care about order.
 */
const MANIFEST = [
  // ── A wedding's pages: /{wedding}/{page} ─────────────────────────────────
  // `(signed-in)` and `(home)` are route groups: folders whose bracketed name
  // never reaches the address.
  "(signed-in)/[wedding]",
  "(signed-in)/[wedding]/(home)/(overview)",
  "(signed-in)/[wedding]/(home)/analytics",
  "(signed-in)/[wedding]/(home)/files",
  "(signed-in)/[wedding]/(home)/projects",
  "(signed-in)/[wedding]/(tools)/guests",
  "(signed-in)/[wedding]/(tools)/money",
  "(signed-in)/[wedding]/(tools)/run-sheet",
  "(signed-in)/[wedding]/(tools)/seating",
  "(signed-in)/[wedding]/archived",
  "(signed-in)/[wedding]/automations",
  "(signed-in)/[wedding]/automations/[id]",
  "(signed-in)/[wedding]/import",
  "(signed-in)/[wedding]/my-tasks",
  "(signed-in)/[wedding]/overview",
  "(signed-in)/[wedding]/settings",
  "(signed-in)/[wedding]/summary",
  "(signed-in)/[wedding]/tasks",
  "(signed-in)/[wedding]/tasks/[taskId]",
  "(signed-in)/[wedding]/tasks/calendar",
  "(signed-in)/[wedding]/tasks/list",
  "(signed-in)/[wedding]/timeline",
  "(signed-in)/[wedding]/timeline/[projectSlug]",
  "(signed-in)/[wedding]/timeline/[projectSlug]/current-preview",
  "(signed-in)/[wedding]/timeline/audience/[publicationId]",
  "(signed-in)/[wedding]/tools",
  "(signed-in)/[wedding]/tools/[slug]",
  "[wedding]/print/board",
  "[wedding]/print/calendar",
  "[wedding]/print/list",
  "[wedding]/print/summary",
  "[wedding]/welcome",
  // Every address from before the wedding was in the path forwards from here.
  // Each one is a line in src/lib/projects/old-addresses.ts, with a test.
  "app/[[...path]]",

  // ── Sharing / collaboration surface routes ───────────────────────────────
  "day",
  "day/[token]",
  "day/worker.js",
  "embed",
  "embed/[slug]",
  "invite",
  "invite/[token]",
  "p",
  "p/[slug]",
  "i",
  "i/[token]",
  "redeem",
  "redeem/[code]",
  "reply",
  "reply/[token]",
  "share",
  "share/[token]",
  "s",
  "s/[token]",
  "s/[token]/view",
  "share-target",

  // ── Auth routes ──────────────────────────────────────────────────────────
  "sign-in",
  "sign-in/[[...sign-in]]",
  "sign-up",
  "sign-up/[[...sign-up]]",

  // ── Settings ─────────────────────────────────────────────────────────────
  "settings",
  "settings/notifications",
  "settings/plan",
  "settings/profile",

  // ── Social share images ──────────────────────────────────────────
  // The marketing pages this group also held (about, changelog, for/*,
  // press, pricing, principles, privacy, security, status, students,
  // templates, templates/[slug], terms) were cut on 2026-08-12 and now
  // redirect to signalstudio.ie. They are gone on purpose, so the gate
  // must not assert them.
  "social",
  "social/bluesky-banner",
  "social/bluesky-pinned",
  "social/reddit-ads-wedding",
  "social/x-banner",
  "social/x-pinned",

  // ── Access and onboarding ────────────────────────────────────────
  // /waitlist is the closed-beta holding wall, not a marketing page.
  "waitlist",
  "welcome",
  "welcome/plan",

  // ── API routes (directory level) ─────────────────────────────────────────
  "api",
  "api/account",
  "api/account/delete",
  "api/account/export",
  "api/analytics",
  "api/analytics/capture",
  "api/attachments",
  "api/attachments/[id]",
  "api/calendar",
  "api/calendar/[workspaceId]",
  "api/checkout",
  "api/cron",
  "api/cron/digest",
  "api/cron/outbox",
  "api/cron/weekly-digest",
  "api/csp-report",
  "api/events",
  "api/health",
  "api/health/digest",
  "api/internal",
  "api/internal/partner-stats",
  "api/internal/reconcile-entitlements",
  "api/suite-context",
  "api/webhooks",
  "api/webhooks/clerk",
  "api/webhooks/stripe",
];

/* ── Verification ────────────────────────────────────────────────────── */

const missing = [];

for (const segment of MANIFEST) {
  const full = path.join(appDir, segment);
  if (!existsSync(full)) {
    missing.push(`src/app/${segment}`);
  }
}

if (missing.length > 0) {
  console.error("[route-manifest] FAIL — the following route directories no longer exist:");
  for (const m of missing) {
    console.error(`  - ${m}`);
  }
  console.error(
    "\nIf a route was intentionally removed, update MANIFEST in scripts/check-route-manifest.mjs.",
  );
  process.exit(1);
}

console.log(`[route-manifest] ok (${MANIFEST.length} route directories verified)`);
