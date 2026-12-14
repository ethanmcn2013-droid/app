#!/usr/bin/env node
/**
 * Film the Timeline showcase (`/showcase/timeline`) frame by frame.
 *
 *   node scripts/showcase/film-timeline.mjs --out <dir> [--name desktop-v1] [--origin http://localhost:3217]
 *     [--width 1440 --height 900 --dsf 1 --fps 60] [--from 0 --to <ms>] [--sheet-every 12] [--format png|jpeg] [--prores]
 *
 * The page waits at its start (`?autoplay=0`) and is drawn a frame at a time
 * through `window.__showcase.seek(ms)`; its length is the script's own
 * (`durationMs`). Under 700px wide the page plays its phone script, so
 * `--width 390 --height 844 --dsf 2` films that one.
 */
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { capture } from "./capture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(path.join(ROOT, "package.json"));
const { chromium } = require(require.resolve("@playwright/test", { paths: [ROOT] }));

const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1] ?? true; };
const origin = arg("origin", "http://localhost:3217");
const width = Number(arg("width", 1440));
const height = Number(arg("height", 900));
const dsf = Number(arg("dsf", 1));
const url = `${origin}/showcase/timeline?autoplay=0`;

/** How long the script for this width is: asked of the page itself. */
async function durationOf() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof window.__showcase?.durationMs === "number");
    return await page.evaluate(() => window.__showcase.durationMs);
  } finally { await browser.close(); }
}

const from = Number(arg("from", 0));
const duration = Number(arg("to", await durationOf())) - from;
const report = await capture({
  url, name: String(arg("name", "timeline-showcase")), out: String(arg("out", path.join(ROOT, "scripts/showcase/out"))),
  width, height, dsf, fps: Number(arg("fps", 60)), duration, from,
  format: String(arg("format", "png")), prores: Boolean(arg("prores", false)),
  // The page is narrower than a real pointer's reach matters: park the real mouse where nothing is.
  script: { setup: [{ type: "mouse", x: 2, y: height - 2 }], actions: [] },
  sheet: true, sheetEvery: Number(arg("sheet-every", 12)), sheetCols: Number(arg("sheet-cols", 6)), sheetWidth: Number(arg("sheet-width", 420)),
});
const { hashes, ...rest } = report;
console.log(JSON.stringify({ ...rest, fromMs: from, durationMs: duration, uniqueFrames: new Set(hashes).size }, null, 2));
