// Check the review page renders: no console or page error, no sideways
// scroll, every frame decoded, tabs work by keyboard. Photographs the top of
// the page and one look on a desk and a phone into visual/shots/_review-*.png.
//
//   node visual/check-review.mjs
import { chromium } from "@playwright/test";
import { rm, stat } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const URL = pathToFileURL(path.join(HERE, "review.html")).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOCK = path.join(HERE, ".shoot.lock");
for (const began = Date.now(); ;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - (await stat(LOCK)).mtimeMs > 240000) { await rm(LOCK, { recursive: true, force: true }); continue; } } catch { continue; }
    if (Date.now() - began > 600000) { console.error("gave up waiting for the lock"); process.exit(3); }
    await sleep(1500);
  }
}
const problems = [];
try {
  const browser = await chromium.launch();
  for (const vp of [{ name: "1440", width: 1440, height: 900 }, { name: "390", width: 390, height: 844, mobile: true }]) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
    const page = await context.newPage();
    page.on("console", (m) => { if (m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text())) problems.push(`${vp.name}: console ${m.text().slice(0, 160)}`); });
    page.on("pageerror", (e) => problems.push(`${vp.name}: page error ${e.message}`));
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 1) problems.push(`${vp.name}: sideways scroll ${over}px`);
    const broken = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll("img[data-frame]")];
      const bad = [];
      /* Frames in hidden tabs are lazy and never load on their own: decode
         a fresh copy of each source instead, with a time limit. */
      for (const img of imgs) {
        const probe = new Image();
        probe.src = img.getAttribute("src") || "";
        const ok = await Promise.race([probe.decode().then(() => probe.naturalWidth > 0, () => false), new Promise((r) => setTimeout(() => r(false), 5000))]);
        if (!ok) bad.push(img.dataset.frame);
      }
      return { total: imgs.length, bad };
    });
    if (broken.bad.length) problems.push(`${vp.name}: frames not decoded ${broken.bad.join(", ")}`);
    await page.screenshot({ path: path.join(HERE, "shots", `_review-top--${vp.name}.png`) });
    /* Keyboard: focus the first tab of the first look, arrow right, expect the second pane shown. */
    const firstTab = page.locator('[role="tab"]').first();
    await firstTab.focus();
    await page.keyboard.press("ArrowRight");
    const tabOk = await page.evaluate(() => {
      const tabs = [...document.querySelector("[data-viewer]").querySelectorAll('[role="tab"]')];
      return tabs[1].getAttribute("aria-selected") === "true" && document.activeElement === tabs[1] && !document.getElementById(tabs[1].getAttribute("aria-controls")).hidden;
    });
    if (!tabOk) problems.push(`${vp.name}: arrow key did not move to the next screen tab`);
    await page.keyboard.press("ArrowLeft");
    await page.locator(".look").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(HERE, "shots", `_review-look--${vp.name}.png`) });
    console.log(`${vp.name}: ${broken.total} frames, overflow ${over}px, tabs ${tabOk ? "ok" : "FAIL"}`);
    await context.close();
  }
  await browser.close();
} finally { await rm(LOCK, { recursive: true, force: true }); }
console.log(problems.length ? "PROBLEMS:\n  " + problems.join("\n  ") : "no problems");
process.exit(problems.length ? 1 : 0);
