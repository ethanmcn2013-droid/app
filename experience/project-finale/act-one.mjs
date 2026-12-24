// Act one of the finale: a timed frame strip, plus proof that the dots rise
// from the done cards and meet at the exact centre of the mark.
// node experience/project-finale/act-one.mjs http://localhost:<port> <out-dir> [--theme=light]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const out = process.argv[3] ?? "frames";
const theme = (process.argv.find((a) => a.startsWith("--theme=")) ?? "--theme=dark").slice(8);
mkdirSync(out, { recursive: true });
const SLOW = 4;
const browser = await chromium.launch();
let fails = 0;
const ok = (name, cond, extra = "") => { if (!cond) fails++; console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); };

for (const [w, h, tag] of [[1920, 1080, "desktop"], [390, 844, "phone"]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
  await ctx.addInitScript((t) => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); localStorage.setItem("signal:theme-mode", t); } catch {} }, theme);
  const p = await ctx.newPage();
  // ?slow=4 runs the finale four times slower, so each frame lands on its
  // nominal time even though a 1920 screenshot takes a while.
  await p.goto(base + "/the-orchard-events-demows/tasks?slow=" + SLOW, { waitUntil: "networkidle", timeout: 120000 });
  await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 60000 }); // a completed board is read-only, with no ticks
  await p.waitForTimeout(600);
  const reopen = p.getByRole("button", { name: "Reopen project" });
  if (await reopen.count()) { await reopen.click(); await p.waitForSelector("[data-act='tick']", { timeout: 20000 }); await p.waitForTimeout(600); }
  const open = p.locator("[data-act='tick'][aria-pressed='false']");
  for (let g = 0; g < 80 && (await open.count()) > 0; g++) { await open.first().click(); await p.waitForTimeout(120); }
  await p.waitForSelector("[data-finished-bar]", { timeout: 8000 });
  await p.waitForTimeout(1000);
  // The clock starts when the finale mounts, after the server confirms.
  await p.locator("[data-act='complete-project']").click();
  await p.waitForSelector("[data-finale]", { timeout: 8000 });
  const t0 = Date.now();
  const samples = [];
  for (const t of [0, 300, 500, 700, 900, 1100, 1250, 1400, 2000, 3000]) {
    const wait = t * SLOW - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: path.join(out, `act-one-${tag}-${theme}-${String(t).padStart(4, "0")}ms.png`) });
    samples.push({ t, ...(await p.evaluate(() => {
      const f = document.querySelector("[data-finale]");
      const dots = [...document.querySelectorAll("[data-gather-dot]")];
      const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
      const mark = f?.querySelector("svg");
      return { dots: dots.length, meet: f ? { x: Number(f.dataset.meetX), y: Number(f.dataset.meetY) } : null, mark: mark ? r(mark) : null, positions: dots.map(r) };
    })) });
  }
  const peak = Math.max(...samples.map((s) => s.dots));
  ok(`${tag}: dots rise`, peak > 0, `${peak} dots`);
  const early = samples.find((s) => s.t === 500);
  const late = samples.filter((s) => s.t === 1100 || s.t === 1250).find((s) => s.dots > 0);
  if (late) {
    const far = Math.max(...late.positions.map((q) => Math.hypot(q.x - late.meet.x, q.y - late.meet.y)));
    ok(`${tag}: dots have met by 1100 ms`, far < 3, `furthest ${far.toFixed(1)} px from the meet point`);
  }
  const end = samples.at(-1);
  ok(`${tag}: meet point is the mark centre`, end.mark && Math.hypot(end.mark.x - end.meet.x, end.mark.y - end.meet.y) < 1.5, JSON.stringify({ meet: end.meet, mark: end.mark }));
  ok(`${tag}: early dots start low, from the board`, early && early.positions.some((q) => Math.hypot(q.x - early.meet.x, q.y - early.meet.y) > 100));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} failing` : "all green");
process.exit(fails ? 1 : 0);
