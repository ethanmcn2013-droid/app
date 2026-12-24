// Finale confetti in demo mode: the last-task burst and the finale release,
// filmed as a timed frame stream at ?slow=N, plus stills of the phone,
// reduced motion, dark, and the two variants. Checks the canvas comes and
// goes, the pieces count, and the frame cost.
//
// node experience/project-finale/confetti.mjs http://localhost:<port> <frames-dir> [--with-mark]
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const out = process.argv[3] ?? "frames";
const SLOW = 6;
mkdirSync(out, { recursive: true });
let fails = 0;
const ok = (name, cond, extra = "") => { if (!cond) fails++; console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); };
// PW_CHROMIUM points at an installed browser when the pinned build is not downloaded.
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const errs = [];

const NO_MARK = `
  [data-flyer] { display: none !important; }
  [data-floor-head][data-has-mark] { grid-template-columns: minmax(0, 1fr) auto !important; }
  [data-floor-head][data-has-mark] > span:first-child { display: none !important; }
  [data-floor-head][data-has-mark] > [class*="titleRow"] { grid-column: 1 !important; }
  [data-floor-head][data-has-mark] > [class*="headerActions"] { grid-column: 2 !important; }
  [data-floor-head][data-has-mark] > [class*="summarySlot"], [data-floor-head][data-has-mark] > [class*="health"] { grid-column: 1 / -1 !important; }
`;

async function prep({ width = 1920, height = 1080, query = "", theme = "light", reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript((t) => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); localStorage.setItem("signal:theme-mode", t); } catch {} }, theme);
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(`${base}/the-orchard-events-demows/tasks?slow=${SLOW}${query}`, { waitUntil: "networkidle", timeout: 180000 });
  await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 90000 });
  // The header's circular mark is being removed in favour of the progress
  // bar (a separate change). Preview that board: hide the mark and its flying dot.
  if (!process.argv.includes("--with-mark")) await p.addStyleTag({ content: NO_MARK });
  await p.waitForTimeout(800);
  const reopen = p.getByRole("button", { name: "Reopen project" });
  if (await reopen.count()) { await reopen.click(); await p.waitForSelector("[data-act='tick']", { timeout: 20000 }); await p.waitForTimeout(800); }
  const open = p.locator("[data-act='tick'][aria-pressed='false']");
  for (let g = 0; g < 80 && (await open.count()) > 1; g++) { await open.first().click(); await p.waitForTimeout(150); }
  // Let every small moment settle before the last tick.
  await p.waitForTimeout(400 * SLOW);
  await p.mouse.move(width - 4, height - 4);
  return { ctx, p, last: open.first() };
}

/** Screenshots as fast as the page allows, each stamped with its nominal time. */
async function stream(p, prefix, untilMs, t0, list) {
  for (let i = 0; ; i++) {
    const t = (Date.now() - t0) / SLOW;
    if (t > untilMs) break;
    const file = `${prefix}-${String(i).padStart(4, "0")}.jpg`;
    await p.screenshot({ path: path.join(out, file), type: "jpeg", quality: 92 });
    const info = await p.evaluate(() => {
      const c = document.querySelector("[data-confetti]");
      return { canvas: Boolean(c), pieces: Number(c?.dataset.confettiPieces ?? 0), live: Number(c?.dataset.confettiLive ?? 0), still: Boolean(c && "confettiStill" in c.dataset), act: document.querySelector("[data-finale]")?.getAttribute("data-act") ?? null };
    });
    list.push({ file, t: Math.round(t), part: prefix, ...info });
  }
}

async function toFinale(p, last) {
  await last.click();
  await p.waitForSelector("[data-finished-bar]", { timeout: 8000 });
  await p.waitForTimeout(1200 * SLOW);
  await p.locator("[data-act='complete-project']").click();
  await p.waitForSelector("[data-finale]", { timeout: 10000 });
  return Date.now();
}

// 1. The film: desktop, light. The last tick's burst, then the finale.
{
  const { ctx, p, last } = await prep();
  const frames = [];
  const tb = Date.now();
  await last.click();
  await stream(p, "burst", 1900, tb, frames);
  const burst = frames.filter((f) => f.part === "burst");
  ok("burst: a canvas plays from the last tick", burst.some((f) => f.canvas && f.pieces === 28), `peak pieces ${Math.max(...burst.map((f) => f.pieces))}`);
  ok("burst: the canvas has gone by 1.9 s", !burst.at(-1).canvas);
  ok("burst: the bar arrived", (await p.locator("[data-finished-bar]").count()) === 1);
  const burstMs = await p.evaluate(() => document.documentElement.dataset.confettiMs);
  await p.locator("[data-act='complete-project']").click();
  await p.waitForSelector("[data-finale]", { timeout: 10000 });
  const tf = Date.now();
  await stream(p, "finale", 9400, tf, frames);
  const fin = frames.filter((f) => f.part === "finale");
  const firstCanvas = fin.find((f) => f.canvas);
  ok("finale: the release starts at the ring's close", firstCanvas && firstCanvas.t >= 1250 && firstCanvas.t <= 1450, `first canvas frame at ${firstCanvas?.t} ms`);
  ok("finale: 120 pieces on a 1920 screen", fin.some((f) => f.pieces === 120));
  ok("finale: act two is on screen while it falls", fin.some((f) => f.canvas && f.act === "2"));
  const gone = fin.find((f, i) => i > 0 && fin[i - 1].canvas && !f.canvas);
  ok("finale: the canvas leaves the page when the last piece has gone", Boolean(gone), `gone at ${gone?.t} ms`);
  const finaleMs = await p.evaluate(() => document.documentElement.dataset.confettiMs);
  ok("budget: step and draw under 2 ms a frame", Number(burstMs) < 2 && Number(finaleMs) < 2, `burst ${burstMs} ms, finale ${finaleMs} ms`);
  // The actions are reachable through the confetti layer.
  const hit = await p.evaluate(() => { const b = document.querySelector("[data-act='finale-summary']").getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest("[data-act]")?.getAttribute("data-act"); });
  ok("the summary link is on top of the confetti", hit === "finale-summary", String(hit));
  writeFileSync(path.join(out, "frames.json"), JSON.stringify(frames, null, 1));
  await ctx.close();
}

// 2. Stills: phone, reduced motion, dark, the variants, and Skip.
async function still(name, opts, atMs) {
  const { ctx, p, last } = await prep(opts);
  const t = await toFinale(p, last);
  const wait = atMs * SLOW - (Date.now() - t);
  if (wait > 0) await p.waitForTimeout(wait);
  await p.screenshot({ path: path.join(out, name) });
  const info = await p.evaluate(() => { const c = document.querySelector("[data-confetti]"); return { canvas: Boolean(c), still: Boolean(c && "confettiStill" in c.dataset), pieces: Number(c?.dataset.confettiPieces ?? 0) }; });
  await ctx.close();
  return info;
}
const phone = await still("still-phone-390.png", { width: 390, height: 844 }, 1900);
ok("phone: fewer pieces", phone.canvas && phone.pieces > 0 && phone.pieces < 120, `${phone.pieces} pieces`);
const reduced = await still("still-reduced-motion.png", { reduced: true }, 600);
ok("reduced motion: a still scatter, no animation", reduced.canvas && reduced.still);
await still("still-dark.png", { theme: "dark" }, 1900);
await still("variant-drift.png", { query: "&confetti=drift" }, 2600);
await still("variant-corners.png", { query: "&confetti=corners" }, 1900);
const off = await still("variant-off.png", { query: "&confetti=off" }, 1900);
ok("?confetti=off plays the finale with no confetti", !off.canvas);

console.log("console errors:", errs.length ? errs.slice(0, 4).join(" || ") : "none");
await browser.close();
console.log(fails ? `${fails} failing` : "all green");
process.exit(fails ? 1 : 0);
