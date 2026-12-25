#!/usr/bin/env node

/**
 * Module boundary contract gate — enforces isolation between product modules
 * in the unified Signal Studio app (migration/unified-app branch, AD-003..010).
 *
 * Three rules:
 *
 *   1. Cross-module imports are banned. A file inside src/modules/<A>/ must
 *      not import from src/modules/<B>/ (where B != A). The shared escape
 *      hatch src/modules/shared/ is permitted from all modules if it ever
 *      exists; no other cross-module path is allowed.
 *
 *   2. Module consumers are scoped. src/modules/<m> may only be imported by
 *      its own route segment or by other files inside the same module.
 *      Concretely:
 *        - src/modules/notes   → data custody only (no route); account.ts may
 *                                 import notes-gdpr for erasure and export
 *        - src/modules/timeline → only src/app/(signed-in)/[wedding]/timeline/**
 *                                 or src/modules/timeline/**
 *        - src/modules/signal  → data custody only (no route), as Notes
 *
 *   3. Route gate presence and parity. Every module page must contain a
 *      literal call to requireAppAccessTasks() for defence-in-depth (AD-005),
 *      and must NOT call the allowlist-only requireAppAccess(). The page gate
 *      has to be the same gate the /app layout runs, or wider — never narrower.
 *
 * This is a static import-string check: it reads source files and matches
 * import/from strings. It does not run TypeScript or follow re-exports.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];

function rel(file) {
  return path.relative(root, file).replaceAll(path.sep, "/");
}

/** Recursively list all .ts / .tsx / .js / .jsx source files under dir. */
function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next") continue;
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walk(full));
    } else if (/\.(t|j)sx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Strip line and block comments so commented-out code can neither trip the
 * import rules nor satisfy the access-gate assertion (gate-hardening,
 * Phase 2 Opus review MAJOR-1).
 */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** Extract all import/from string literals from a source file. */
function extractImportPaths(source) {
  // Matches: import ... from "..." and import("...") and require("...")
  // Uses a simple regex sweep rather than a full AST — sufficient for the
  // static path-string checks this gate needs.
  const patterns = [
    /(?:import|from)\s+["']([^"']+)["']/g,
    /import\(["']([^"']+)["']\)/g,
    /require\(["']([^"']+)["']\)/g,
  ];
  const found = new Set();
  for (const re of patterns) {
    for (const m of source.matchAll(re)) {
      found.add(m[1]);
    }
  }
  return [...found];
}

/* ── Setup ───────────────────────────────────────────────────────────── */

const MODULES = ["notes", "timeline", "signal"];

const srcDir = path.join(root, "src");
const modulesDir = path.join(srcDir, "modules");
/** Every page of a wedding sits here, whatever its name: /{wedding}/{page}. */
const weddingDir = path.join(srcDir, "app", "(signed-in)", "[wedding]");

// Map: module name → the route folder that is allowed to import it.
// The signal module is what remains of the Full Briefing, retired on
// 20 October 2026: its databases and GDPR export/erasure only. The notes
// module is the same since 9 December 2026. No route imports either; their old
// addresses are lines in src/lib/projects/old-addresses.ts.
const MODULE_ROUTE_DIR = {
  notes: null,
  timeline: path.join(weddingDir, "timeline"),
  signal: null,
};

/* ── Rule 1: no cross-module imports ─────────────────────────────────── */

for (const mod of MODULES) {
  const modDir = path.join(modulesDir, mod);
  for (const file of walk(modDir)) {
    const source = stripComments(readFileSync(file, "utf8"));
    for (const imp of extractImportPaths(source)) {
      // Resolve relative imports to a canonical form for matching.
      // An import from src/modules/<other> can appear as:
      //   - @/modules/<other>/...  (alias)
      //   - ../../<other>/...      (relative, from inside the module)
      const isAliasCrossModule =
        /^@\/modules\//.test(imp) &&
        !imp.startsWith(`@/modules/${mod}/`) &&
        !imp.startsWith("@/modules/shared/");

      // Resolve relative paths relative to the importing file.
      let isRelativeCrossModule = false;
      if (imp.startsWith(".")) {
        const resolved = path.resolve(path.dirname(file), imp);
        const relToModules = path.relative(modulesDir, resolved);
        // relToModules will be like "timeline/home" when a notes file
        // imports from modules/timeline.
        if (
          !relToModules.startsWith("..") &&
          !relToModules.startsWith(mod + path.sep) &&
          !relToModules.startsWith("shared" + path.sep)
        ) {
          // Points into a sibling module directory.
          const targetMod = relToModules.split(path.sep)[0];
          if (MODULES.includes(targetMod)) {
            isRelativeCrossModule = true;
          }
        }
      }

      if (isAliasCrossModule || isRelativeCrossModule) {
        failures.push(
          `[rule-1] ${rel(file)}: imports from sibling module "${imp}". ` +
            `Files inside src/modules/${mod}/ must not import from other modules ` +
            `(only src/modules/shared/ is a permitted cross-module path).`,
        );
      }
    }
  }
}

/* ── Rule 2: modules are only imported by their own route or themselves ── */

/**
 * GDPR orchestrator exemption (Phase 2 GDPR work, 2026-07-22).
 *
 * The unified account-export and account-erasure orchestrators in src/server/
 * are cross-cutting GDPR concerns that must compose per-module export/erase
 * functions. Each module exposes a narrow GDPR surface
 * (`src/modules/<m>/server/<m>-gdpr.ts`) imported ONLY by the two designated
 * orchestrator files below. No other src/server/ file may import from modules.
 *
 * Each entry maps a module name to the set of absolute file paths that are
 * permitted to import from that module's gdpr surface.
 */
// account.ts is the production binding file that imports real module functions
// and real DB singletons. The two injectable files (account-unified-export.ts
// and account-unified-erasure.ts) are pure functions with no module imports.
const GDPR_ORCHESTRATOR_FILES = new Set([
  path.join(srcDir, "server", "account.ts"),
]);

// The specific import path each module exposes for GDPR (relative to the
// module server dir). Only this exact path is allowed; all other module
// internals remain off-limits to orchestrator files.
const MODULE_GDPR_IMPORT = {
  notes: `@/modules/notes/server/notes-gdpr`,
  timeline: `@/modules/timeline/server/timeline-gdpr`,
  signal: `@/modules/signal/server/signal-gdpr`,
};

// Exact host composition for negative-only project recovery outside normal
// product admission. Independently reviewed module surface: identity-bound
// publication metadata/withdrawal, with no normal content or positive writer.
const PROJECT_RECOVERY_HOST = path.join(srcDir, "server", "project-recovery.ts");
const PROJECT_RECOVERY_IMPORT = "@/modules/timeline/server/project-recovery";

// Exact host composition for a Project's dates on the Project page and Home.
// The port is read-only and owner-only, and returns titles and days: no
// notes, places, publications or writer.
const PROJECT_DATES_HOST = path.join(srcDir, "server", "projects", "project-dates.ts");
const PROJECT_DATES_IMPORT = "@/modules/timeline/server/dates-port";

// Exact host composition for the picture on Home. The port is read-only, asks
// itself who owns the Timeline, and returns titles, days and each date's first
// photo: no notes, places, publications or writer.
const HOME_PICTURE_HOST = path.join(srcDir, "server", "home", "home-picture.ts");
const HOME_PICTURE_IMPORT = "@/modules/timeline/server/home-port";

// Exact host composition for deleting a Project, which takes its Timeline with
// it. The port switches off links and erases; it returns no content and has no
// other writer. The host runs it only as part of the primary owner's proven
// delete, or to finish one from the receipt that delete left.
const PROJECT_TIMELINE_ERASURE_HOST = path.join(srcDir, "server", "projects", "project-timeline-erasure.ts");
const PROJECT_TIMELINE_ERASURE_IMPORT = "@/modules/timeline/server/project-erasure";

// Exact host composition for a wedding date that has been cleared. The port
// takes the day off the Timeline's own wedding-day row and does nothing else;
// the host calls it only after the save that proved who may clear the date.
const PROJECT_TIMELINE_DAY_HOST = path.join(srcDir, "server", "projects", "project-timeline-day.ts");
const PROJECT_TIMELINE_DAY_IMPORT = "@/modules/timeline/server/wedding-day-port";

// Exact host composition for the owner's photo requests. A file upload cannot
// be a page, so these two routes sit under /api; the port checks the signed-in
// owner on every call and is the only Timeline file they may reach.
const TIMELINE_PHOTO_HOSTS = new Set([
  path.join(srcDir, "app", "api", "timeline", "photos", "route.ts"),
  path.join(srcDir, "app", "api", "timeline", "photos", "[photoId]", "[size]", "route.ts"),
]);
const TIMELINE_PHOTO_IMPORT = "@/modules/timeline/server/photo-http";

// The forwarder for old addresses asks Timeline one question: which wedding a
// timeline's short name belongs to. It may reach the module's front door only.
const OLD_ADDRESS_HOST = path.join(srcDir, "app", "app", "[[...path]]", "page.tsx");
const OLD_ADDRESS_IMPORT = "@/modules/timeline";

// Collect all source files outside each module to check their imports.
const allSrcFiles = walk(srcDir);

for (const mod of MODULES) {
  const routeDir = MODULE_ROUTE_DIR[mod];
  // Allowed importing dirs (absolute, for startsWith):
  const allowedDirs = [
    path.join(srcDir, "modules", mod) + path.sep,
    ...(routeDir ? [routeDir + path.sep] : []),
  ];
  // Timeline's bearer-link artifact deliberately sits outside a wedding so it
  // can render without authenticated operating chrome. This is the only public
  // route allowed to consume the Timeline module directly.
  if (mod === "timeline") {
    allowedDirs.push(path.join(srcDir, "app", "s") + path.sep);
  }

  for (const file of allSrcFiles) {
    // Skip files that live inside this module itself (already covered by rule 1).
    const modDir = path.join(modulesDir, mod);
    if (file.startsWith(modDir + path.sep)) continue;

    // Check if this file imports from the module — via the @/modules alias
    // OR via a relative path that resolves into the module directory
    // (gate-hardening, Phase 2 Opus review MAJOR-2).
    const source = stripComments(readFileSync(file, "utf8"));
    for (const imp of extractImportPaths(source)) {
      let isModuleImport =
        imp === `@/modules/${mod}` ||
        imp.startsWith(`@/modules/${mod}/`);

      if (!isModuleImport && imp.startsWith(".")) {
        const resolved = path.resolve(path.dirname(file), imp);
        const relToModule = path.relative(path.join(modulesDir, mod), resolved);
        if (relToModule === "" || !relToModule.startsWith("..")) {
          isModuleImport = true;
        }
      }

      if (!isModuleImport) continue;

      // File is outside the module. Is it in the allowed route segment?
      const inAllowedDir = allowedDirs.some((d) => file.startsWith(d));

      // GDPR orchestrator exemption: a designated orchestrator file may import
      // ONLY the module's specific gdpr surface, not any other module path.
      const isGdprOrchestratorForThisModule =
        GDPR_ORCHESTRATOR_FILES.has(file) &&
        (imp === MODULE_GDPR_IMPORT[mod] ||
          imp.startsWith(MODULE_GDPR_IMPORT[mod] + "/"));

      const isProjectRecoveryBridge = mod === "timeline" &&
        file === PROJECT_RECOVERY_HOST && imp === PROJECT_RECOVERY_IMPORT;
      const isProjectDatesBridge = mod === "timeline" &&
        file === PROJECT_DATES_HOST && imp === PROJECT_DATES_IMPORT;
      const isHomePictureBridge = mod === "timeline" &&
        file === HOME_PICTURE_HOST && imp === HOME_PICTURE_IMPORT;
      const isProjectTimelineErasureBridge = mod === "timeline" &&
        file === PROJECT_TIMELINE_ERASURE_HOST && imp === PROJECT_TIMELINE_ERASURE_IMPORT;
      const isProjectTimelineDayBridge = mod === "timeline" &&
        file === PROJECT_TIMELINE_DAY_HOST && imp === PROJECT_TIMELINE_DAY_IMPORT;
      // Public guest HTTP hosts may compose only the dedicated guest port.
      // A neighboring API route or an internal writer is not admitted.
      const isTimelineGuestHost = mod === "timeline" && (
        file.startsWith(path.join(srcDir, "app", "api", "timeline", "share") + path.sep) ||
        file === path.join(srcDir, "app", "api", "timeline", "reminders", "route.ts")
      ) && imp === "@/modules/timeline/server/guest-http";

      const isTimelinePhotoHost = mod === "timeline" &&
        TIMELINE_PHOTO_HOSTS.has(file) && imp === TIMELINE_PHOTO_IMPORT;
      const isOldAddressHost = mod === "timeline" &&
        file === OLD_ADDRESS_HOST && imp === OLD_ADDRESS_IMPORT;

      if (!inAllowedDir && !isGdprOrchestratorForThisModule && !isProjectRecoveryBridge && !isProjectDatesBridge && !isHomePictureBridge && !isProjectTimelineErasureBridge && !isProjectTimelineDayBridge && !isTimelineGuestHost && !isTimelinePhotoHost && !isOldAddressHost) {
        failures.push(
          `[rule-2] ${rel(file)}: imports from src/modules/${mod} but is not ` +
            `inside ${routeDir ? `${rel(routeDir)}/ or ` : ""}src/modules/${mod}/. ` +
            `Module imports are scoped to the module's own route segment.`,
        );
      }
    }
  }
}

/* ── Rule 3: the membership-aware gate is present in each module page ── */

// EVERY page.tsx under a module's route segment must gate access — not just
// the top-level page (Phase 5 Opus review MINOR-1: sub-routes like
// timeline/[projectSlug] and timeline/audience are module entries too).
// Home joined at the consolidation (D2). The forwarder for old addresses is
// here too: a redirect page still gates before it forwards (AD-005).
//
// The gate demanded here is requireAppAccessTasks() from "@/server/app-access",
// NOT the allowlist-only requireAppAccess(). Until 2026-08-12 this rule demanded
// the narrow one, which is how the defect was manufactured and then held in
// place: the app layout was widened to admit invited and redeemed users, but
// this gate compelled every page beneath it to re-run the allowlist-only check
// and bounce those same users to /waitlist. Defence in depth requires the inner
// gate to be no STRICTER than the outer one; a narrower inner gate is not
// redundancy, it is a second, contradictory policy.
const GATED_DIRS = [
  path.join(weddingDir, "timeline"),
  path.join(weddingDir, "(overview)"),
  path.join(srcDir, "app", "app"),
];

const gatedPages = [];
for (const dir of GATED_DIRS) {
  const pages = walk(dir).filter((f) => path.basename(f) === "page.tsx");
  if (pages.length === 0) {
    failures.push(
      `[rule-3] ${rel(dir)}/ has no page.tsx — ` +
        `the page must exist and call requireAppAccessTasks() (AD-005).`,
    );
  }
  gatedPages.push(...pages);
}

for (const pagePath of gatedPages) {
  const source = stripComments(readFileSync(pagePath, "utf8"));
  const hasImport = /from\s+["']@\/server\/app-access["']/.test(source);
  const hasCall = /(?:^|[^.\w])(?:await\s+)?requireAppAccessTasks\s*\(/.test(
    source,
  );
  if (!hasImport || !hasCall) {
    failures.push(
      `[rule-3] ${rel(pagePath)} must import requireAppAccessTasks ` +
        `from "@/server/app-access" and call it (comments do not count) ` +
        `(AD-005 defence-in-depth).`,
    );
  }

  // The narrow gate is banned outright on these pages. `requireAppAccessTasks`
  // shares the prefix, so the negative lookahead is what makes this a check on
  // the allowlist-only function rather than on both of them.
  const hasNarrowGate =
    /(?:^|[^.\w])(?:await\s+)?requireAppAccess(?!Tasks)\s*\(/.test(source) ||
    /from\s+["']@\/server\/require-app-access["']/.test(source);
  if (hasNarrowGate) {
    failures.push(
      `[rule-3] ${rel(pagePath)} calls the allowlist-only requireAppAccess(). ` +
        `A page gate must never be stricter than the app layout's gate — this is ` +
        `the exact wiring that bounced invited and redeemed users to /waitlist ` +
        `off Home, the Full Briefing, Notes and Timeline. Use ` +
        `requireAppAccessTasks() from "@/server/app-access".`,
    );
  }
}

/* ── Verdict ─────────────────────────────────────────────────────────── */

if (failures.length > 0) {
  console.error("[module-boundaries] FAIL");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log("[module-boundaries] ok");
