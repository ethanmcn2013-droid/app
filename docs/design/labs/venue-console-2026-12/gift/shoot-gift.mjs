// Photograph one gift direction: every scene at the sizes that matter, then
// three moments as deterministic twelve-still sequences, and a video of each
// moment for the reviewer's eye.
//
//   node gift/shoot-gift.mjs --key=a
//
// A direction is gift/gift-<key>.html. It takes ?scene= (and the brief's
// parameters) and exposes window.__gift = { scenes, scene, replay(), settle(), at(ms) }.
//
// Stills land in gift/shots/<key>-<scene>[-<variant>]--<WxH>.png at 1x, so a
// reviewer reads what a person would see. Sequences land in
// gift/shots/<key>-<moment>-seq-NN.png. Videos are working files and go to
// the session scratchpad, never into the repository.
//
// The run fails loudly on a console error, a page error, a failed request, a
// remote request or sideways scroll: "written" is not "rendered".
//
// One browser at a time. This machine is shared, so the script takes a lock
// before it launches and waits its turn if another direction is being shot.
import { chromium } from "@playwright/test";
import { mkdir, writeFile, rm, stat, readdir, rename } from "node:fs/promises";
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
if (!key || !/^[a-z][a-z0-9]*$/.test(key)) { console.error("usage: node gift/shoot-gift.mjs --key=a"); process.exit(2); }
const ONLY = args.has("only") ? new Set(args.get("only").split(",")) : null; // e.g. --only=stills or --only=seq,video
const MASTER = pathToFileURL(path.join(HERE, `gift-${key}.html`)).href;
const OUT = path.join(HERE, "shots");
const RUNS = path.join(process.env.GIFT_RUNS || path.join(os.tmpdir(), "gift-runs"), key); // working videos, outside the repository
await mkdir(OUT, { recursive: true });
await mkdir(RUNS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DESK = { w: 1440, h: 900 };
const PHONE = { w: 390, h: 844, mobile: true };
const MAIL = { w: 600, h: 1100 };
/* scene, variant (for the file name), extra query, sizes */
const STILLS = [
  ["give", "", "", [DESK, PHONE]],
  ["mint", "", "", [DESK, PHONE]],
  ["handover", "", "", [DESK, PHONE]],
  ["handover", "show", "show=1", [DESK, PHONE]],
  ["print", "", "", [DESK]],
  ["email", "", "", [MAIL, PHONE]],
  ["email", "dark", "mode=dark", [MAIL, PHONE]],
  ["email", "first", "frame=first", [MAIL]],
  ["email", "imagesoff", "images=off", [MAIL]],
  ["email", "text", "text=1", [MAIL]],
  ["redeem", "", "", [PHONE, DESK]],
  ["redeem", "nonames", "names=0", [PHONE]],
  ["flipped", "", "", [PHONE, DESK]],
  ["flipped", "nonames", "names=0", [PHONE]],
  ["start", "", "", [PHONE, DESK]],
  ["gone", "", "why=withdrawn", [PHONE, DESK]],
  ["gone", "started", "why=started", [PHONE, DESK]],
];
/* The three moments: what to load, how to start it, how long it runs. */
const MOMENTS = [
  { name: "mint", size: DESK, query: "scene=mint&at=0", total: 1400, start: "replay" },
  { name: "redeem", size: PHONE, query: "scene=redeem&at=0", total: 2400, start: "replay" },
  { name: "turn", size: PHONE, query: "scene=redeem", total: 900, start: "turn" },
  /* the email's image is recorded too, but not stepped */
  { name: "email", size: MAIL, query: "scene=email", total: 1400, start: "load", seq: false },
];

/* The lock: a directory, because making one is atomic. A lock older than
   six minutes belongs to a run that died, and is taken over. */
const LOCK = path.join(HERE, ".shoot.lock");
async function takeLock() {
  const began = Date.now();
  for (;;) {
    try { mkdirSync(LOCK); return; } catch {
      try { if (Date.now() - (await stat(LOCK)).mtimeMs > 360000) { await rm(LOCK, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() - began > 600000) { console.error("gave up waiting for the shoot lock"); process.exit(3); }
      await sleep(1500);
    }
  }
}

const report = { key, stills: [], sequences: [], videos: [], problems: [] };
function watch(page, name) {
  const note = (what) => report.problems.push(`${name}: ${what}`);
  page.on("console", (m) => { if (m.type() === "error") note(`console error: ${m.text().slice(0, 200)}`); });
  page.on("pageerror", (e) => note(`page error: ${String(e.message).slice(0, 200)}`));
  page.on("requestfailed", (r) => note(`request failed: ${r.url().slice(-80)}`));
  page.on("request", (r) => { if (/^https?:/.test(r.url())) note(`remote request: ${r.url().slice(0, 80)}`); });
  return note;
}
async function newContext(browser, size, extra = {}) {
  return browser.newContext({
    viewport: { width: size.w, height: size.h },
    deviceScaleFactor: 1,
    isMobile: !!size.mobile,
    hasTouch: !!size.mobile,
    ...extra,
  });
}
async function ready(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !!window.__gift, null, { timeout: 5000 });
}
async function sideways(page, note) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 1) note(`sideways scroll of ${over}px`);
}

await takeLock();
let exit = 0;
try {
  for (let i = 0; i < 40 && os.freemem() < 600 * 1024 * 1024; i++) await sleep(3000);
  const browser = await chromium.launch();
  try {
    /* 1. Every scene, settled. */
    if (!ONLY || ONLY.has("stills")) {
      for (const [scene, variant, query, sizes] of STILLS) {
        for (const size of sizes) {
          const name = `${key}-${scene}${variant ? `-${variant}` : ""}--${size.w}x${size.h}`;
          const context = await newContext(browser, size);
          const page = await context.newPage();
          const note = watch(page, name);
          await page.goto(`${MASTER}?scene=${scene}${query ? `&${query}` : ""}`);
          await ready(page);
          await page.waitForTimeout(2800); // an arrival that plays on load is allowed to finish on its own
          await page.evaluate(() => window.__gift.settle());
          await page.waitForTimeout(300);
          await sideways(page, note);
          const empty = await page.evaluate(() => document.body.innerText.trim().length < 40);
          if (empty) note("the screen is nearly empty");
          await page.screenshot({ path: path.join(OUT, `${name}.png`) });
          report.stills.push(`gift/shots/${name}.png`);
          await context.close();
        }
      }
    }
    /* 1b. Mint takes what was typed: another couple, with no wedding date.
       Every headline, register line and sentence must follow the field. */
    if (!ONLY || ONLY.has("stills") || ONLY.has("checks")) {
      const name = `${key}-mint-typed--${DESK.w}x${DESK.h}`;
      const context = await newContext(browser, DESK);
      const page = await context.newPage();
      const note = watch(page, name);
      await page.goto(`${MASTER}?scene=give`);
      await ready(page);
      await page.fill("#names", "Clodagh & Marcus");
      await page.fill("#wedding", "");
      await page.locator("#names").press("Enter");
      await page.waitForTimeout(1800);
      await page.evaluate(() => window.__gift.settle());
      await page.waitForTimeout(200);
      const seen = await page.evaluate(() => ({ text: (document.querySelector("#main") || document.body).innerText, live: (document.querySelector("[aria-live]") || { textContent: "" }).textContent }));
      if (!seen.text.includes("Clodagh & Marcus")) note("mint does not show the names that were typed");
      if (/Orla/.test(seen.text + seen.live)) note("mint still names Orla & Conor after other names were typed");
      if (!/No wedding date yet/.test(seen.text)) note("mint's register line does not say there is no wedding date");
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      report.stills.push(`gift/shots/${name}.png`);
      await context.close();
    }
    /* 2. The three moments, twelve stills each, stepped by hand. */
    if (!ONLY || ONLY.has("seq")) {
      for (const m of MOMENTS) {
        if (m.seq === false) continue;
        const context = await newContext(browser, m.size);
        const page = await context.newPage();
        const note = watch(page, `${key}-${m.name}-seq`);
        await page.goto(`${MASTER}?${m.query}`);
        await ready(page);
        await page.waitForTimeout(400);
        if (m.start === "replay") {
          await page.evaluate(() => { window.__gift.replay(); window.__gift.at(0); });
        } else {
          await page.evaluate(() => window.__gift.settle());
          await page.waitForTimeout(300);
          await page.evaluate(() => {
            const b = document.querySelector("[data-turn]");
            if (b) b.click(); else window.__gift.turn();
            document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; });
          });
        }
        const running = await page.evaluate(() => document.getAnimations().length);
        if (!running) note("no animations were found to step");
        for (let i = 0; i < 12; i++) {
          const t = Math.round((m.total * i) / 11);
          await page.evaluate((ms) => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }); }, t);
          await page.waitForTimeout(60);
          const file = `${key}-${m.name}-seq-${String(i + 1).padStart(2, "0")}.png`;
          await page.screenshot({ path: path.join(OUT, file) });
          report.sequences.push(`gift/shots/${file} @ ${t}ms`);
        }
        await sideways(page, note);
        await context.close();
      }
    }
    /* 3. Each moment once, in real time, on video (scratchpad only). */
    if (!ONLY || ONLY.has("video")) {
      for (const m of MOMENTS) {
        const dir = path.join(RUNS, `${m.name}-tmp`);
        await rm(dir, { recursive: true, force: true });
        const context = await newContext(browser, m.size, { recordVideo: { dir, size: { width: m.size.w, height: m.size.h } } });
        const page = await context.newPage();
        const note = watch(page, `${key}-${m.name}-video`);
        if (m.start !== "turn") {
          await page.goto(`${MASTER}?${m.query.replace(/&at=0/, "")}`);
          await ready(page);
          await page.waitForTimeout(m.total + 1200);
        } else {
          await page.goto(`${MASTER}?${m.query}`);
          await ready(page);
          await page.waitForTimeout(2800);
          await page.evaluate(() => window.__gift.settle());
          await page.waitForTimeout(600);
          await page.evaluate(() => { const b = document.querySelector("[data-turn]"); if (b) b.click(); else window.__gift.turn(); });
          await page.waitForTimeout(m.total + 900);
          await page.evaluate(() => { const b = document.querySelector("[data-turn]"); if (b) b.click(); else window.__gift.turn(); });
          await page.waitForTimeout(m.total + 600);
        }
        await sideways(page, note);
        await context.close();
        const files = (await readdir(dir)).filter((f) => f.endsWith(".webm"));
        if (files.length) {
          const target = path.join(RUNS, `${key}-${m.name}.webm`);
          await rm(target, { force: true });
          await rename(path.join(dir, files[0]), target);
          report.videos.push(target);
        } else note("no video was written");
        await rm(dir, { recursive: true, force: true });
      }
    }
  } finally { await browser.close(); }
  await writeFile(path.join(OUT, `report-${key}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ key, stills: report.stills.length, sequences: report.sequences.length, videos: report.videos, problems: report.problems }, null, 2));
  if (report.problems.length) exit = 1;
} finally { await rm(LOCK, { recursive: true, force: true }); }
process.exit(exit);
