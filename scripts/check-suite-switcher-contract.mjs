#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const failures = [];

function rel(file) {
  return path.relative(root, file).replaceAll(path.sep, "/");
}

function firstExisting(paths) {
  return paths.map((candidate) => path.join(root, candidate)).find(existsSync);
}

function readRequired(label, candidates) {
  const file = firstExisting(candidates);
  if (!file) {
    failures.push(`${label} missing. Checked: ${candidates.join(", ")}`);
    return { file: undefined, source: "" };
  }
  return { file, source: readFileSync(file, "utf8") };
}

function mustContain(file, source, needle, reason) {
  if (!source.includes(needle)) {
    failures.push(`${rel(file)} missing "${needle}" (${reason})`);
  }
}

function mustNotContain(file, source, needle, reason) {
  if (source.includes(needle)) {
    failures.push(`${rel(file)} still contains "${needle}" (${reason})`);
  }
}

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full));
    if (entry.isFile() && /\.(t|j)sx?$/.test(entry.name)) found.push(full);
  }
  return found;
}

const isStudio = pkg.name === "studio";

const switcher = readRequired("SuiteSwitcher", [
  "src/components/layout/suite-switcher-pills.tsx",
  "src/components/app/suite-switcher-pills.tsx",
  "src/components/suite-switcher-pills.tsx",
]);

if (switcher.file) {
  mustContain(
    switcher.file,
    switcher.source,
    "canonical always-visible suite pill switcher",
    "authed surface switching must stay visible, not hidden behind a dropdown",
  );
  mustContain(
    switcher.file,
    switcher.source,
    'slug: "home"',
    "Home is the front door and must stay first in the pills (consolidation D4)",
  );
  mustNotContain(
    switcher.file,
    switcher.source,
    'slug: "signal"',
    "Signal left the product line (consolidation D4) — it must not return as a nav pill",
  );
  mustContain(
    switcher.file,
    switcher.source,
    "Why pills, not the SuiteLauncher popover",
    "documents the regression this guard prevents",
  );
  mustContain(
    switcher.file,
    switcher.source,
    "showUmbrella = true",
    "umbrella anchor is owned by the switcher and appears once",
  );
  mustContain(
    switcher.file,
    switcher.source,
    ".suitesw-pill--current",
    "current product must be a visible active pill",
  );
  mustNotContain(
    switcher.file,
    switcher.source,
    "from \"@/lib/suite-products\"",
    "the portable switcher should not drift behind a repo-specific manifest",
  );
  // Loading canon (2026-07-01 review, specimens 01 + 03): the cross-product
  // jump paints a quiet 10px boundary dot on a paper field, then the
  // destination owns arrival. It must never bloom. This guards the regression
  // where the jump dot scaled to scale(28) (~252px) and read as a "big indigo
  // dot" live on every cross-product click.
  mustContain(
    switcher.file,
    switcher.source,
    "width:10px;height:10px;border-radius:50%",
    "suite-jump dot must be the canonical 10px boundary dot (loading-review specimen 01)",
  );
  mustNotContain(
    switcher.file,
    switcher.source,
    "dot.style.transform",
    "suite-jump dot must not scale or bloom; the destination owns arrival (loading-review specimen 03)",
  );
  // The wedding is in the path (24 December 2026), so a suite link names no
  // project and says nothing about where it was pressed.
  for (const hint of ["workspaceId", "sourceProduct", "contextVersion"]) {
    mustNotContain(
      switcher.file,
      switcher.source,
      hint,
      "suite links carry no IDs; the destination opens the last wedding chosen",
    );
  }
}

if (!isStudio) {
  const launcher = readRequired("SuiteLauncher", [
    "src/components/app/suite-launcher.tsx",
    "src/components/suite-launcher.tsx",
  ]);

  if (launcher.file) {
    mustContain(
      launcher.file,
      launcher.source,
      "interface SuiteProduct",
      "rich product dropdown uses the refactored product manifest shape",
    );
    mustContain(
      launcher.file,
      launcher.source,
      "ProductGesture",
      "dropdown must keep per-product gesture marks",
    );
    mustContain(
      launcher.file,
      launcher.source,
      "function GestureMark",
      "dropdown must keep visual product cues",
    );
    mustContain(
      launcher.file,
      launcher.source,
      "Tasks. Timeline. One clear system.",
      "the launcher names only the live products (Notes retired 21 Dec 2026)",
    );
    mustNotContain(
      launcher.file,
      launcher.source,
      "Four products",
      "the four-product claim must not return to the launcher",
    );
    mustContain(
      launcher.file,
      launcher.source,
      "const isSignedIn = Boolean(isAuthed);",
      "auth-aware links must be explicit and stable",
    );
    mustContain(
      launcher.file,
      launcher.source,
      "sl-gesture",
      "new dropdown layout must keep the gesture column",
    );
    mustContain(
      launcher.file,
      launcher.source,
      "press acknowledges, the destination owns the wait",
      "cross-product jump must not delay navigation behind long animation",
    );
    mustNotContain(
      launcher.file,
      launcher.source,
      "Four products, one studio.",
      "old dropdown copy indicates the pre-refactor launcher",
    );
    mustNotContain(
      launcher.file,
      launcher.source,
      "p.tagline",
      "old dropdown data shape indicates the pre-refactor launcher",
    );
    mustNotContain(
      launcher.file,
      launcher.source,
      "}, 380);",
      "old dot-morph delay made product jumps feel broken",
    );
    // Same jump-dot canon as the switcher: the launcher's suiteJump must land
    // on the quiet 10px boundary dot and never bloom (loading-review 01 + 03).
    mustContain(
      launcher.file,
      launcher.source,
      "width:10px;height:10px;border-radius:50%",
      "suite-jump dot must be the canonical 10px boundary dot (loading-review specimen 01)",
    );
    mustNotContain(
      launcher.file,
      launcher.source,
      "dot.style.transform",
      "suite-jump dot must not scale or bloom; the destination owns arrival (loading-review specimen 03)",
    );
  }
}

const appRoots = [
  path.join(root, "src", "app", "(signed-in)"),
  path.join(root, "src", "components", "app"),
].filter(existsSync);

for (const appRoot of appRoots) {
  for (const file of listFiles(appRoot)) {
    if (rel(file).endsWith("suite-launcher.tsx")) continue;
    const source = readFileSync(file, "utf8");
    if (/import\s+\{\s*SuiteLauncher\s*\}/.test(source)) {
      failures.push(
        `${rel(file)} imports SuiteLauncher in app chrome; use SuiteSwitcher pills for authed app context`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error("[suite-switcher-contract] failed");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("[suite-switcher-contract] ok");
