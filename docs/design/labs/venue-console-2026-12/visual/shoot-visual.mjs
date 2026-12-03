// Photograph one visual treatment: four screens at the desk size, two on a
// phone, and Home in full.
//
//   node visual/shoot-visual.mjs --key=k1
//
// A treatment is visual/<key>.html and takes ?state=home|give|plan|insights.
// Frames land in visual/shots/<key>-<state>--<WxH>.png at 1x, so a reviewer
// reads what a person would see. The run fails loudly on a console error, a
// page error, a failed request or sideways scroll: "written" is not
// "rendered".
//
// One browser at a time. This machine is shared, so the script takes a lock
// before it launches and waits its turn if another treatment is being shot.
import { chromium } from "@playwright/test";
import { mkdir, writeFile, rm, stat } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = new Map(process.argv.slice(2).map((raw) => {
  const [k, ...rest] = raw.replace(/^--/, "").split("=");
  return [k, rest.length ? rest.join("=") : "true"];
}));
const key = args.get("key");
if (!key || !/^k[0-9]+$/.test(key)) { console.error("usage: node visual/shoot-visual.mjs --key=k1"); process.exit(2); }

const FRAMES = [
  { state: "home", w: 1440, h: 900 },
  { state: "give", w: 1440, h: 900 },
  { state: "plan", w: 1440, h: 900 },
  { state: "insights", w: 1440, h: 900 },
  { state: "home", w: 390, h: 844, mobile: true },
  { state: "plan", w: 390, h: 844, mobile: true },
  { state: "home", w: 1440, h: 900, full: true },
];
const OUT = path.join(HERE, "shots");
await mkdir(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* The lock: a directory, because making one is atomic. A lock older than
   four minutes belongs to a run that died, and is taken over. */
const LOCK = path.join(HERE, ".shoot.lock");
async function takeLock() {
  const began = Date.now();
  for (;;) {
    try { mkdirSync(LOCK); return; } catch {
      try { if (Date.now() - (await stat(LOCK)).mtimeMs > 240000) { await rm(LOCK, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() - began > 600000) { console.error("gave up waiting for the shoot lock"); process.exit(3); }
      await sleep(1500);
    }
  }
}
await takeLock();
let exit = 0;
try {
  for (let i = 0; i < 40 && os.freemem() < 600 * 1024 * 1024; i++) await sleep(3000);
  const browser = await chromium.launch();
  const report = { key, frames: [], problems: [] };
  try {
    for (const f of FRAMES) {
      const context = await browser.newContext({
        viewport: { width: f.w, height: f.h },
        deviceScaleFactor: 1,
        isMobile: !!f.mobile,
        hasTouch: !!f.mobile,
      });
      const page = await context.newPage();
      const name = `${key}-${f.state}--${f.full ? `${f.w}xfull` : `${f.w}x${f.h}`}`;
      const note = (what) => report.problems.push(`${name}: ${what}`);
      page.on("console", (m) => { if (m.type() === "error") note(`console error: ${m.text().slice(0, 200)}`); });
      page.on("pageerror", (e) => note(`page error: ${String(e.message).slice(0, 200)}`));
      page.on("requestfailed", (r) => note(`request failed: ${r.url().slice(-80)}`));
      page.on("request", (r) => { if (/^https?:/.test(r.url())) note(`remote request: ${r.url().slice(0, 80)}`); });
      await page.goto(`${pathToFileURL(path.join(HERE, `${key}.html`)).href}?state=${f.state}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1600); // let an entrance finish; a still shows the settled screen
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 1) note(`sideways scroll of ${over}px`);
      const empty = await page.evaluate(() => document.body.innerText.trim().length < 40);
      if (empty) note("the screen is nearly empty");
      await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: !!f.full });
      report.frames.push(`visual/shots/${name}.png`);
      await context.close();
    }
  } finally { await browser.close(); }
  await writeFile(path.join(OUT, `report-${key}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (report.problems.length) exit = 1;
} finally { await rm(LOCK, { recursive: true, force: true }); }
process.exit(exit);
