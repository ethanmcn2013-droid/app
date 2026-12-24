// Project Finale, end to end in demo mode: tick the last task, see the bar,
// complete as the owner, see the finale, see the summary, reopen from the
// Completed group, complete again from the board, and find two more records
// on the summary than before (two on a fresh server).
//
// The member-refused case cannot run here: demo mode has one person, the
// owner. It runs against a real database in
// src/server/projects/completion.persistence.test.ts ("the whole path").
//
// node experience/project-finale/journey.mjs http://localhost:<port> [--capture]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] ?? "http://localhost:3000";
const capture = process.argv.includes("--capture");
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "..", "docs", "guides", "evidence", "project-finale");
mkdirSync(out, { recursive: true });
let fails = 0;
const errs = [];
const ok = (name, cond, extra = "") => { if (!cond) fails++; console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await ctx.addInitScript(() => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); } catch {} });
const p = await ctx.newPage();
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
const shot = (name) => (capture ? p.screenshot({ path: path.join(out, name) }) : null);

async function board() {
  await p.goto(base + "/the-orchard-events-demows/tasks", { waitUntil: "networkidle", timeout: 120000 });
  await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 60000 });
  await p.waitForTimeout(500);
}
async function historyCount() {
  return p.locator("[data-summary-history] > li").count();
}
async function finishAndComplete(label) {
  const open = p.locator("[data-act='tick'][aria-pressed='false']");
  for (let g = 0; g < 80 && (await open.count()) > 1; g++) { await open.first().click(); await p.waitForTimeout(120); }
  ok(`${label}: one task left, no bar yet`, (await open.count()) === 1 && (await p.locator("[data-finished-bar]").count()) === 0);
  await open.first().click();
  await p.waitForSelector("[data-finished-bar]", { timeout: 8000 }).catch(() => {});
  ok(`${label}: the last tick brings the bar`, (await p.locator("[data-finished-bar]").count()) === 1);
  await p.waitForTimeout(1000);
  await p.locator("[data-act='complete-project']").click();
  await p.waitForSelector("[data-finale][data-act='2']", { timeout: 10000 }).catch(() => {});
  ok(`${label}: the finale plays to act two`, (await p.locator("[data-finale][data-act='2']").count()) === 1);
}

// Start from an open project, and read how many records exist already.
await board();
if (await p.locator("[data-completed-bar]").count()) {
  await p.getByRole("button", { name: "Reopen project" }).click();
  await p.waitForSelector("[data-act='tick']", { timeout: 20000 });
}
await p.goto(base + "/the-orchard-events-demows/summary", { waitUntil: "networkidle" });
const before = (await p.locator("[data-summary-history]").count()) ? await historyCount() : 0;
await board();

// One: tick the last task, complete, and follow the finale to the summary.
await finishAndComplete("first");
await p.locator("[data-act='finale-summary']").click();
await p.waitForSelector("[data-project-summary]", { timeout: 60000 });
ok("the finale's link opens the summary", /\/app\/projects\/[^/]+\/summary$/.test(new URL(p.url()).pathname), new URL(p.url()).pathname);
ok("summary: one more record", (await historyCount()) === before + 1, `${before} then ${await historyCount()}`);
const standing = await p.locator("[data-summary-standing]").innerText();
ok("summary: says it is completed", /^Completed /.test(standing), standing);
const figures = await p.locator("[data-summary-metrics] li").allInnerTexts();
ok("summary: figures come from the record", figures.length >= 2 && figures.every((t) => !/^0\b/.test(t.trim())), figures.map((t) => t.replace(/\s+/g, " ")).join(" | "));
ok("summary: milestones with dates", /\d{4}/.test(await p.locator("[data-summary-milestones]").innerText().catch(() => "")));
ok("summary: people involved", (await p.locator("[data-summary-people] li").count()) >= 1);
const pdf = await p.locator("[data-act='summary-pdf']").getAttribute("href");
ok("summary: Download PDF goes through the print route", Boolean(pdf && pdf.startsWith("/print/summary")), pdf ?? "");

// Two: reopen from the Completed group in Projects.
await p.goto(base + "/the-orchard-events-demows/projects", { waitUntil: "networkidle" });
await p.waitForSelector("[data-completed-group] [data-completed-project]", { timeout: 20000 }).catch(() => {});
ok("projects: a Completed group holds the project", (await p.locator("[data-completed-group] [data-completed-project]").count()) === 1);
await shot("projects-completed-desktop.png");
await p.locator("[data-act='reopen-from-group']").click();
await p.waitForSelector("[data-completed-group][data-completed-empty]", { timeout: 20000 }).catch(() => {});
ok("projects: reopen takes it out of Completed", (await p.locator("[data-completed-project]").count()) === 0);
ok("projects: the empty Completed group says how a project gets there", /Complete\sproject/.test(await p.locator("[data-completed-empty]").innerText().catch(() => "")));

// Three: complete again from the board.
await board();
ok("board: reopened, the project is open again", (await p.locator("[data-completed-bar]").count()) === 0);
await finishAndComplete("second");
await p.keyboard.press("Escape");
await p.waitForTimeout(600);
await p.goto(base + "/the-orchard-events-demows/summary", { waitUntil: "networkidle" });
await p.waitForSelector("[data-summary-history]");
const after = await historyCount();
ok("summary: two more records than before", after === before + 2, `${before} then ${after}`);
const rows = await p.locator("[data-summary-history] > li").allInnerTexts();
ok("summary: the newest stands, the one before was reopened", /Standing/.test(rows[0] ?? "") && /Reopened on/.test(rows[1] ?? ""), rows.slice(0, 2).map((r) => r.replace(/\s+/g, " ")).join(" | "));
await shot("summary-desktop.png");

// Keyboard: the summary's actions are reachable and named.
await p.keyboard.press("Tab");
let reached = false;
for (let i = 0; i < 40 && !reached; i++) {
  reached = await p.evaluate(() => document.activeElement?.getAttribute("data-act") === "summary-pdf");
  if (!reached) await p.keyboard.press("Tab");
}
ok("keyboard: Tab reaches Download PDF", reached);

ok("console is clean", errs.length === 0, errs.slice(0, 4).join(" || "));
await browser.close();
console.log(fails ? `${fails} failing` : "all green");
process.exit(fails ? 1 : 0);
