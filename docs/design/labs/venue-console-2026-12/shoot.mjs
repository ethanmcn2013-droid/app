// Photograph the directions: every direction × state × viewport.
//
//   node shoot.mjs                         all three, all states, all sizes
//   node shoot.mjs --v=b --states=home,give --viewports=390x844
//
// The skill's shots.mjs photographs one master with ?v= variants. An explore
// engagement has three separate artboards, so this is the same loop pointed
// at direction-<v>.html, with the same frame names (<v>-<state>--<WxH>.png)
// so pack-shots and the comparison surface read them unchanged.
//
// It is also the first honest check on a direction: it fails loudly on a
// console error, a page error or sideways overflow, which is the difference
// between "written" and "rendered".
import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = new Map(process.argv.slice(2).map((raw) => {
  const [k, ...rest] = raw.replace(/^--/, "").split("=");
  return [k, rest.length ? rest.join("=") : "true"];
}));
const config = JSON.parse(await readFile(path.join(HERE, "elevate.config.json"), "utf8"));
/* The explore record (three directions, ten states) has its own block, so the
   lock can retarget the top-level states and variants at the master. */
const EXPLORE = config.explore ?? config;
const VARIANTS = (args.get("v") ?? EXPLORE.variants.join(",")).split(",");
const STATES = (args.get("states") ?? EXPLORE.states.join(",")).split(",");
const FILTER = args.get("viewports")?.split(",") ?? null;
const OUT = path.join(HERE, args.get("out") ?? "shots");
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const problems = [];
let count = 0;
for (const viewport of config.viewports.filter((v) => !FILTER || FILTER.includes(v.name))) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 2,
    isMobile: Boolean(viewport.isMobile),
    hasTouch: Boolean(viewport.isMobile),
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  let where = "";
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${where}: console error: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`${where}: page error: ${e.message}`));
  for (const v of VARIANTS) {
    for (const state of STATES) {
      where = `${v}-${state}--${viewport.name}`;
      const url = new URL(pathToFileURL(path.join(HERE, `direction-${v}.html`)).href);
      url.searchParams.set("state", state);
      await page.goto(url.href, { waitUntil: "load" });
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const wide = [...document.querySelectorAll("body *")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.right > w + 1 && getComputedStyle(el).position !== "fixed";
        });
        return { scroll: document.documentElement.scrollWidth - w, first: wide[0]?.className?.toString?.() ?? wide[0]?.tagName ?? null, n: wide.length };
      });
      if (overflow.scroll > 1) problems.push(`${where}: page scrolls sideways by ${overflow.scroll}px`);
      await page.screenshot({ path: path.join(OUT, `${where}.png`), fullPage: args.get("full") === "true" });
      count += 1;
      process.stdout.write(`  ${where}.png${overflow.n ? `  (${overflow.n} clipped past the edge, first: ${overflow.first})` : ""}\n`);
    }
  }
  await context.close();
}
await browser.close();
console.log(`\n${count} frames in ${path.relative(process.cwd(), OUT)}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n` + problems.map((p) => "  " + p).join("\n"));
  process.exit(1);
}
