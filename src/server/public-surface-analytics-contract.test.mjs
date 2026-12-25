/**
 * Contract gate for E06.07 — no third-party analytics on the couple-facing
 * public surfaces or on any page whose address is a secret, and no raw viewer
 * count on any owner surface.
 *
 * This asserts against SOURCE TEXT on purpose, and the reason matters.
 *
 * The Playwright suite runs with VERCEL_ENV=preview, and <GoogleTag /> renders
 * only when VERCEL_ENV === "production". A browser assertion that "GA is not
 * present on /p" therefore passes today and would keep passing if the exclusion
 * were deleted. It would prove nothing. Only the wiring can catch this class of
 * regression, so the wiring is asserted, and the tag's own component is run
 * here, switched on, at each address that matters.
 *
 * Decisions this pins: R-032 (Option A, D-033) and the artifact-studio.tsx
 * de-anonymisation defect named in D-033.
 *
 * Run: node --test src/server/public-surface-analytics-contract.test.mjs
 * Wired into: package.json "test" chain.
 */

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

const root = process.cwd();
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

const EXCLUDED = ["/p", "/s", "/share", "/embed", "/reply", "/day", "/invite", "/redeem", "/i", "/venue"];

test("the analytics boundary names exactly these routes", () => {
  const source = read("src/lib/public-analytics-boundary.ts");
  const listed = [...source.matchAll(/"(\/[a-z-]+)"/g)].map((match) => match[1]);
  assert.deepEqual(listed.sort(), [...EXCLUDED].sort());
  assert.match(source, /export function isAnalyticsExcludedPath/);
});

test("the predicate matches a route root and its children, and nothing else", () => {
  // Re-implemented from the source rather than imported: this file runs under
  // plain `node --test` with no TypeScript loader, and the behavioural
  // assertion belongs somewhere that always runs.
  const source = read("src/lib/public-analytics-boundary.ts");
  assert.match(
    source,
    /pathname === root \|\| pathname\.startsWith\(`\$\{root\}\/`\)/,
    "the predicate must match the root exactly or as a path prefix",
  );
  // A bare `startsWith(root)` would swallow /pricing and /sitemap.xml.
  assert.doesNotMatch(source, /startsWith\(root\)/);
});

test("GoogleTag refuses the excluded routes before anything else", () => {
  const source = read("src/components/analytics/google-tag.tsx");
  assert.match(
    source,
    /isAnalyticsExcludedPath\(pathname\)\)\s*return null;/,
    "google-tag.tsx must return null on the excluded routes",
  );

  // The exclusion must not be gated on `enabled`. If it were, turning GA on in
  // a new environment would turn it on for the couple's page too.
  const exclusionIndex = source.indexOf("isAnalyticsExcludedPath(pathname)");
  const enabledIndex = source.indexOf("if (!enabled");
  assert.ok(exclusionIndex > 0, "exclusion check missing");
  assert.ok(
    enabledIndex === -1 || exclusionIndex < enabledIndex,
    "the route exclusion must be evaluated before the enabled flag",
  );

  // And it must come before any <Script>.
  const scriptIndex = source.indexOf("<Script");
  assert.ok(scriptIndex > exclusionIndex, "exclusion must precede the tag");
});

/**
 * One page load of the real component, switched on. `browser: false` is the
 * server's half, which decides whether the HTML asks for the tag at all.
 */
function pageLoad(address, { browser = true, referrer = "" } = {}) {
  let url = new URL(address, "https://app.example.test");
  let state;
  const page = { get location() { return url; } };
  const stubs = {
    react: { useState: (first) => [(state ??= { value: first() }).value], useLayoutEffect: (run) => browser && run() },
    "react/jsx-runtime": { jsx: () => "tag", jsxs: () => "tag", Fragment: "" },
    "next/script": { default: "script" },
    "next/navigation": { usePathname: () => url.pathname, useSearchParams: () => url.searchParams },
  };
  const load = (file) => {
    const { outputText } = ts.transpileModule(read(file), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    const require = (name) => stubs[name] ?? load(`src/${name.slice(2)}.ts`);
    new Function("require", "exports", "window", "document", outputText)(
      require, exports, browser ? page : undefined, browser ? { referrer } : undefined,
    );
    return exports;
  };
  const { GoogleTag, GA_MEASUREMENT_ID } = load("src/components/analytics/google-tag.tsx");
  // A tag that is already running keeps reporting after the component is gone, unless Google's own switch is off.
  const hasTag = () => GoogleTag({ enabled: true }) !== null;
  hasTag(); // The first render, which settles the state.
  return {
    hasTag,
    switchedOff: () => page[`ga-disable-${GA_MEASUREMENT_ID}`] === true,
    /** A move inside the app: the address changes, the page load does not. */
    move(next) { url = new URL(next, url); return this; },
  };
}

const INVITE = encodeURIComponent("/invite/secret");
const FULL_INVITE = encodeURIComponent("https://app.example.test/invite/secret");

test("the tag stays off every page whose address is, or carries, a secret", () => {
  for (const address of [
    ...EXCLUDED.map((route) => `${route}/secret`),
    `/sign-in?redirect_url=${INVITE}`,
    `/sign-up?redirect_url=${INVITE}`,
    `/sign-up?redirect_url=${encodeURIComponent("/redeem/secret")}`,
    // Clerk's own steps, which rename the parameter and use the full address.
    `/sign-in/sso-callback?sign_in_force_redirect_url=${FULL_INVITE}`,
    `/sign-in?redirect_url=${encodeURIComponent(`/sign-up?redirect_url=${INVITE}`)}`,
  ]) {
    assert.equal(pageLoad(address, { browser: false }).hasTag(), false, `server: ${address}`);
    assert.equal(pageLoad(address).hasTag(), false, `browser: ${address}`);
  }
  // Only the browser knows these two: the fragment, and the page before.
  assert.equal(pageLoad(`/sign-in#/?redirect_url=${INVITE}`).hasTag(), false);
  assert.equal(pageLoad("/", { referrer: "https://app.example.test/invite/secret" }).hasTag(), false);
});

test("a page load that has shown a secret stays without the tag as it moves on", () => {
  assert.equal(pageLoad("/invite/secret").move("/").hasTag(), false);
  assert.equal(pageLoad("/i/secret").move("/settings/plan").hasTag(), false);
  assert.equal(pageLoad(`/sign-in?redirect_url=${INVITE}`).move("/welcome").hasTag(), false);
});

/** The couple's names are in the address of every page on a wedding. */
test("the tag never gets a wedding's address, however someone arrives", () => {
  const WEDDING = "/aoife-and-conor-3f2b8c";
  for (const address of [WEDDING, `${WEDDING}/tasks`, `/sign-in?redirect_url=${encodeURIComponent(`${WEDDING}/tasks`)}`]) {
    assert.equal(pageLoad(address, { browser: false }).hasTag(), false, `server: ${address}`);
    assert.equal(pageLoad(address).hasTag(), false, `browser: ${address}`);
    assert.equal(pageLoad(address).move("/settings/plan").hasTag(), false, `moving on from ${address}`);
  }
  assert.equal(pageLoad("/settings/plan", { referrer: `https://app.example.test${WEDDING}` }).hasTag(), false);
  // An ordinary sign-in runs it. The move to the wedding has no page load, so it must be switched off.
  const signIn = pageLoad("/sign-in");
  assert.equal(signIn.hasTag(), true);
  assert.equal(signIn.switchedOff(), false);
  // Google's script hears of a new address before React has drawn anything for it.
  assert.equal(signIn.move(WEDDING).switchedOff(), true);
  assert.equal(signIn.hasTag(), false);
  // It would report the address before, too.
  assert.equal(signIn.move("/settings/plan").switchedOff(), true);
  const quiet = pageLoad("/sign-in").move(WEDDING);
  quiet.hasTag();
  assert.equal(quiet.move("/settings/plan").switchedOff(), true);
});

test("the home page, Pricing and ordinary sign-ins keep the tag", () => {
  for (const address of [
    "/", "/pricing", "/sign-in", "/sign-up", "/sign-up?use=wedding", "/sign-in?tab=invite",
    `/sign-in?redirect_url=${encodeURIComponent("/app/tasks?workspaceId=p-1&task=t-1")}`,
  ]) {
    assert.equal(pageLoad(address, { browser: false }).hasTag(), true, `server: ${address}`);
    assert.equal(pageLoad(address).hasTag(), true, `browser: ${address}`);
  }
  assert.equal(pageLoad("/share/secret").move("/sign-in").hasTag(), true);
});

/**
 * The board links into the app, where the tag runs, and a page opened in a new
 * tab is told where it was opened from. Read from the config as it runs: the
 * site-wide rule comes first, and the last one to set a header wins.
 */
test("a page opened from a shared board isn't told the board's address", async () => {
  const { outputText } = ts.transpileModule(read("next.config.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("require", "exports", outputText)(() => ({}), exports);
  const policies = (await exports.default.headers())
    .filter(({ source }) => source === "/((?!embed/).*)" || source === "/share/:path*")
    .flatMap(({ headers }) => headers)
    .filter(({ key }) => key === "Referrer-Policy")
    .map(({ value }) => value);
  // The policies that never give a page's path away, not even on the same site.
  assert.ok(["strict-origin", "origin", "no-referrer"].includes(policies.at(-1)), policies.at(-1));
});

test("no excluded route tree renders the tag itself", () => {
  for (const dir of EXCLUDED.map((route) => `src/app${route}`)) {
    assert.ok(existsSync(path.join(root, dir)), `${dir} is gone: update EXCLUDED`);
    const listing = listFiles(path.join(root, dir));
    for (const file of listing) {
      const source = readFileSync(file, "utf8");
      assert.doesNotMatch(
        source,
        /GoogleTag|googletagmanager|gtag\(/,
        `${path.relative(root, file)} must not carry a third-party tag`,
      );
    }
  }
});

test("the per-route CSP for /p, /share, /reply and /embed carries no analytics host", () => {
  const source = read("next.config.ts");
  assert.match(
    source,
    /function noThirdPartyAnalyticsCsp/,
    "next.config.ts must build an analytics-free policy for the public artifact routes",
  );
  assert.match(
    source,
    /const embedCsp = buildCsp\(\{\s*analytics: false/,
    "/embed's baseline policy must drop the analytics hosts",
  );
  // Enforced, not Report-Only. A reported violation is a log line, not a refusal.
  assert.match(
    source,
    /const publicSurfaceAnalyticsHeaders = \[\s*\{\s*key: "Content-Security-Policy",/,
    "the couple-facing analytics policy must be enforced, not Report-Only",
  );
  assert.match(source, /source: "\/p\/:path\*"/);
  assert.match(source, /source: "\/share\/:path\*"/);
  assert.match(source, /source: "\/reply\/:path\*",\s*headers: publicSurfaceAnalyticsHeaders/);
  assert.match(source, /source: "\/day\/:path\*",\s*headers: publicSurfaceAnalyticsHeaders/);
  assert.match(source, /embedSurfaceAnalyticsHeaders/);

  // The policy builder refuses to emit a Google host at all.
  assert.match(
    source,
    /R-032 forbids it/,
    "noThirdPartyAnalyticsCsp must throw if a Google host survives an edit",
  );

  // /s has carried its own enforced, analytics-free policy since E05. Assert it
  // rather than rebuild it.
  const audience = source.slice(
    source.indexOf("const audienceArtifactCsp"),
    source.indexOf("const audienceArtifactHeaders"),
  );
  assert.ok(audience.length > 0, "audienceArtifactCsp not found");
  assert.doesNotMatch(audience, /googletagmanager|google-analytics/);
  assert.match(audience, /connect-src 'self'/);
});

test("no owner surface renders a raw qualified view count", () => {
  for (const relative of [
    "src/modules/timeline/app/audience/artifact-studio.tsx",
  ]) {
    const source = read(relative);
    assert.doesNotMatch(
      source,
      /qualifiedViewCount\s*\.\s*toLocaleString/,
      `${relative} must route the count through presentViewerCount`,
    );
    assert.doesNotMatch(
      source,
      /\{\s*publication\.qualifiedViewCount\s*\}/,
      `${relative} must not render the integer directly`,
    );
    assert.match(
      source,
      /from "@\/modules\/timeline\/lib\/viewer-count"/,
      `${relative} must import the suppressed presenter`,
    );
  }
});

test("the last-viewed timestamp is never rendered at day precision", () => {
  const source = read("src/modules/timeline/app/audience/artifact-studio.tsx");
  // The exact defect D-033 names: a count beside a day-precision date.
  assert.doesNotMatch(source, /lastQualifiedViewAt\s*\)?\s*\}/);
  assert.doesNotMatch(source, /day:\s*"numeric"/);
  assert.doesNotMatch(source, /Last viewed/);
});

test("the suppression floor lives with the value, not with a caller", () => {
  const source = read("src/modules/timeline/lib/viewer-count.ts");
  assert.match(source, /export const VIEWER_COUNT_FLOOR/);
  // Surfaces must not pass their own floor in.
  for (const relative of [
    "src/modules/timeline/app/audience/artifact-studio.tsx",
  ]) {
    assert.doesNotMatch(read(relative), /floor:/);
  }
});

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else if (/\.(tsx?|mjs|jsx?)$/.test(entry)) out.push(full);
  }
  return out;
}

/**
 * R-032 is about THIRD-PARTY analytics, not about Google specifically. Sentry is
 * a third party. Before this, instrumentation-client.ts excluded only `/s`, so
 * `/p`, `/share` and `/embed` still initialised it and D-033 Option A was not
 * satisfied by removing GA4 alone. A Wave 4 verifier found it.
 */
test("Sentry uses the shared analytics boundary, not its own route list", () => {
  const client = readFileSync(
    new URL("../instrumentation-client.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    client,
    /isAnalyticsExcludedPath/,
    "src/instrumentation-client.ts must gate Sentry on isAnalyticsExcludedPath. Sentry is a third party and D-033 Option A excludes third-party analytics from every couple-facing public surface, not just /s.",
  );
  assert.doesNotMatch(
    client,
    /pathname\s*===\s*"\/s"/,
    "the hand-rolled /s-only check must be gone. Two lists drift; the shared boundary cannot.",
  );
});

test("no couple-facing route is excluded from GA4 but not from Sentry", () => {
  const client = readFileSync(
    new URL("../instrumentation-client.ts", import.meta.url),
    "utf8",
  );
  // The point of sharing the predicate is that this can never go out of sync,
  // so the assertion is that the predicate is the gate — not a re-listing of
  // the routes, which would be the very duplication being removed.
  const gate = client.match(/const\s+\w+\s*=\s*[\s\S]{0,200}?isAnalyticsExcludedPath\([^)]*\)/);
  assert.ok(
    gate,
    "the Sentry init guard must derive from isAnalyticsExcludedPath(window.location.pathname)",
  );
});

/**
 * The server's Sentry has no page to stay off: it traces requests. `beforeSend`
 * cleans errors only, so every init needs the transaction hook as well.
 */
test("the server cleans traced requests as well as errors", () => {
  const server = read("src/instrumentation.ts");
  const count = (pattern) => (server.match(pattern) ?? []).length;
  assert.ok(count(/Sentry\.init\(/g) > 0);
  assert.equal(count(/beforeSend: scrubEvent,/g), count(/Sentry\.init\(/g));
  assert.equal(count(/beforeSendTransaction: scrubEvent,/g), count(/Sentry\.init\(/g));
});
