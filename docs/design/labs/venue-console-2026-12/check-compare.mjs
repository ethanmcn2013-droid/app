// Check the built comparison surface the way a reader will use it.
//
//   node check-compare.mjs [--shots=<dir>]
//
// Opens compare/index.html at a desk size and a phone size and fails on a
// console error, a frame that does not load, sideways scroll, or a control
// that does not do what it says. Run after build-compare.mjs and before the
// page is published.
import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = new Map(process.argv.slice(2).map((raw) => {
  const [k, ...rest] = raw.replace(/^--/, "").split("=");
  return [k, rest.join("=")];
}));
const SHOTS = args.get("shots") || null;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const config = JSON.parse(await readFile(path.join(HERE, "elevate.config.json"), "utf8"));
/* The explore record (three directions, ten states) has its own block, so the
   lock can retarget the top-level states and variants at the master. */
const EXPLORE = config.explore ?? config;
const url = pathToFileURL(path.join(HERE, "compare", "index.html")).href;
const problems = [];
const browser = await chromium.launch();

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const tag = `${size.width}`;
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${tag}: console error: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`${tag}: page error: ${e.message}`));
  page.on("requestfailed", (r) => { if (r.url().startsWith("file:")) problems.push(`${tag}: did not load ${r.url().split("/").pop()}`); });
  await page.goto(url, { waitUntil: "load" });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) problems.push(`${tag}: page scrolls sideways by ${overflow}px`);
  const emptySlots = await page.evaluate(() => [...document.querySelectorAll("[data-slot]")].filter((n) => !n.textContent.trim()).map((n) => n.dataset.slot));
  if (emptySlots.length) problems.push(`${tag}: empty words: ${emptySlots.join(", ")}`);

  if (size.width > 1000) {
    /* Every frame, reached the way a reader reaches it. */
    let loaded = 0;
    for (const v of EXPLORE.variants) for (const state of EXPLORE.states) for (const viewport of config.viewports) {
      await page.click(`#segDirection button[data-value="${v}"]`);
      await page.click(`#segState button[data-value="${state}"]`);
      await page.click(`#segViewport button[data-value="${viewport.name}"]`);
      const ok = await page.evaluate(async () => {
        const img = document.getElementById("frameImg");
        try { await img.decode(); } catch { return false; }
        return img.naturalWidth > 0;
      });
      if (ok) loaded += 1; else problems.push(`${tag}: frame ${v}-${state}--${viewport.name} did not load`);
    }
    console.log(`  ${loaded} of ${EXPLORE.variants.length * EXPLORE.states.length * config.viewports.length} frames load in the flip`);

    /* Keys: 2 selects the second direction, the right arrow steps the state. */
    await page.click(`#segDirection button[data-value="a"]`);
    await page.click(`#segState button[data-value="home"]`);
    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("2");
    await page.keyboard.press("ArrowRight");
    const label = await page.textContent("#stageLabel");
    if (!/B · Compliments · Giving a plan/.test(label)) problems.push(`${tag}: keys gave "${label}"`);

    /* The lightbox opens on the frame and Escape closes it, returning focus. */
    await page.click("#frameBtn");
    if (!(await page.evaluate(() => document.getElementById("box").hasAttribute("data-open")))) problems.push(`${tag}: frame did not open at full size`);
    await page.keyboard.press("Escape");
    if (await page.evaluate(() => document.getElementById("box").hasAttribute("data-open"))) problems.push(`${tag}: Escape did not close the frame`);
    if (!(await page.evaluate(() => document.activeElement?.id === "frameBtn"))) problems.push(`${tag}: focus did not return to the frame`);

    /* A strip frame moves the flip to that direction and state. */
    await page.click('[data-strip="c"] .shot:nth-child(3) button');
    const moved = await page.textContent("#stageLabel");
    if (!/C · Season · One plan/.test(moved)) problems.push(`${tag}: strip gave "${moved}"`);
  }

  /* Reactions: a pick, a keep, a drop with a note, and the digest reads back. */
  await page.check('input[name="pick"][value="b"]');
  await page.fill("#overall", "Keep the preview.");
  await page.click('.reactRow:nth-child(3) .cell:nth-child(2) .thumb[data-v="up"]');
  await page.click('.reactRow:nth-child(2) .cell:nth-child(4) .thumb[data-v="down"]');
  await page.fill('.reactRow:nth-child(2) .cell:nth-child(4) textarea', "The ribbon is too much.");
  const digest = await page.textContent("#digestOut");
  for (const expected of ["Pick: B · Compliments", "Overall: Keep the preview.", "2 Giving a plan: keep", "1 Chrome and navigation: drop. The ribbon is too much."]) {
    if (!digest.includes(expected)) problems.push(`${tag}: digest is missing "${expected}"`);
  }
  if (SHOTS) {
    await page.screenshot({ path: path.join(SHOTS, `compare-top--${tag}.png`) });
    await page.locator("#flip").scrollIntoViewIfNeeded();
    await page.evaluate(() => document.getElementById("flip").scrollIntoView());
    await page.screenshot({ path: path.join(SHOTS, `compare-flip--${tag}.png`) });
    await page.evaluate(() => document.getElementById("dir-b").scrollIntoView());
    await page.screenshot({ path: path.join(SHOTS, `compare-direction--${tag}.png`) });
    await page.evaluate(() => document.getElementById("react").scrollIntoView());
    await page.screenshot({ path: path.join(SHOTS, `compare-react--${tag}.png`) });
  }
  /* Clear leaves nothing behind. */
  await page.click("#clearDigest");
  const cleared = await page.textContent("#digestOut");
  if (!/Pick: not chosen yet$/.test(cleared.trim())) problems.push(`${tag}: clear left "${cleared}"`);
  await context.close();
}
await browser.close();

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n` + problems.map((p) => "  " + p).join("\n"));
  process.exit(1);
}
console.log("comparison surface: no problems at 1440 or 390");
