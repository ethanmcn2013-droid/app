/**
 * Browser check for the sidebar readers review mode cannot show.
 *
 *   node experience/sidebar/fixture-run.mjs                  # checks only
 *   node experience/sidebar/fixture-run.mjs --capture [dir]  # checks, then screenshots
 *   node experience/sidebar/fixture-run.mjs --serve-only    # CUA preview; no browser launch
 *
 * Bundles `fixture.tsx` with the real AppShell and AppSidebar, their real
 * styles and the v3 tokens. Every server action is replaced at the module
 * seam: the switcher's Projects read answers from the fixture, and any other
 * action fails the run if it is called. Stubbed besides: `next/link` and
 * `next/navigation` (the page you are on comes from `?path`), Clerk's
 * account button, and the Active Project provider (the open Project comes
 * from the fixture). No dev server, no database, no network. Four sizes,
 * dark and light; the rail at desk size.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import path from "node:path";
import { createRequire } from "node:module";
import { BANNED, VIEWPORTS, captureArgs, createRunner, root, text } from "../home-overview/harness.mjs";
import { toolsDefine, toolsLoader } from "../wedding-tools-in-a-bundle.mjs";

const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve("tsx/package.json"))("esbuild");
const ts = require("typescript");

const { capture, outDir } = captureArgs("experience/output/sidebar-fixture");

const ACTIVE_PROJECT = `export const useActiveProject=()=>{const f=window.sidebarFixture;return {enabled:true,chrome:f.currentProject?{kind:"verified",project:f.currentProject}:{kind:"skeleton"},pending:null,lastError:null,selectProject(project,destination){f.selected.push({id:project.id,surface:destination.surface});return {kind:"started"}}}};`;

const stubs = new Map([
  ["@/components/app/active-project-provider", ACTIVE_PROJECT],
  ["@/components/app/active-project-context", ACTIVE_PROJECT],
  ["next/link", `import {createElement} from "react";export default function Link({href,prefetch,scroll,replace,...rest}){return createElement("a",{href:typeof href==="string"?href:href.pathname,...rest,onClick:e=>{rest.onClick&&rest.onClick(e);if(!e.defaultPrevented)e.preventDefault()}})}export const useLinkStatus=()=>({pending:false});`],
  ["next/navigation", `const p=()=>new URLSearchParams(location.search).get("path")??"/the-orchard-events-rchard";export const usePathname=p;export const useSearchParams=()=>new URLSearchParams();const r={push(){},replace(){},refresh(){},back(){},prefetch(){}};export const useRouter=()=>r;export const redirect=()=>{throw Error("redirect outside fixture")};`],
  ["@clerk/nextjs", `export const useUser=()=>({isLoaded:true,isSignedIn:true,user:{id:"u-orla",firstName:"Orla",fullName:"Orla Doyle"}});export const useAuth=()=>({isLoaded:true,isSignedIn:true,userId:"u-orla"});export const useClerk=()=>({signOut(){}});export const UserButton=Object.assign(()=>null,{MenuItems:()=>null,Link:()=>null,Action:()=>null});`],
]);

const ACTION_ANSWERS = {
  // Unanswered on purpose for `loading`: the promise never settles.
  loadSidebarProjectsAction: `()=>window.sidebarFixture.answer===null?new Promise(()=>{}):Promise.resolve(window.sidebarFixture.answer)`,
  // The fixture always has an active Project, so the sidebar never asks; answered in case.
  loadSidebarWeddingAction: `()=>Promise.resolve(null)`,
};

const plugin = {
  name: "server-seams",
  setup(build) {
    build.onResolve({ filter: /.*/ }, (args) => (stubs.has(args.path) ? { path: args.path, namespace: "fixture-stub" } : undefined));
    build.onLoad({ filter: /.*/, namespace: "fixture-stub" }, (args) => ({ contents: stubs.get(args.path), loader: "js", resolveDir: root }));
    build.onLoad({ filter: /\.[tj]sx?$/ }, async (args) => {
      if (!args.path.startsWith(path.join(root, "src"))) return undefined;
      const source = await readFile(args.path, "utf8");
      if (!/^\s*["']use server["']/.test(source)) return undefined;
      const file = path.relative(root, args.path).replaceAll("\\", "/");
      const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
      const names = [];
      for (const statement of ast.statements) {
        if (ts.isFunctionDeclaration(statement) && statement.name && statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) names.push(statement.name.text);
        if (ts.isVariableStatement(statement) && statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) for (const d of statement.declarationList.declarations) if (ts.isIdentifier(d.name)) names.push(d.name.text);
        if (ts.isExportDeclaration(statement) && !statement.isTypeOnly && statement.exportClause && ts.isNamedExports(statement.exportClause)) for (const el of statement.exportClause.elements) if (!el.isTypeOnly) names.push(el.name.text);
      }
      const contents = names
        .map((name) => `export const ${name}=${ACTION_ANSWERS[name] ?? `()=>{throw Error(${JSON.stringify(`Action outside the sidebar fixture: ${name}`)})}`};`)
        .join("\n");
      return { contents, loader: "js" };
    });
  },
};

const bundle = await esbuild.build({
  entryPoints: [path.join(root, "experience/sidebar/fixture.tsx")],
  absWorkingDir: root,
  outdir: path.join(root, "experience/output/sidebar-fixture/bundle"),
  bundle: true,
  write: false,
  metafile: true,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  alias: { "@": path.join(root, "src") },
  loader: { ".module.css": "local-css", ".css": "css", ...toolsLoader },
  external: ["/fonts/*"],
  plugins: [plugin],
  logLevel: "silent",
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}", ...toolsDefine },
});
const js = bundle.outputFiles.find((file) => file.path.endsWith(".js")).text;
const css = bundle.outputFiles.find((file) => file.path.endsWith(".css")).text;
if (process.argv.includes("--serve-only")) {
  const portIndex = process.argv.indexOf("--port");
  const port = portIndex < 0 ? 49276 : Number(process.argv[portIndex + 1]);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid sidebar fixture port");
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Sidebar synthetic component fixture</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>';
  const fonts = new Map([
    ["/fonts/Geist-Variable.woff2", "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2"],
    ["/fonts/GeistMono-Variable.woff2", "node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2"],
  ]);
  const digest = (value) => createHash("sha256").update(value).digest("hex");
  const receipt = {
    scope: "Actual AppShell/AppSidebar/styles with declared synthetic provider, navigation and server-action ports; no provider continuity or production flag change; no browser launched",
    origin: `http://127.0.0.1:${port}`,
    jsSha256: digest(js), cssSha256: digest(css),
    sourceInputs: Object.keys(bundle.metafile.inputs).sort(),
    declaredModulePorts: [...stubs.keys()],
  };
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "serve-only-build.json"), JSON.stringify(receipt, null, 2) + "\n");
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, receipt.origin);
      if (request.method !== "GET" || url.origin !== receipt.origin) { response.writeHead(404); response.end(); return; }
      response.setHeader("Cache-Control", "no-store");
      if (url.pathname === "/") { response.setHeader("Content-Type", "text/html; charset=utf-8"); response.end(html); }
      else if (url.pathname === "/app.js") { response.setHeader("Content-Type", "application/javascript"); response.end(js); }
      else if (url.pathname === "/app.css") { response.setHeader("Content-Type", "text/css"); response.end(css); }
      else if (fonts.has(url.pathname)) { response.setHeader("Content-Type", "font/woff2"); response.end(await readFile(path.join(root, fonts.get(url.pathname)))); }
      else { response.writeHead(404); response.end(); }
    } catch { response.writeHead(500); response.end("Sidebar fixture unavailable"); }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
  console.log(`Sidebar synthetic component fixture: ${receipt.origin}/?state=many&theme=dark`);
  console.log(receipt.scope);
  // The serve-only path deliberately cannot reach the browser runner below.
  await new Promise(() => {});
}
const run = createRunner({ js, css, origin: "http://127.0.0.1:49276", title: "Sidebar", capture, outDir });

const switcher = (page) => page.locator("[data-sidebar-switcher]");
const trigger = (page) => switcher(page).getByRole("button", { name: /switch project$/i });
const projectList = (page) => switcher(page).getByRole("group", { name: "Projects" });
const projectRows = (page) => projectList(page).locator("a[data-project-row]");
/** Below 900px the sidebar is a drawer, which stays laid out off screen when shut. */
const openDrawer = async (page) => {
  if ((await page.locator('[data-shell="v3"][data-mobile-open]').count()) === 0) await page.getByRole("button", { name: /open (navigation|menu|sidebar)/i }).first().click();
};
const openList = async (page) => {
  await trigger(page).click();
  await projectList(page).waitFor({ state: "visible" });
};

/** One reader, at one size, in one theme: the sidebar shut, then its list open. */
async function checkReader({ viewport, theme, state }) {
  const drawer = VIEWPORTS[viewport].width < 900;
  const { page, context, errors } = await run.open({ viewport, theme, state, query: { wedding: "&path=/the-orchard-events-rchard/guests", none: "&path=/settings/plan" }[state] ?? "" });
  const label = `${state}-${viewport}-${theme}`;
  const aside = page.locator("aside");
  page.setDefaultTimeout(5000);
  if (drawer) await openDrawer(page);
  await aside.getByRole("link", { name: "Home", exact: true }).waitFor({ state: "visible" });

  // Home, Tasks and Timeline, then the Wedding hub, for every reader.
  const groups = await aside.locator("nav[data-group]").evaluateAll((navs) => navs.map((nav) => nav.dataset.group));
  assert.deepEqual(groups, ["primary", "wedding-hub"], `${label}: groups`);
  assert.deepEqual(await aside.locator('nav[data-group="primary"] a').allInnerTexts(), ["Home", "Tasks", "Timeline"], `${label}: rows`);
  run.checks += 2;

  const hub = aside.locator('nav[data-group="wedding-hub"]');
  if (state === "wedding") {
    // Listed once, with the demo's names, each on the open wedding.
    await hub.getByRole("link", { name: "Money", exact: true }).waitFor();
    assert.deepEqual(await hub.locator("a").allInnerTexts(), ["Guests", "Money", "Seating"], `${label}: the three tools, demo names`);
    assert.deepEqual(await hub.locator("a").evaluateAll((links) => links.map((a) => a.getAttribute("href"))), [
      "/the-orchard-events-rchard/guests", "/the-orchard-events-rchard/money", "/the-orchard-events-rchard/seating",
    ], `${label}: each keeps the Project`);
    assert.equal(await hub.getByRole("link", { name: "Guests", exact: true }).getAttribute("aria-current"), "page", `${label}: the page you are on`);
    run.checks += 3;
  } else if (state !== "loading") {
    // No wedding: one Guests row to the hub page.
    await hub.getByRole("link", { name: "Guests", exact: true }).waitFor();
    assert.equal(await hub.locator("a").count(), 1, `${label}: one hub row`);
    assert.match(await hub.locator("a").first().getAttribute("href"), state === "none" ? /^\/tools\/wedding-planner$/ : /^\/[a-z0-9-]+-[a-z0-9]{6}\/tools\/wedding-planner$/, `${label}: to the hub`);
    run.checks += 2;
  }

  // The name on the button is the open Project, and no list shows until asked.
  const named = { many: "Spring menu launch for the cafe and the two market stalls", none: "Projects" }[state] ?? "The Orchard, events";
  await trigger(page).filter({ hasText: named }).waitFor();
  assert.equal(await trigger(page).getAttribute("aria-expanded"), "false", `${label}: shut`);
  assert.equal(await projectList(page).isVisible(), false, `${label}: no list yet`);
  run.checks += 2;
  await run.axe(page, label);
  await run.shot(page, `sidebar-${label}`);

  await openList(page);
  assert.equal(await trigger(page).getAttribute("aria-expanded"), "true", `${label}: open`);
  run.checks += 1;
  if (state === "many") {
    await projectRows(page).first().waitFor();
    assert.equal(await projectRows(page).count(), 8, `${label}: eight rows, then All projects`);
    await projectList(page).getByRole("link", { name: "All 12 projects", exact: true }).waitFor();
    const late = projectList(page).locator('a[data-mark="late"]');
    const risk = projectList(page).locator('a[data-mark="risk"]');
    assert.equal(await late.getAttribute("aria-label"), "Kitchen refit, past its target date");
    assert.equal(await risk.getAttribute("aria-label"), `${named}, at risk, open now`);
    assert.equal(await projectList(page).locator("[data-tone]").count(), 2, `${label}: two dots, no more`);
    assert.notEqual(
      await late.locator("[data-tone]").evaluate((el) => getComputedStyle(el).backgroundColor),
      await risk.locator("[data-tone]").evaluate((el) => getComputedStyle(el).backgroundColor),
      `${label}: late and at risk read differently`,
    );
    // The long name stays on one line and keeps its dot in view.
    const fits = await risk.evaluate((el) => {
      const name = [...el.children].find((child) => child.textContent);
      const dot = el.querySelector("[data-tone]").getBoundingClientRect();
      return { oneLine: name.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(name).fontSize), dotInside: dot.right <= el.getBoundingClientRect().right + 0.5 };
    });
    assert.deepEqual(fits, { oneLine: true, dotInside: true }, `${label}: long name`);
    run.checks += 6;
  }
  if (state === "none") {
    await projectList(page).getByText("No projects yet", { exact: true }).waitFor();
    assert.equal(await projectList(page).getByRole("link", { name: "Start one", exact: true }).getAttribute("href"), "/projects");
    run.checks += 1;
  }
  if (state === "failed") {
    await projectList(page).getByText("Projects are unavailable right now.", { exact: true }).waitFor();
    assert.equal(await projectRows(page).count(), 0);
    run.checks += 1;
  }
  if (state === "loading") {
    await projectList(page).locator('[role="status"]', { hasText: "Loading projects…" }).waitFor();
    run.checks += 1;
  }
  if (["many", "one", "wedding"].includes(state)) {
    const rings = await projectRows(page).evaluateAll((rows) => rows.map((row) => ({
      current: row.hasAttribute("data-current-project"),
      color: getComputedStyle(row.querySelector(':scope > span[aria-hidden="true"]')).borderTopColor,
    })));
    assert.equal(rings.filter((ring) => ring.current).length, 1, `${label}: one open Project`);
    for (const ring of rings) assert.equal(ring.color === "rgba(0, 0, 0, 0)", !ring.current, `${label}: only the open Project is ringed`);
    run.checks += 1 + rings.length;
  }

  // The whole list is on screen, and nothing scrolls sideways.
  const box = await projectList(page).evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return left >= 0 && top >= 0 && right <= window.innerWidth && bottom <= window.innerHeight;
  });
  assert.equal(box, true, `${label}: the list stays on screen`);
  const sideways = await page.evaluate(() => ({
    page: document.scrollingElement.scrollWidth - window.innerWidth,
    aside: [...document.querySelectorAll("aside, aside *")].filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1).length,
  }));
  assert.deepEqual(sideways, { page: 0, aside: 0 }, `${label}: sideways scroll`);
  assert.doesNotMatch(text(await aside.innerText()), BANNED, `${label}: words`);
  run.checks += 3;
  await run.axe(page, `${label}: list open`);
  await run.shot(page, `sidebar-${label}-list`);

  // Escape shuts the list alone, and gives focus back to the name.
  await page.keyboard.press("Escape");
  assert.equal(await projectList(page).isVisible(), false, `${label}: Escape shuts the list`);
  assert.equal(await trigger(page).evaluate((el) => el === document.activeElement), true, `${label}: focus returns to the name`);
  if (drawer) assert.equal(await page.locator('[data-shell="v3"][data-mobile-open]').count(), 1, `${label}: the drawer stays open`);
  run.checks += 2;

  if (state === "many") {
    // Choosing the open one goes nowhere; another one is a switch, to the kind
    // of page this is; a press outside shuts the list and switches nothing.
    const chosen = () => page.evaluate(() => window.sidebarFixture.selected);
    await openList(page);
    await projectRows(page).filter({ hasText: named }).click();
    assert.deepEqual(await chosen(), [], `${label}: already open`);
    if (drawer) await openDrawer(page);
    await openList(page);
    await page.mouse.click(VIEWPORTS[viewport].width - 8, VIEWPORTS[viewport].height - 8);
    assert.equal(await projectList(page).isVisible(), false, `${label}: a press outside shuts the list`);
    assert.deepEqual(await chosen(), [], `${label}: and switches nothing`);
    if (drawer) await openDrawer(page);
    await openList(page);
    await projectRows(page).filter({ hasText: "Kitchen refit" }).click();
    assert.deepEqual(await chosen(), [{ id: "p-kitchen", surface: "home" }], `${label}: one guarded switch`);
    assert.equal(await projectList(page).isVisible(), false, `${label}: choosing shuts the list`);
    run.checks += 5;
  }
  assert.deepEqual(errors, [], `${label}: console`);
  run.checks += 1;
  await context.close();
}

/** The rail on a desk: the Project's dot alone, and the list opens beside it. */
async function checkRail(theme) {
  const { page, context, errors } = await run.open({ viewport: "desk", theme, state: "many", query: "&rail=1" });
  const aside = page.locator("aside");
  await trigger(page).waitFor();
  assert.equal(await page.locator('[data-shell="v3"][data-collapsed]').count(), 1, "rail: collapsed");
  const railOverflow = await aside.evaluate((node) => {
    const scroller = [...node.querySelectorAll("*")].find((el) => getComputedStyle(el).overflowY === "auto");
    return scroller ? scroller.scrollHeight - scroller.clientHeight : null;
  });
  assert.equal(railOverflow, 0, `rail: the full rail fits without scrolling (${railOverflow}px over)`);
  await openList(page);
  await projectRows(page).first().waitFor();
  assert.equal(await projectRows(page).count(), 8, "rail: the same list");
  const shown = await projectRows(page).first().evaluate((row) => {
    const name = [...row.children].find((child) => child.textContent);
    return { left: row.getBoundingClientRect().left, rail: row.closest("aside").getBoundingClientRect().right, name: name.getBoundingClientRect().width };
  });
  assert.ok(shown.left >= shown.rail && shown.name > 40, "rail: the list opens beside it, with names");
  assert.deepEqual(errors, [], "rail: console");
  run.checks += 5;
  await run.shot(page, `sidebar-rail-desk-${theme}`);
  await context.close();
}

try {
  await run.launch();
  const jobs = [];
  for (const viewport of Object.keys(VIEWPORTS)) {
    for (const theme of ["dark", "light"]) {
      for (const state of ["many", "none", "failed", "loading", "one", "wedding"]) jobs.push(() => checkReader({ viewport, theme, state }));
    }
  }
  for (const theme of ["dark", "light"]) jobs.push(() => checkRail(theme));
  // Every reader is a page of its own, so four at a time share one browser.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  }));

  console.log(`PASS sidebar fixture: ${run.checks} checks across ${Object.keys(VIEWPORTS).length} sizes, dark and light, six readers and the rail${capture ? `; ${run.shots.length} captures in ${path.relative(root, outDir)}` : ""}`);
} finally {
  await run.close();
}
