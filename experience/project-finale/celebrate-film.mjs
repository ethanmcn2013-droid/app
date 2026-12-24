// A real-speed film of each confetti look, from the Complete project click.
// The page runs at ?slow=N and every frame is stamped with its nominal time,
// so the film plays at true speed with clean frames.
//
// node experience/project-finale/celebrate-film.mjs http://localhost:<port> <out-dir> [look ...]
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const out = path.resolve(process.argv[3] ?? "film");
const THEME = process.env.THEME === "dark" ? "dark" : "light";
const LOOKS = process.argv.slice(4).length ? process.argv.slice(4) : ["indigo", "paper"];
const SLOW = 10;
const UNTIL = 8200;
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

for (const look of LOOKS) {
  const dir = path.join(out, look);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: THEME });
  await ctx.addInitScript((t) => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); localStorage.setItem("signal:theme-mode", t); } catch {} const hide = () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.documentElement.appendChild(s); }; if (document.documentElement) hide(); else addEventListener("DOMContentLoaded", hide); }, THEME);
  const p = await ctx.newPage();
  await p.goto(`${base}/the-orchard-events-demows/tasks?slow=${SLOW}&burst=off&celebrate=${look}`, { waitUntil: "networkidle", timeout: 180000 });
  await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 90000 });
  await p.waitForTimeout(800);
  const reopen = p.getByRole("button", { name: "Reopen project" });
  if (await reopen.count()) { await reopen.click(); await p.waitForSelector("[data-act='tick']", { timeout: 20000 }); await p.waitForTimeout(800); }
  const open = p.locator("[data-act='tick'][aria-pressed='false']");
  for (let g = 0; g < 80 && (await open.count()) > 0; g++) { await open.first().click(); await p.waitForTimeout(150); }
  await p.waitForSelector("[data-finished-bar]", { timeout: 60000 });
  await p.waitForTimeout(600 * SLOW);
  const button = p.locator("[data-act='complete-project']");
  await button.hover();
  const frames = [];
  const shot = async (t) => { const file = `f-${String(frames.length).padStart(4, "0")}.jpg`; await p.screenshot({ path: path.join(dir, file), type: "jpeg", quality: 95 }); frames.push({ file, t }); };
  // The board with Complete project under the pointer, held for a beat before the click.
  await shot(-700);
  await button.click();
  const t0 = Date.now();
  for (;;) { const t = (Date.now() - t0) / SLOW; if (t > UNTIL) break; await shot(t); }
  frames.push({ file: frames.at(-1).file, t: UNTIL + 600 });
  let list = "";
  for (let i = 0; i < frames.length - 1; i++) list += `file '${frames[i].file}'\nduration ${Math.max(0.001, (frames[i + 1].t - frames[i].t) / 1000).toFixed(4)}\n`;
  list += `file '${frames.at(-1).file}'\n`;
  writeFileSync(path.join(dir, "list.txt"), list);
  console.log(look, frames.length, "frames,", Math.round((frames.length - 2) / (UNTIL / 1000)), "a second");
  await ctx.close();
}
await browser.close();
