// Photograph one direction: all 24 frames of the brief's state list.
//
//   node shoot.mjs --key=d1                 every frame
//   node shoot.mjs --key=d1 --only=home,plan  only frames of these states
//
// A direction is <key>.html answering ?state=<id>&theme=dark|light. Frames land
// in shots/<key>-<state>--<W>x<H>[-light].png at 1x, so a reviewer reads what a
// person would see. The run fails loudly on a console error, a page error, a
// failed or remote request, sideways scroll or a near-empty screen: "written"
// is not "rendered".
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { LAB, withBrowser, artboardUrl } from "./browser.mjs";
import { FRAMES, frameName } from "./frames.mjs";

const args = new Map(process.argv.slice(2).map((raw) => {
  const [k, ...rest] = raw.replace(/^--/, "").split("=");
  return [k, rest.length ? rest.join("=") : "true"];
}));
const key = args.get("key");
if (!key || !/^d[0-9]+$/.test(key)) { console.error("usage: node shoot.mjs --key=d1 [--only=home,plan]"); process.exit(2); }
const only = args.get("only")?.split(",");
const frames = FRAMES.filter((f) => !only || only.includes(f.state));

const OUT = path.join(LAB, "shots");
await mkdir(OUT, { recursive: true });
const report = { key, frames: [], problems: [] };

await withBrowser(`shoot ${key}`, async (browser) => {
  for (const f of frames) {
    const context = await browser.newContext({
      viewport: { width: f.w, height: f.h },
      deviceScaleFactor: 1,
      isMobile: !!f.mobile,
      hasTouch: !!f.mobile,
      colorScheme: f.theme,
      reducedMotion: "no-preference",
    });
    const page = await context.newPage();
    const name = frameName(key, f);
    const note = (what) => report.problems.push(`${name}: ${what}`);
    page.on("console", (m) => { if (m.type() === "error") note(`console error: ${m.text().slice(0, 200)}`); });
    page.on("pageerror", (e) => note(`page error: ${String(e.message).slice(0, 200)}`));
    page.on("requestfailed", (r) => note(`request failed: ${r.url().slice(-80)}`));
    page.on("request", (r) => { if (/^https?:/.test(r.url())) note(`remote request: ${r.url().slice(0, 80)}`); });
    await page.goto(artboardUrl(key, { state: f.state, theme: f.theme }));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1800); // let an entrance finish; a still shows the settled screen
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) note(`sideways scroll of ${over}px`);
    const text = await page.evaluate(() => document.body.innerText.trim().length);
    if (text < 40) note("the screen is nearly empty");
    const state = await page.evaluate(() => document.documentElement.dataset.state ?? document.body.dataset.state ?? "");
    if (state !== f.state) note(`artboard reports state "${state}", expected "${f.state}"`);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    report.frames.push(`shots/${name}.png`);
    await context.close();
  }
});

await writeFile(path.join(OUT, `report-${key}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.problems.length ? 1 : 0);
