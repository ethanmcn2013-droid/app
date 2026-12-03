// Check the founder's comparison page as a person would meet it.
//
//   node gift/check-review.mjs [--shots=<dir>]
//
// At 1440 x 900 and 390 x 844: no console error, no page error, no failed
// request, no request to anywhere but the file itself, no sideways scroll,
// every frame decoded, the flipbooks play and pause, the full-size view opens
// and closes, and under reduced motion each flipbook shows its stills.
import { chromium } from "@playwright/test";
import { rm, stat, mkdir } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PAGE = pathToFileURL(path.join(HERE, "review.html")).href;
const args = new Map(process.argv.slice(2).map((raw) => { const [k, ...r] = raw.replace(/^--/, "").split("="); return [k, r.join("=") || "true"]; }));
const SHOTS = args.get("shots");
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LOCK = path.join(HERE, ".shoot.lock");
for (const began = Date.now(); ;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - (await stat(LOCK)).mtimeMs > 360000) { await rm(LOCK, { recursive: true, force: true }); continue; } } catch { continue; }
    if (Date.now() - began > 600000) { console.error("gave up waiting for the lock"); process.exit(3); }
    await sleep(1500);
  }
}

const results = [];
let failed = false;
const note = (size, name, ok, detail = "") => { results.push(`${ok ? "pass" : "FAIL"}  ${size}  ${name}${detail ? `  (${detail})` : ""}`); if (!ok) failed = true; };

try {
  const browser = await chromium.launch();
  for (const size of [{ w: 1440, h: 900 }, { w: 390, h: 844, mobile: true }]) {
    const tag = `${size.w}x${size.h}`;
    for (const motion of ["no-preference", "reduce"]) {
      const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, isMobile: !!size.mobile, hasTouch: !!size.mobile, deviceScaleFactor: 1, reducedMotion: motion });
      const page = await context.newPage();
      const errors = [], failedReq = [], remote = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("requestfailed", (r) => failedReq.push(r.url().slice(0, 80)));
      page.on("request", (r) => { const u = r.url(); if (!u.startsWith("data:") && !u.startsWith("file:")) remote.push(u); });
      await page.goto(PAGE, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await sleep(400);
      const label = `${tag} ${motion === "reduce" ? "reduced" : "motion"}`;

      if (motion === "no-preference") {
        const imgs = await page.evaluate(() => { const all = [...document.images].filter((i) => i.getAttribute("src")); return { total: all.length, broken: all.filter((i) => i.complete && i.naturalWidth === 0).length }; });
        note(label, "every frame has a source and none is broken", imgs.total > 300 && imgs.broken === 0, `${imgs.total} images, ${imgs.broken} broken`);
        const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
        note(label, "Geist and Geist Mono load from the file", fonts.some((f) => /Geist$/.test(f.replace(/"/g, ""))) && fonts.some((f) => /Geist Mono/.test(f)), fonts.join(", "));
      }

      /* Scroll through the whole page so every flipbook is seen once. */
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += size.h) { await page.evaluate((v) => window.scrollTo(0, v), y); await sleep(60); }
      const sideways = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      note(label, "no sideways scroll", sideways.sw <= sideways.cw, `${sideways.sw} vs ${sideways.cw}`);

      /* The flipbooks. */
      const target = "#dir-d [data-flip]";
      await page.locator(target).first().scrollIntoViewIfNeeded();
      await sleep(300);
      if (motion === "no-preference") {
        const states = await page.$$eval("[data-flip]", (els) => els.map((e) => e.dataset.state));
        note(label, "all twelve flipbooks start playing", states.length === 12 && states.every((s) => s === "playing"), states.join(","));
        const t0 = await page.evaluate(() => window.__review.books.find((b) => b.fig.closest("#dir-d")).anim.currentTime);
        await sleep(500);
        const t1 = await page.evaluate(() => window.__review.books.find((b) => b.fig.closest("#dir-d")).anim.currentTime);
        note(label, "a visible flipbook advances", t1 !== t0, `${Math.round(t0)} to ${Math.round(t1)} ms`);
        const before = await page.evaluate(() => document.querySelector("#dir-d [data-flip] [data-count]").textContent);
        await page.locator(`${target} [data-toggle]`).first().click();
        await sleep(150);
        const paused = await page.evaluate(() => { const b = window.__review.books.find((x) => x.fig.closest("#dir-d")); return { state: b.fig.dataset.state, t: b.anim.currentTime, word: b.fig.querySelector("[data-word]").textContent }; });
        await sleep(600);
        const still = await page.evaluate(() => window.__review.books.find((x) => x.fig.closest("#dir-d")).anim.currentTime);
        note(label, "Pause holds the frame", paused.state === "paused" && paused.word === "Play" && still === paused.t, `held at ${Math.round(still)} ms, counter was ${before}`);
        await page.locator(`${target} [data-toggle]`).first().click();
        await sleep(400);
        const resumed = await page.evaluate(() => { const b = window.__review.books.find((x) => x.fig.closest("#dir-d")); return { state: b.fig.dataset.state, ps: b.anim.playState }; });
        note(label, "Play resumes it", resumed.state === "playing" && (resumed.ps === "running" || resumed.ps === "finished"), `${resumed.state}, ${resumed.ps}`);
        /* A full loop: the last still holds, then it plays again. */
        const get = () => page.evaluate(() => { const b = window.__review.books.find((x) => x.fig.closest("#dir-d")); return { ps: b.anim.playState, t: b.anim.currentTime }; });
        let seen = await get();
        for (let i = 0; i < 40 && seen.ps !== "finished"; i++) { await sleep(50); seen = await get(); }
        const held = seen.ps === "finished";
        await sleep(1400);
        const again = await get();
        note(label, "it holds the last still, then loops", held && again.ps === "running" && again.t < 1400, `held ${held}, then ${again.ps} at ${Math.round(again.t)} ms`);
      } else {
        const states = await page.$$eval("[data-flip]", (els) => els.map((e) => e.dataset.state));
        const sheets = await page.$$eval("[data-flip] .flip__sheet", (els) => els.filter((e) => getComputedStyle(e).display === "grid").length);
        note(label, "every flipbook shows its twelve stills, not playing", states.every((s) => s === "still") && sheets === 12, `${states.filter((s) => s === "still").length} still, ${sheets} sheets shown`);
        await page.locator(`${target} [data-toggle]`).first().click();
        await sleep(500);
        const played = await page.evaluate(() => { const b = window.__review.books.find((x) => x.fig.closest("#dir-d")); return { state: b.fig.dataset.state, t: b.anim.currentTime }; });
        note(label, "Play still plays it on request", played.state === "playing" && played.t > 0, `${played.state} at ${Math.round(played.t)} ms`);
        await page.locator(`${target} [data-toggle]`).first().click();
        const p2 = await page.evaluate(() => window.__review.books.find((x) => x.fig.closest("#dir-d")).fig.dataset.state);
        note(label, "and Pause stops it", p2 === "paused", p2);
      }

      /* The full-size view, by keyboard. */
      if (motion === "no-preference") {
        await page.locator("#dir-b [data-zoom]").first().focus();
        await page.keyboard.press("Enter");
        await sleep(300);
        const open = await page.evaluate(() => document.querySelector(".zoom").open && document.activeElement.matches("[data-close]"));
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `review-zoom--${tag}.png`) });
        await page.keyboard.press("Escape");
        await sleep(200);
        const closed = await page.evaluate(() => !document.querySelector(".zoom").open && document.activeElement.matches("#dir-b [data-zoom]"));
        note(label, "the full-size view opens, closes on Escape and returns focus", open && closed);
      }

      if (SHOTS) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(200);
        const sfx = motion === "reduce" ? "-reduced" : "";
        await page.screenshot({ path: path.join(SHOTS, `review-top${sfx}--${tag}.png`) });
        for (const id of ["dir-d", "recommendation", "questions", "console"]) {
          await page.evaluate((i) => document.getElementById(i).scrollIntoView(), id);
          await sleep(300);
          await page.screenshot({ path: path.join(SHOTS, `review-${id}${sfx}--${tag}.png`) });
        }
        if (motion === "no-preference") {
          await page.evaluate(() => { const f = document.querySelector("#dir-d .frames"); f.scrollIntoView(); });
          await sleep(300);
          await page.screenshot({ path: path.join(SHOTS, `review-frames--${tag}.png`) });
          await page.evaluate(() => { const f = document.querySelector("#dir-d .flips"); f.scrollIntoView(); });
          await sleep(300);
          await page.screenshot({ path: path.join(SHOTS, `review-flips--${tag}.png`) });
        } else {
          await page.evaluate(() => { const f = document.querySelector("#dir-a .flips"); f.scrollIntoView(); });
          await sleep(300);
          await page.screenshot({ path: path.join(SHOTS, `review-flips-reduced--${tag}.png`) });
        }
      }

      note(label, "no console or page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
      note(label, "no failed requests", failedReq.length === 0, failedReq.slice(0, 3).join(" | "));
      note(label, "no requests beyond the file", remote.length === 0, remote.slice(0, 3).join(" | "));
      await context.close();
    }
  }
  await browser.close();
} finally { await rm(LOCK, { recursive: true, force: true }); }

console.log(results.join("\n"));
console.log(failed ? "\nSome checks failed." : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
