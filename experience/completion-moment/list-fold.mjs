// The List view's Done fold: behaviour gate and captures, in demo mode.
//   node experience/completion-moment/list-fold.mjs [baseUrl] [--out=<dir>]
// Exit 0 = green. With --out, whole-window stills land in that folder.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";

const base = (process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3517").replace(/\/$/, "");
const outArg = process.argv.find((a) => a.startsWith("--out="));
const out = outArg ? path.resolve(outArg.slice(6)) : null;
if (out) mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
let fails = 0;
const errs = [];
const ok = (name, cond, extra = "") => {
  if (!cond) fails++;
  console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : ""));
};

async function open({ w, h, rm = false }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: rm ? "reduce" : "no-preference" });
  await ctx.addInitScript(() => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); } catch {} });
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") errs.push(`${w}: ${m.text().slice(0, 200)}`); });
  p.on("pageerror", (e) => errs.push(`${w}: ${String(e).slice(0, 200)}`));
  await p.goto(base + "/the-orchard-events-demows/tasks/list", { waitUntil: "networkidle", timeout: 120000 });
  await p.waitForSelector("[data-act='tick']", { timeout: 60000 });
  await p.waitForTimeout(600);
  return p;
}

const shot = async (p, name) => { if (out) await p.screenshot({ path: path.join(out, name) }); };

for (const [w, h, tag] of [[1920, 1080, "desktop"], [390, 844, "phone"]]) {
  const p = await open({ w, h });
  const fold = p.locator("[data-done-fold]");
  ok(`${tag}: Done starts folded into one line`, (await fold.count()) === 1);
  const text = (await fold.innerText()).replace(/\s+/g, " ").trim();
  const m = text.match(/^(\d+) (task|tasks) done · (Show them|Show it)$/);
  ok(`${tag}: the fold reads "N tasks done · Show them"`, Boolean(m), text);
  const n = m ? Number(m[1]) : -1;
  ok(`${tag}: singular for one`, !m || (n === 1) === (m[2] === "task"));
  const button = fold.getByRole("button");
  ok(`${tag}: the button is collapsed and names the count`, (await button.getAttribute("aria-expanded")) === "false" && /done$/.test((await button.getAttribute("aria-label")) ?? ""));
  await fold.scrollIntoViewIfNeeded();
  await p.mouse.move(0, 0);
  await shot(p, `fold-${tag}.png`);

  // Keyboard: reach the button and open it with Enter.
  await button.focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(80);
  const rising = await p.locator("[data-rise]").count();
  ok(`${tag}: the rows rise in`, rising > 0, `${rising} rising`);
  await p.waitForTimeout(800);
  ok(`${tag}: the fold gives way to the group`, (await fold.count()) === 0);
  const doneRows = await p.locator("[role='rowgroup']").filter({ has: p.locator("[data-rise]") }).locator("[data-id]").count();
  ok(`${tag}: the count is real`, doneRows === n, `${doneRows} rows, fold said ${n}`);
  const focused = await p.evaluate(() => {
    const a = document.activeElement;
    return Boolean(a && a.matches("[data-id][data-rise]"));
  });
  ok(`${tag}: focus moves to the first done task`, focused);
  await p.locator("[data-rise]").first().scrollIntoViewIfNeeded();
  await shot(p, `open-${tag}.png`);

  // Folding it again puts focus back on the fold's button.
  const toggle = p.locator("[role='rowgroup']").filter({ has: p.locator("[data-rise]") }).locator("button[aria-expanded='true']").first();
  await toggle.click();
  await p.waitForTimeout(120);
  ok(`${tag}: folding again brings the fold back with focus on it`, await p.evaluate(() => document.activeElement?.closest("[data-done-fold]") !== null));
  await p.context().close();
}

// Reduced motion: one fade, no travel.
{
  const p = await open({ w: 1920, h: 1080, rm: true });
  await p.locator("[data-done-fold] button").click();
  await p.waitForTimeout(40);
  const name = await p.evaluate(() => getComputedStyle(document.querySelector("[data-rise]")).animationName);
  ok("reduced motion: the rows fade without rising", /foldFade/.test(name), name);
  await p.waitForTimeout(400);
  await p.context().close();
}

ok("console is clean", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(fails ? `\n${fails} failed` : "\nall green");
process.exit(fails ? 1 : 0);
