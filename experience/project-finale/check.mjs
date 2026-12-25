// Project Finale: behaviour gate and evidence capture, in demo mode.
// node experience/project-finale/check.mjs http://localhost:<port> [--capture]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] ?? "http://localhost:3000";
const capture = process.argv.includes("--capture");
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "..", "docs", "guides", "evidence", "project-finale");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let fails = 0;
const errs = [];
const report = [];
const ok = (name, cond, extra = "") => {
  if (!cond) fails++;
  report.push({ name, ok: Boolean(cond), extra });
  console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : ""));
};
const shot = async (p, name) => { if (capture) await p.screenshot({ path: path.join(out, name) }); };

async function open(route, { w = 1920, h = 1080, rm = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: rm ? "reduce" : "no-preference" });
  await ctx.addInitScript(() => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); } catch {} });
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") errs.push(`${route} ${w}: ${m.text().slice(0, 200)}`); });
  p.on("pageerror", (e) => errs.push(`${route} ${w}: ${String(e).slice(0, 200)}`));
  await p.goto(base + route, { waitUntil: "networkidle", timeout: 120000 });
  await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 60000 }); // a completed board is read-only, with no ticks
  await p.waitForTimeout(600);
  return p;
}
const openTicks = (p) => p.locator("[data-act='tick'][aria-pressed='false']");
async function tickDownTo(p, left) {
  for (let g = 0; g < 80; g++) {
    const n = await openTicks(p).count();
    if (n <= left) return n;
    await openTicks(p).first().click();
    await p.waitForTimeout(140);
  }
  return openTicks(p).count();
}
/** Frames at set times after an action, one file each. */
async function strip(p, prefix, times, act) {
  const t0 = Date.now();
  await act();
  for (const t of times) {
    const wait = t - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await shot(p, `${prefix}-${String(t).padStart(4, "0")}ms.png`);
  }
}
async function reopenIfCompleted(p) {
  const btn = p.getByRole("button", { name: "Reopen project" });
  if (await btn.count()) {
    await btn.click();
    await p.waitForSelector("[data-act='tick']", { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(600);
  }
}

for (const [w, h, tag] of [[1920, 1080, "desktop"], [390, 844, "phone"]]) {
  const p = await open("/the-orchard-events-demows/tasks", { w, h });
  await reopenIfCompleted(p);
  const before = await tickDownTo(p, 2);
  ok(`${tag}: board has two tasks left`, before === 2, `${before} open`);
  await shot(p, `board-${tag}.png`);
  if (tag === "desktop") await strip(p, "drop", [0, 120, 240, 360], () => openTicks(p).first().click());
  else await openTicks(p).first().click();
  await p.waitForTimeout(900);
  ok(`${tag}: no bar while a task is open`, (await p.locator("[data-finished-bar]").count()) === 0);
  await openTicks(p).first().click();
  await p.waitForSelector("[data-finished-bar]", { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(1200);
  ok(`${tag}: the bar appears when the last task is done`, (await p.locator("[data-finished-bar]").count()) === 1);
  const barText = await p.locator("[data-finished-bar]").innerText().catch(() => "");
  ok(`${tag}: bar copy`, barText.includes("You’ve done it.") && barText.includes("Every task in this project is complete."), barText.replace(/\s+/g, " "));
  await shot(p, `bar-${tag}.png`);
  // Untick takes it away; tick brings it back.
  await p.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await p.keyboard.press("Control+z");
  await p.waitForTimeout(500);
  ok(`${tag}: unticking takes the bar away`, (await p.locator("[data-finished-bar]").count()) === 0);
  await openTicks(p).first().click();
  await p.waitForSelector("[data-finished-bar]", { timeout: 5000 });
  await p.waitForTimeout(1000);

  const times = tag === "desktop" ? [0, 300, 700, 1100, 1400, 1800, 2400, 3000] : [3200];
  await strip(p, `finale-${tag}`, times, () => p.locator("[data-act='complete-project']").click());
  await p.waitForSelector("[data-finale][data-act='2']", { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(1600);
  ok(`${tag}: the finale reaches act two`, (await p.locator("[data-finale][data-act='2']").count()) === 1);
  const name = await p.getByRole("dialog").getAttribute("aria-labelledby").then((id) => p.locator(`#${id}`).innerText()).catch(() => "");
  ok(`${tag}: the dialog is named by its headline`, name.length > 0, name);
  ok(`${tag}: focus is on the headline`, await p.evaluate(() => document.activeElement?.id === "finale-headline"));
  const metrics = await p.locator("[data-finale] li").allInnerTexts();
  ok(`${tag}: metrics come from the record, none zero`, metrics.length >= 2 && metrics.every((m) => !/^0\b/.test(m.trim())), metrics.map((m) => m.replace(/\s+/g, " ")).join(" | "));
  await shot(p, `finale-act-two-${tag}.png`);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(800);
  ok(`${tag}: Escape exits`, (await p.locator("[data-finale]").count()) === 0);
  ok(`${tag}: completed line with reopen`, (await p.locator("[data-completed-bar]").count()) === 1);
  await shot(p, `completed-${tag}.png`);
  await reopenIfCompleted(p);
  ok(`${tag}: reopen returns to the open project`, (await p.locator("[data-completed-bar]").count()) === 0);
  await p.context().close();
}

// Reduced motion: the end state, straight away.
{
  const p = await open("/the-orchard-events-demows/tasks", { rm: true });
  await reopenIfCompleted(p);
  await tickDownTo(p, 0);
  await p.waitForSelector("[data-finished-bar]", { timeout: 5000 });
  await p.waitForTimeout(1000); // a press as soon as the bar is there counts for nothing
  await p.locator("[data-act='complete-project']").click();
  await p.waitForSelector("[data-finale][data-act='2']", { timeout: 4000 }).catch(() => {});
  await p.waitForTimeout(300);
  ok("reduced: act two shows at once", (await p.locator("[data-finale][data-act='2']").count()) === 1);
  await shot(p, "reduced-finale-desktop.png");
  await p.keyboard.press("Escape");
  await reopenIfCompleted(p);
  await p.context().close();
}

ok("console is clean", errs.length === 0, errs.slice(0, 5).join(" || "));
writeFileSync(path.join(out, "report.json"), JSON.stringify({ base, at: new Date().toISOString(), fails, report, errors: errs }, null, 2));
await browser.close();
console.log(fails ? `${fails} failing` : "all green");
process.exit(fails ? 1 : 0);
