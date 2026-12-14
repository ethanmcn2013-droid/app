#!/usr/bin/env node
/**
 * Deterministic frame-by-frame capture of a real page, for showcase films.
 *
 * Nothing on the page runs on the wall clock while frames are taken:
 *   - JS time (setTimeout, setInterval, requestAnimationFrame, Date,
 *     performance.now) is Playwright's fake clock, paused, and moved on by
 *     exactly 1000/fps ms per frame with `clock.runFor`.
 *   - Every CSS animation, CSS transition and WAAPI animation is paused and
 *     put at its own time by hand each frame. They are collected again every
 *     frame, so ones made later (a hover, a click, `el.animate`) are caught.
 *     `el.animate` is wrapped so a JS animation knows the fake time it was
 *     made at; CSS ones are taken as born on the frame they first appear.
 *   - Between frames the page is let settle on the real clock (React commits
 *     through MessageChannel, images load and decode, CSS events fire) until
 *     the DOM has been still for two real frames. Fake time does not move
 *     while it settles, so a slow image never costs a frame.
 * Chrome runs with --disable-gpu by default: software raster is byte-identical
 * run to run (the GPU path differs by 1 level in a few pixels of scaled
 * images every frame) and was faster here. `--gpu` turns it back on.
 * If the page has `window.__showcase.seek(ms)`, it is called each frame after
 * the clock and animations are stepped, so it has the last word on whatever it
 * sets. It may return a promise, but must not wait on setTimeout or rAF (they
 * are on the paused clock); it may await `window.__cap.frames(n)`, real frames.
 * `window.__showcase.ready`, if there is one, is awaited before the first frame.
 * The Timeline showcase is filmed with `scripts/showcase/film-timeline.mjs`.
 *
 * Usage (CLI):
 *   node scripts/showcase/capture.mjs --url <url> --name clip --out <dir>
 *     [--width 1440 --height 900 --dsf 1 --fps 60 --duration 4000]
 *     [--script actions.json|actions.mjs] [--format png|jpeg --quality 95]
 *     [--prores] [--no-mp4] [--time <epoch ms>] [--mem] [--gpu] [--chrome-args=a,b]
 *     [--sheet --sheet-every 6 --sheet-cols 6 --sheet-width 360 --sheet-crop x,y,w,h]
 *   node scripts/showcase/capture.mjs compare <dirA> <dirB>
 *
 * Script: a JSON array, or an .mjs whose default export is an array (or
 * `{ setup, actions }`). Each action has `at` (ms from frame 0; snapped to
 * the frame at or after it; `setup` runs before frame 0) and one of:
 *   { type: "attr", selector, name, value? }   set an attribute
 *   { type: "removeAttr", selector, name }
 *   { type: "hover", selector }                real mouse move to its centre
 *   { type: "mouse", x, y }                    real mouse move
 *   { type: "click", selector }                real mouse click at its centre
 *   { type: "key", key }                       real key press
 *   { type: "call", fn: "a.b.c", args: [] }    call a window function
 *   { type: "eval", js: "expression" }         evaluate in the page
 *   { type: "fn", run: async (page) => {} }    (.mjs only) anything with Playwright
 * Selectors are Playwright selectors (CSS by default); the first match is used.
 *
 * Programmatic: `import { capture, contactSheet, compareRuns } from "./capture.mjs"`.
 */

import { createRequire } from "node:module";
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(path.join(ROOT, "package.json"));
const { chromium } = require(require.resolve("@playwright/test", { paths: [ROOT] }));

/** Runs in the page before anything else, and before the fake clock is installed, so the real rAF is kept. */
const RUNTIME = () => {
  if (window.__cap) return;
  const realRAF = window.requestAnimationFrame.bind(window);
  const birth = new WeakMap();
  const done = new WeakSet();
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const a = animate.apply(this, args);
    // Once frames are being stepped, one born in script (a seek pressing a real button) is held at its start
    // at once: left running it would play out on the real clock while the frame settles (an image decoding).
    if (cap.started) { birth.set(a, cap.now); a.pause(); a.currentTime = 0; } else birth.set(a, performance.now());
    return a;
  };
  let mutations = 0;
  const watch = () => new MutationObserver(() => { mutations++; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  if (document.documentElement) watch(); else document.addEventListener("DOMContentLoaded", watch);
  const decoded = new WeakSet();
  const inSight = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const cap = {
    started: false,
    now: 0,
    /** Real frames. Each one first stops any animation born since the last, so a short one cannot run out on the real clock. */
    frames: (n) => new Promise((resolve) => { let i = 0; const f = () => { cap.catchNew(); return ++i >= n ? resolve() : realRAF(f); }; realRAF(f); }),
    catchNew() {
      if (!cap.started) return;
      for (const a of document.getAnimations()) {
        if (birth.has(a) || done.has(a)) continue;
        birth.set(a, cap.now);
        a.pause();
        a.currentTime = 0;
      }
    },
    /** Real time passes, fake time does not, until the page is still and its visible images are decoded. */
    async settle({ quietFrames = 2, maxFrames = 120 } = {}) {
      await cap.frames(1);
      let quiet = 0;
      let seen = mutations;
      for (let i = 0; i < maxFrames && quiet < quietFrames; i++) {
        const imgs = [...document.images].filter((img) => img.currentSrc && inSight(img) && !decoded.has(img));
        if (imgs.length) {
          await Promise.race([
            Promise.all(imgs.map((img) => (img.decode ? img.decode() : Promise.resolve()).then(() => decoded.add(img), () => decoded.add(img)))),
            cap.frames(30),
          ]);
        }
        await cap.frames(1);
        if (mutations === seen && !imgs.length) quiet++; else { quiet = 0; seen = mutations; }
      }
      await document.fonts.ready;
    },
    /** Pause every animation and put it at fake time `now`. Returns how many are live. */
    dt: 1000 / 60,
    /** Until no animation with an end is still running (loops are left alone), at most `maxMs`. */
    async idle(maxMs = 8000) {
      const until = Date.now() + maxMs; // Date is still flowing here: the clock is installed but not paused.
      const busy = () => document.getAnimations().some((a) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime));
      while (busy() && Date.now() < until) await cap.frames(1);
      await cap.frames(2);
    },
    sync(now) {
      let live = 0;
      for (const a of document.getAnimations()) {
        if (done.has(a)) continue;
        if (!birth.has(a)) {
          // Already running when capture starts: how far along depends on how long the page took
          // to load, so a loop starts again from its beginning and anything else is put on a whole frame.
          const along = cap.started || !Number.isFinite(a.effect?.getComputedTiming().endTime) ? 0 : Math.round((a.currentTime ?? 0) / (a.playbackRate || 1) / cap.dt) * cap.dt;
          birth.set(a, now - along);
        }
        if (a.playState !== "paused") a.pause();
        const rate = a.playbackRate || 1;
        const t = Math.max(0, (now - birth.get(a)) * rate);
        const end = a.effect?.getComputedTiming().endTime ?? Infinity;
        if (Number.isFinite(end) && t >= end) {
          // Let it end as it would have: events fire, a filled one holds, a transition leaves.
          a.currentTime = end;
          try { a.finish(); } catch { /* nothing to finish */ }
          done.add(a);
          continue;
        }
        a.currentTime = t;
        live++;
      }
      cap.started = true;
      cap.now = now;
      return live;
    },
  };
  window.__cap = cap;
};

/** Raster the same way every time: no late image decodes, no compositor-thread animation, whole tiles. */
const STEADY = ["--disable-checker-imaging", "--disable-threaded-animation", "--disable-threaded-scrolling", "--run-all-compositor-stages-before-draw", "--disable-partial-raster", "--disable-image-animation-resync"];

const HIDE_DEV = "nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; }";

function arg(argv, name, fallback) {
  const eq = argv.find((x) => x.startsWith(`--${name}=`));
  if (eq) return eq.slice(name.length + 3);
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = argv[i + 1];
  return v === undefined || v.startsWith("--") ? true : v;
}

async function loadScript(file) {
  if (!file) return { setup: [], actions: [] };
  const mod = file.endsWith(".json") ? JSON.parse(fs.readFileSync(file, "utf8")) : (await import(pathToFileURL(path.resolve(file)).href)).default;
  return Array.isArray(mod) ? { setup: [], actions: mod } : { setup: mod.setup ?? [], actions: mod.actions ?? [] };
}

async function centre(page, selector) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`Nothing to point at: ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Two real frames, after which any animation the last input started has been stopped where it began.
 * An input's transitions are made in the style update after the next rAF, so they are caught on the
 * second; one frame was not enough, and a short hover transition sometimes ran out on the real clock.
 */
const beat = (page) => page.evaluate(() => window.__cap.frames(2));

async function act(page, a) {
  switch (a.type) {
    case "attr": return page.locator(a.selector).first().evaluate((el, [n, v]) => el.setAttribute(n, v), [a.name, a.value ?? ""]);
    case "removeAttr": return page.locator(a.selector).first().evaluate((el, n) => el.removeAttribute(n), a.name);
    case "hover": { const c = await centre(page, a.selector); await page.mouse.move(c.x, c.y); return beat(page); }
    case "mouse": await page.mouse.move(a.x, a.y); return beat(page);
    // Down and up are a frame apart, each followed by a beat: a press (:active) that is let go
    // turns its transition round from wherever it has got to, so that must not be the real clock.
    case "click": { const c = await centre(page, a.selector); await page.mouse.move(c.x, c.y); await beat(page); await page.mouse.down(); await beat(page); await page.mouse.up(); return beat(page); }
    case "key": await page.keyboard.down(a.key); await beat(page); await page.keyboard.up(a.key); return beat(page);
    case "call": return page.evaluate(([fn, args]) => { const parts = fn.split("."); const name = parts.pop(); const owner = parts.reduce((o, k) => o[k], window); return owner[name](...args); }, [a.fn, a.args ?? []]);
    case "eval": return page.evaluate(a.js);
    case "fn": return a.run(page);
    default: throw new Error(`Unknown action: ${a.type}`);
  }
}

const sha = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 16);

function chromeMemoryMB() {
  // Working set of the Chrome this process launched and everything under it (Windows only).
  try {
    const out = execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"name='chrome.exe'\" | ForEach-Object { \"$($_.ProcessId) $($_.ParentProcessId) $($_.WorkingSetSize)\" }"], { encoding: "utf8" });
    const rows = out.trim().split(/\r?\n/).map((l) => l.trim().split(/\s+/).map(Number));
    const mine = new Set([process.pid]);
    let total = 0;
    for (let grew = true; grew;) {
      grew = false;
      for (const [id, parent, ws] of rows) if (!mine.has(id) && mine.has(parent)) { mine.add(id); total += ws; grew = true; }
    }
    return Math.round(total / 1048576);
  } catch { return null; }
}

/**
 * Capture `duration` ms of `url` at `fps`. Returns timings, frame hashes and file paths.
 */
export async function capture(opts) {
  const o = { width: 1440, height: 900, dsf: 1, fps: 60, duration: 3000, format: "png", quality: 95, mp4: true, prores: false, keepFrames: true, hideDev: true, settle: {}, mem: false, ...opts };
  const { setup, actions } = o.script ?? (await loadScript(o.scriptFile));
  const dir = path.join(o.out, o.name);
  const framesDir = path.join(dir, "frames");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });
  const dt = 1000 / o.fps;
  const count = Math.round((o.duration / 1000) * o.fps) + 1;
  const ext = o.format === "jpeg" ? "jpg" : "png";
  const time = o.time ?? Math.floor(Date.now() / 3600000) * 3600000;
  const t0 = Date.now();

  const browser = await chromium.launch({ channel: "chrome", args: ["--force-color-profile=srgb", "--hide-scrollbars", "--disable-lcd-text", "--font-render-hinting=none", ...(o.gpu ? [] : ["--disable-gpu"]), ...STEADY, ...(o.chromeArgs ?? [])] });
  const errors = [];
  const memory = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: o.width, height: o.height }, deviceScaleFactor: o.dsf, reducedMotion: "no-preference", colorScheme: o.colorScheme ?? "light" });
    await ctx.addInitScript(RUNTIME);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
    await page.clock.install({ time });
    await page.goto(o.url, { waitUntil: "networkidle" });
    if (o.hideDev) await page.addStyleTag({ content: HIDE_DEV });
    await page.evaluate(() => document.fonts.ready);
    // A page that plays its own story says when every photo it will show has been decoded.
    await page.evaluate(() => window.__showcase?.ready);
    for (const a of setup) await act(page, a);
    await page.evaluate(() => window.__cap.settle({ quietFrames: 4 }));
    // Entrances play out on the real clock first, so the film starts from the same resting page every time.
    await page.evaluate(() => window.__cap.idle());
    // From here, no timer fires and no animation moves unless a frame says so.
    await page.clock.pauseAt(time + 30_000);
    await page.evaluate((d) => { window.__cap.dt = d; }, dt);
    const driven = await page.evaluate(() => typeof window.__showcase?.seek === "function");
    // A film of part of the story: the page is put at `from` first (its own seek), and every frame is asked for from there.
    const from = driven ? (o.from ?? 0) : 0;
    if (from > 0) {
      await page.clock.resume();
      await page.evaluate((ms) => window.__showcase.seek(ms), from);
      await page.evaluate(() => window.__cap.settle({ quietFrames: 4 }));
      await page.clock.pauseAt(time + 60_000);
    }
    const start = await page.evaluate(() => performance.now());
    const cdp = await ctx.newCDPSession(page);
    const queue = [...actions].sort((a, b) => a.at - b.at);
    const hashes = [];
    const writes = [];
    const tLoop = Date.now();
    let live = 0;
    for (let i = 0; i < count; i++) {
      const target = i * dt;
      // Playwright's clock moves in whole ms, so it is stepped to the nearest ms of the exact frame time
      // (16, 17, 17, 16, ...) and never drifts; the animations below are put at the exact time.
      if (i > 0) await page.clock.runFor(Math.round(target) - Math.round(target - dt));
      await page.evaluate((now) => { window.__cap.now = now; }, start + target);
      while (queue.length && queue[0].at <= target + 1e-6) await act(page, queue.shift());
      await page.evaluate((s) => window.__cap.settle(s), o.settle);
      live = await page.evaluate((now) => window.__cap.sync(now), start + target);
      if (driven) {
        // The page's own timers are on the paused clock, so a seek that waits on one would never return.
        const ok = await page.evaluate(async (ms) => {
          const seek = Promise.resolve(window.__showcase.seek(ms)).then(() => true);
          return Promise.race([seek, window.__cap.frames(600).then(() => false)]);
        }, from + target);
        if (!ok) throw new Error(`__showcase.seek(${from + target}) did not settle within 600 real frames. It must not wait on setTimeout or requestAnimationFrame (both are paused); it may await window.__cap.frames(n).`);
        await page.evaluate((s) => window.__cap.settle(s), o.settle);
      }
      // The clip's scale is what makes it device pixels: without it CDP returns CSS pixels at any deviceScaleFactor.
      const clip = { x: 0, y: 0, width: o.width, height: o.height, scale: o.dsf };
      const shot = await cdp.send("Page.captureScreenshot", o.format === "jpeg" ? { format: "jpeg", quality: o.quality, clip } : { format: "png", clip });
      const buf = Buffer.from(shot.data, "base64");
      hashes.push(sha(buf));
      writes.push(fs.promises.writeFile(path.join(framesDir, `f_${String(i).padStart(5, "0")}.${ext}`), buf));
      if (o.mem && i % 60 === 0) memory.push({ frame: i, chromeMB: chromeMemoryMB(), nodeMB: Math.round(process.memoryUsage().rss / 1048576) });
      if (o.onFrame) await o.onFrame({ i, target, live, page });
    }
    await Promise.all(writes);
    const loopMs = Date.now() - tLoop;
    if (o.mem) memory.push({ frame: count, chromeMB: chromeMemoryMB(), nodeMB: Math.round(process.memoryUsage().rss / 1048576) });
    await browser.close();

    const files = {};
    // The frames and their hashes are kept even if encoding fails.
    fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify({ name: o.name, frames: count, loopMs, hashes }, null, 2));
    const tEnc = Date.now();
    const input = ["-framerate", String(o.fps), "-i", path.join(framesDir, `f_%05d.${ext}`)];
    const colour = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
    if (o.mp4) {
      files.mp4 = path.join(dir, `${o.name}.mp4`);
      ffmpeg([...input, "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-threads", "4", "-x264-params", "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv", "-pix_fmt", "yuv420p", ...colour, "-movflags", "+faststart", files.mp4]);
    }
    if (o.prores) {
      files.prores = path.join(dir, `${o.name}.mov`);
      ffmpeg([...input, "-vf", "scale=out_color_matrix=bt709,format=yuv422p10le", "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", ...colour, files.prores]);
    }
    const encodeMs = Date.now() - tEnc;
    if (o.sheet) files.sheet = contactSheet({ framesDir, ext, out: path.join(dir, `${o.name}-sheet.png`), fps: o.fps, every: o.sheetEvery ?? 6, cols: o.sheetCols ?? 6, width: o.sheetWidth ?? 360, crop: o.sheetCrop, count });
    const report = { name: o.name, url: o.url, viewport: `${o.width}x${o.height}@${o.dsf}`, fps: o.fps, frames: count, driven: driven ? "__showcase.seek" : "clock+animations", totalMs: Date.now() - t0, loopMs, msPerFrame: Math.round(loopMs / count), encodeMs, memory, errors, files, hashes };
    fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify(report, null, 2));
    if (!o.keepFrames) fs.rmSync(framesDir, { recursive: true, force: true });
    return report;
  } finally {
    await browser.close().catch(() => {});
  }
}

function ffmpeg(args) {
  // Once more on failure: on a 16 GB machine a busy moment can leave x264 short of memory.
  for (let attempt = 1; ; attempt++) {
    const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8" });
    if (r.status === 0) return;
    if (attempt >= 2) throw new Error(`ffmpeg failed: ${r.stderr}`);
  }
}

/** Every `every`th frame, tiled, each labelled with its frame number. */
export function contactSheet({ framesDir, ext = "png", out, fps = 60, every = 6, cols = 6, width = 360, crop, count }) {
  const n = count ?? fs.readdirSync(framesDir).filter((f) => f.endsWith(ext)).length;
  const rows = Math.ceil(Math.ceil(n / every) / cols);
  const font = "C\\:/Windows/Fonts/arial.ttf";
  const filters = [`select='not(mod(n\\,${every}))'`];
  if (crop) { const [x, y, w, h] = String(crop).split(","); filters.push(`crop=${w}:${h}:${x}:${y}`); }
  filters.push(`scale=${width}:-2`, `drawtext=fontfile='${font}':text='%{eif\\:n*${every}\\:d}  %{eif\\:n*${every}*1000/${fps}\\:d}ms':x=6:y=6:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=3`, `tile=${cols}x${rows}:padding=4:margin=4:color=gray`);
  ffmpeg(["-framerate", String(fps), "-i", path.join(framesDir, `f_%05d.${ext}`), "-vf", filters.join(","), "-frames:v", "1", "-update", "1", out]);
  return out;
}

/** Frame-by-frame hash comparison of two capture folders (their report.json). */
export function compareRuns(a, b) {
  const ra = JSON.parse(fs.readFileSync(path.join(a, "report.json"), "utf8"));
  const rb = JSON.parse(fs.readFileSync(path.join(b, "report.json"), "utf8"));
  const n = Math.max(ra.hashes.length, rb.hashes.length);
  const differ = [];
  for (let i = 0; i < n; i++) if (ra.hashes[i] !== rb.hashes[i]) differ.push(i);
  // Consecutive identical frames inside one run: where nothing moved (or something stalled).
  const repeats = (h) => h.reduce((acc, x, i) => (i && x === h[i - 1] ? acc + 1 : acc), 0);
  return { frames: n, differ: differ.length, differFrames: differ, repeatsA: repeats(ra.hashes), repeatsB: repeats(rb.hashes) };
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === "compare") { console.log(JSON.stringify(compareRuns(argv[1], argv[2]), null, 2)); return; }
  const num = (k, d) => Number(arg(argv, k, d));
  const report = await capture({
    url: arg(argv, "url"),
    name: arg(argv, "name", "clip"),
    out: arg(argv, "out", path.join(ROOT, "scripts/showcase/out")),
    width: num("width", 1440), height: num("height", 900), dsf: num("dsf", 1), fps: num("fps", 60), duration: num("duration", 3000),
    scriptFile: arg(argv, "script"),
    format: arg(argv, "format", "png"), quality: num("quality", 95),
    prores: !!arg(argv, "prores", false), mp4: !arg(argv, "no-mp4", false), keepFrames: true,
    time: arg(argv, "time") ? Number(arg(argv, "time")) : undefined,
    mem: !!arg(argv, "mem", false),
    gpu: !!arg(argv, "gpu", false),
    chromeArgs: arg(argv, "chrome-args") ? String(arg(argv, "chrome-args")).split(",") : undefined,
    sheet: !!arg(argv, "sheet", false), sheetEvery: num("sheet-every", 6), sheetCols: num("sheet-cols", 6), sheetWidth: num("sheet-width", 360), sheetCrop: arg(argv, "sheet-crop"),
  });
  const { hashes, ...rest } = report;
  console.log(JSON.stringify({ ...rest, uniqueFrames: new Set(hashes).size }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
