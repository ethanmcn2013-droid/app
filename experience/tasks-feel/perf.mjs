/**
 * What a drop and a tick cost the main thread, on the lab board at 4x CPU
 * slowdown (a stand-in for lower-powered hardware). Reduced motion, so the
 * numbers are render and layout, not animation. Local only.
 *   node experience/tasks-feel/perf.mjs <chromium path>
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const exe = process.argv[2];
const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto("http://127.0.0.1:3218/?feel=c");
await page.waitForSelector("[data-board] [data-lane]");
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.evaluate(() => {
  window.__long = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({ type: "longtask" });
  window.__renders = 0;
});
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const work = async (act) => {
  await page.evaluate(() => (window.__long.length = 0));
  await act();
  await page.waitForTimeout(450);
  return page.evaluate(() => Math.round(window.__long.reduce((s, d) => s + d, 0)));
};
const drops = [];
for (let i = 0; i < 8; i += 1) {
  const src = i % 2 ? "doing" : "todo";
  const dst = i % 2 ? "todo" : "doing";
  const c = page.locator(`[data-lane="${src}"] [data-tray-body] > [data-id]`).first();
  const cb = await c.locator("p").first().boundingBox();
  const db = await page.locator(`[data-lane="${dst}"] [data-tray-body]`).boundingBox();
  await page.mouse.move(cb.x + 20, cb.y + 8);
  await page.mouse.down();
  await page.mouse.move(db.x + db.width / 2, db.y + 40, { steps: 6 });
  await page.waitForTimeout(250);
  drops.push(await work(() => page.mouse.up()));
}
const ticks = [];
for (let i = 0; i < 6; i += 1) {
  const t = page.locator('[data-lane="review"] [data-tray-body] > [data-id]').first().locator('[data-act="tick"]');
  ticks.push(await work(() => t.click()));
}
const selects = [];
for (let i = 0; i < 6; i += 1) {
  const c = page.locator('[data-lane="waiting"] [data-tray-body] > [data-id]').nth(i % 3).locator("p").first();
  selects.push(await work(() => c.click({ modifiers: ["Control"] })));
}
console.log(JSON.stringify({ cpu: "4x slower", dropLongTaskMs: { median: median(drops), all: drops }, tickLongTaskMs: { median: median(ticks), all: ticks }, selectLongTaskMs: { median: median(selects), all: selects } }));
await browser.close();
