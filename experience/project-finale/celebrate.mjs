// The looks under review for the finale's confetti (?celebrate=foil|paper|garden,
// indigo is the first cut). Films each from the Complete project click at
// ?slow=6: six moments in light at 1920 by 1080, then dark, a phone and
// reduced motion. Writes a board per look and one comparison sheet.
//
// node experience/project-finale/celebrate.mjs http://localhost:<port> <out-dir> [look ...]
import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const base = process.argv[2] ?? "http://localhost:3000";
const out = path.resolve(process.argv[3] ?? "frames");
const LOOKS = process.argv.slice(4).length ? process.argv.slice(4) : ["indigo", "foil", "paper", "garden"];
const NAMES = { indigo: "Now: indigo only", foil: "A. Foil and ink", paper: "B. Two-sided paper", garden: "C. Garden" };
const SLOW = 6;
const MOMENTS = [1400, 1560, 1800, 2200, 2800, 3600];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const errs = [];
const report = {};

async function toFinale({ look, width = 1920, height = 1080, theme = "light", reduced = false }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript((t) => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); localStorage.setItem("signal:theme-mode", t); } catch {} }, theme);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(`${base}/app/tasks?slow=${SLOW}&burst=off&celebrate=${look}`, { waitUntil: "networkidle", timeout: 180000 });
  await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 90000 });
  await p.waitForTimeout(800);
  const reopen = p.getByRole("button", { name: "Reopen project" });
  if (await reopen.count()) { await reopen.click(); await p.waitForSelector("[data-act='tick']", { timeout: 20000 }); await p.waitForTimeout(800); }
  const open = p.locator("[data-act='tick'][aria-pressed='false']");
  for (let g = 0; g < 80 && (await open.count()) > 0; g++) { await open.first().click(); await p.waitForTimeout(150); }
  await p.waitForSelector("[data-finished-bar]", { timeout: 60000 });
  await p.waitForTimeout(500 * SLOW);
  await p.mouse.move(width - 4, height - 4);
  await p.locator("[data-act='complete-project']").click();
  await p.waitForSelector("[data-finale]", { timeout: 10000 });
  return { ctx, p, t0: Date.now() };
}
const at = async (p, t0, ms) => { const wait = ms * SLOW - (Date.now() - t0); if (wait > 0) await p.waitForTimeout(wait); };

const BOARDS_ONLY = process.env.BOARDS_ONLY === "1";
for (const look of LOOKS) {
  const r = (report[look] = { frames: MOMENTS.map((ms) => ({ file: `${look}-${ms}.png`, ms })) });
  if (BOARDS_ONLY) continue;
  r.frames = [];
  {
    const { ctx, p, t0 } = await toFinale({ look });
    for (const ms of MOMENTS) {
      await at(p, t0, ms);
      const file = `${look}-${ms}.png`;
      await p.screenshot({ path: path.join(out, file) });
      r.frames.push({ file, ms });
    }
    const info = await p.evaluate(() => { const c = document.querySelector("[data-confetti]"); return { style: c?.dataset.confettiStyle, pieces: Number(c?.dataset.confettiPieces ?? 0), ms: Number(c?.dataset.confettiMs ?? 0) }; });
    Object.assign(r, info);
    await ctx.close();
  }
  for (const [name, opts, ms] of [["dark", { theme: "dark" }, 1900], ["phone", { width: 390, height: 844 }, 1900], ["reduced", { reduced: true }, 700]]) {
    const { ctx, p, t0 } = await toFinale({ look, ...opts });
    await at(p, t0, ms);
    await p.screenshot({ path: path.join(out, `${look}-${name}.png`) });
    if (name === "phone") r.phoneMs = await p.evaluate(() => Number(document.querySelector("[data-confetti]")?.dataset.confettiMs ?? 0));
    await ctx.close();
  }
  console.log(look, JSON.stringify({ style: r.style, pieces: r.pieces, ms: r.ms, phoneMs: r.phoneMs }));
}

// Boards: whole frames only, labelled, on a neutral ground.
const src = (f) => pathToFileURL(path.join(out, f)).href;
const CSS = `body{margin:0;padding:36px;background:#f4f4f2;font:500 22px/1.3 Inter,system-ui,sans-serif;color:#141414}h1{font-size:34px;margin:0 0 6px}p{margin:0 0 26px;color:#555}
.g{display:grid;gap:22px}figure{margin:0}img{display:block;width:100%;border-radius:6px;box-shadow:0 0 0 1px #0001}figcaption{margin-top:8px;font-size:18px;color:#444}`;
const sheet = await browser.newContext({ deviceScaleFactor: 1 });
async function board(file, width, html) {
  const p = await sheet.newPage();
  await p.setViewportSize({ width, height: 800 });
  // A page on disk, so the frames load from disk too.
  const page = path.join(out, file.replace(/\.png$/, ".html"));
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${CSS}</style>${html}`);
  await p.goto(pathToFileURL(page).href, { waitUntil: "load" });
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(out, file), fullPage: true });
  await p.close();
}
for (const look of LOOKS) {
  const r = report[look];
  await board(`board-${look}.png`, 3000, `<h1>${NAMES[look]}</h1><p>From the Complete project click. 1920 by 1080, scale 1, filmed at slow 6; times are nominal.</p>
    <div class="g" style="grid-template-columns:repeat(3,1fr)">${r.frames.map((f) => `<figure><img src="${src(f.file)}"><figcaption>${f.ms} ms</figcaption></figure>`).join("")}</div>
    <div class="g" style="grid-template-columns:1920fr 1920fr 390fr;margin-top:22px;align-items:start"><figure><img src="${src(`${look}-dark.png`)}"><figcaption>Dark, 1900 ms</figcaption></figure><figure><img src="${src(`${look}-reduced.png`)}"><figcaption>Reduced motion, still</figcaption></figure><figure><img src="${src(`${look}-phone.png`)}"><figcaption>Phone, 1900 ms</figcaption></figure></div>`);
}
for (const [file, pick, title] of [["compare-light.png", (l) => `${l}-1800.png`, "The release at its widest, 1800 ms, light"], ["compare-dark.png", (l) => `${l}-dark.png`, "Dark, 1900 ms"]]) {
  await board(file, 3000, `<h1>${title}</h1><p>The same moment in each look. Whole frames, 1920 by 1080.</p><div class="g" style="grid-template-columns:repeat(2,1fr)">${Object.keys(NAMES).filter((l) => existsSync(path.join(out, pick(l)))).map((l) => `<figure><img src="${src(pick(l))}"><figcaption>${NAMES[l]}</figcaption></figure>`).join("")}</div>`);
}
writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 1));
console.log("page errors:", errs.length ? errs.slice(0, 4).join(" || ") : "none");
await browser.close();
