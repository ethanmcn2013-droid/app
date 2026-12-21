/** Records the same drag, press and completion under each feel. Local only. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const [exe, out, ...feels] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, executablePath: exe });
for (const feel of feels) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: `${out}/${feel}`, size: { width: 1920, height: 1080 } }, colorScheme: "light" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:3218/?feel=${feel}`);
  await page.waitForSelector("[data-board] [data-lane]");
  await page.evaluate(() => document.querySelector("[data-feel-lab]").style.display = "none");
  await page.waitForTimeout(600);
  const slow = async (x, y, steps) => page.mouse.move(x, y, { steps });
  for (let round = 0; round < 2; round += 1) {
    const card = page.locator('[data-lane="todo"] [data-tray-body] > [data-id]').nth(1);
    const b = await card.locator("p").first().boundingBox();
    const to = await page.locator('[data-lane="doing"] [data-tray-body]').boundingBox();
    await slow(b.x + 30, b.y + 8, 10);
    await page.waitForTimeout(300);
    await page.mouse.down();
    await page.waitForTimeout(140);
    await slow(b.x + 60, b.y + 30, 8);
    await slow(to.x + to.width / 2, to.y + 150, 40);
    await page.waitForTimeout(350);
    await page.mouse.up();
    await page.waitForTimeout(900);
  }
  const tick = page.locator('[data-lane="doing"] [data-tray-body] > [data-id]').first().locator('[data-act="tick"]');
  const tb = await tick.boundingBox();
  await slow(tb.x + tb.width / 2, tb.y + tb.height / 2, 15);
  await page.waitForTimeout(300);
  await page.mouse.down();
  await page.waitForTimeout(110);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  await context.close();
}
await browser.close();
