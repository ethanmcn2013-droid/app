// Completion on Tasks (the top bar progress and the "You've done it" bar) and
// toasts: behaviour gate and evidence capture, in demo mode.
//   node experience/completion-moment/check.mjs [baseUrl] [--capture]
// Exit 0 = green. With --capture, stills and one timed frame strip land in
// docs/guides/evidence/completion-moment/.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = (process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3517").replace(/\/$/, "");
const capture = process.argv.includes("--capture");
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../../docs/guides/evidence/completion-moment");
if (capture) mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
let fails = 0;
const errs = [];
const report = [];
const ok = (name, cond, extra = "") => {
  if (!cond) fails++;
  report.push({ name, ok: Boolean(cond), extra });
  console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : ""));
};

async function open(route, { w = 1920, h = 1080, rm = false, seen = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: rm ? "reduce" : "no-preference" });
  if (seen) await ctx.addInitScript(() => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); } catch {} });
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") errs.push(`${route} ${w}: ${m.text().slice(0, 200)}`); });
  p.on("pageerror", (e) => errs.push(`${route} ${w}: ${String(e).slice(0, 200)}`));
  await p.goto(base + route, { waitUntil: "networkidle", timeout: 120000 });
  await p.waitForSelector("[data-act='tick']", { timeout: 60000 });
  await p.waitForTimeout(600);
  return p;
}

// On Tasks the top bar's progress is the completion signal: no mark, no
// headline swap. It reads 100 only when every task is done, and the
// "You've done it" bar follows it.
const percent = (p) => p.evaluate(() => Number(document.querySelector("[data-progress] [role='progressbar']")?.getAttribute("aria-valuenow") ?? -1));
const filled = (p) => p.evaluate(() => {
  const fill = document.querySelector("[data-progress] [role='progressbar'] > span");
  return fill ? new DOMMatrixReadOnly(getComputedStyle(fill).transform).a : -1;
});
const marks = (p) => p.locator("[data-completion-mark]").count();
const finishedBar = (p) => p.locator("[data-finished-bar]").count();
const openTicks = (p) => p.locator("[data-act='tick'][aria-pressed='false']");

/** Tick every open task but the last, landing each moment as it goes. */
async function tickAllButOne(p) {
  for (let guard = 0; guard < 80; guard++) {
    const n = await openTicks(p).count();
    if (n <= 1) return n;
    await openTicks(p).first().click();
    await p.waitForTimeout(120);
  }
  return openTicks(p).count();
}

const shot = async (p, name) => { if (capture) await p.screenshot({ path: path.join(out, name) }); };

/** Toast stack never overlaps the In development pill; one toast system only. */
async function toastLayout(p) {
  return p.evaluate(() => {
    const pill = document.querySelector(".signal-devbanner")?.getBoundingClientRect();
    const toasts = [...document.querySelectorAll("[data-toast-system] > li:not([data-going])")].map((t) => t.getBoundingClientRect());
    const hit = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    return {
      systems: document.querySelectorAll("[data-toast-system]").length,
      legacy: document.querySelectorAll(".fcm2-root, .signal-toast, .signal-toast-viewport").length,
      count: toasts.length,
      pill: Boolean(pill && pill.width),
      overlap: toasts.some((t) => hit(t, pill)),
      offscreen: toasts.some((t) => t.left < 0 || t.right > innerWidth + 1 || t.bottom > innerHeight + 1),
    };
  });
}

for (const [w, h, tag] of [[1920, 1080, "desktop"], [390, 844, "phone"]]) {
  const p = await open("/the-orchard-events-demows/tasks/list", { w, h });
  await shot(p, `open-${tag}.png`);
  const left = await tickAllButOne(p);
  ok(`${tag}: one task left to tick`, left === 1, `${left} open`);
  await p.waitForTimeout(1600);
  ok(`${tag}: no completion mark on the page`, (await marks(p)) === 0);
  const before = await percent(p);
  ok(`${tag}: progress is short of 100 with one left`, before >= 0 && before < 100, `${before}%`);
  ok(`${tag}: no finished bar yet`, (await finishedBar(p)) === 0);
  await shot(p, `one-left-${tag}.png`);

  await openTicks(p).first().click();
  await p.waitForTimeout(1200);
  ok(`${tag}: progress reads 100 after the last tick`, (await percent(p)) === 100);
  ok(`${tag}: the bar is full`, Math.abs((await filled(p)) - 1) < 0.01, `${await filled(p)}`);
  ok(`${tag}: still no completion mark`, (await marks(p)) === 0);
  ok(`${tag}: the "You've done it" bar appears`, /done it/.test(await p.locator("[data-finished-bar]").innerText().catch(() => "")));
  ok(`${tag}: announced`, /done/.test(await p.locator("[data-moment-live]").innerText()));
  ok(`${tag}: no toast for ticking`, (await p.locator("[data-toast-system] > li").count()) === 0);
  ok(`${tag}: focus stays on the row`, await p.evaluate(() => Boolean(document.activeElement?.closest("[data-act='tick'], [role='row'], [role='gridcell'], [data-moment-headline]"))));
  await shot(p, `done-${tag}.png`);

  if (!(await p.locator("[data-act='tick'][aria-pressed='true']").count())) await p.locator("[role='grid']").getByText("Done", { exact: true }).first().click();
  await p.waitForTimeout(400);
  await p.locator("[data-act='tick'][aria-pressed='true']").last().click();
  await p.waitForTimeout(900);
  ok(`${tag}: unticking reopens it`, (await percent(p)) < 100 && (await finishedBar(p)) === 0);
  await p.locator("[data-act='tick'][aria-pressed='false']").first().click();
  await p.waitForTimeout(1200);
  ok(`${tag}: ticking again completes again`, (await percent(p)) === 100 && (await finishedBar(p)) === 1);

  // Toasts: first-completion, several, a failure; layout against the pill.
  await p.evaluate(() => {
    const fire = (detail) => window.dispatchEvent(new CustomEvent("tasks:toast", { detail }));
    window.dispatchEvent(new CustomEvent("tasks:first-completion"));
    fire({ title: "Run of the day sent to Mara and Finn", kind: "sent" });
    fire({ title: "Couldn’t save the new due date. Your change is still on the page.", tone: "error" });
    fire({ title: "Link to the task copied", kind: "copied" });
    fire({ title: "Due date moved to 14\u00a0Aug", kind: "saved", key: "due" });
    fire({ title: "Due date moved to 15\u00a0Aug", kind: "saved", key: "due" });
  });
  await p.waitForTimeout(700);
  const lay = await toastLayout(p);
  ok(`${tag}: one toast system, no legacy layer`, lay.systems === 1 && lay.legacy === 0, JSON.stringify(lay));
  ok(`${tag}: toasts never cover the In development pill`, lay.pill && !lay.overlap && !lay.offscreen, JSON.stringify(lay));
  ok(`${tag}: ${w > 760 ? "three" : "two"} at most`, lay.count === (w > 760 ? 3 : 2), `${lay.count}`);
  ok(`${tag}: failure kept`, (await p.locator("[data-toast-system] > li[data-kind='failed']:not([data-going])").count()) === 1);
  ok(`${tag}: same key replaced, not stacked`, !(await p.locator("[data-toast-system]").innerText()).includes("14"));
  ok(`${tag}: failure announced loudly`, /save/.test(await p.locator("[data-toast-alert]").innerText()));
  ok(`${tag}: toast did not take focus`, await p.evaluate(() => !document.querySelector("[data-toast-system]").contains(document.activeElement)));
  await shot(p, `toasts-${tag}.png`);
  await p.keyboard.press("Alt+t");
  ok(`${tag}: Alt T reaches the toast`, await p.evaluate(() => document.querySelector("[data-toast-system]").contains(document.activeElement)));
  const fv = await p.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); return { tag: a.tagName, text: a.textContent.slice(0, 30), style: s.outlineStyle, width: s.outlineWidth, fv: a.matches(":focus-visible") }; });
  ok(`${tag}: focus is visible`, fv.style === "solid" && parseFloat(fv.width) >= 2, JSON.stringify(fv));
  await p.context().close();
}

// Reduced motion settles straight away.
for (const [w, h, tag] of [[1920, 1080, "desktop"], [390, 844, "phone"]]) {
  const p = await open("/the-orchard-events-demows/tasks/list", { w, h, rm: true });
  await tickAllButOne(p);
  await p.waitForTimeout(800);
  await openTicks(p).first().click();
  await p.waitForTimeout(250);
  ok(`reduced motion ${tag}: settled at once`, (await percent(p)) === 100 && (await marks(p)) === 0);
  await p.evaluate(() => window.dispatchEvent(new CustomEvent("tasks:toast", { detail: { title: "Due date moved to 14\u00a0Aug", kind: "saved" } })));
  await p.waitForTimeout(100);
  ok(`reduced motion ${tag}: toast arrives without moving`, await p.evaluate(() => [...document.querySelectorAll("[data-toast-system] > li")].every((t) => t.getAnimations().every((a) => !JSON.stringify(a.effect.getKeyframes()).includes("translate")))));
  await p.waitForTimeout(400);
  await shot(p, `reduced-done-${tag}.png`);
  await p.context().close();
}

// A later visit is settled; the first completion speaks through the one system.
{
  const p = await open("/the-orchard-events-demows/tasks/list", { seen: false });
  await openTicks(p).first().click();
  await p.waitForTimeout(800);
  const lay = await toastLayout(p);
  ok("first completion is a toast in the one system", lay.systems === 1 && lay.legacy === 0 && (await p.locator("[data-toast-system]").innerText()).includes("First one done"), JSON.stringify(lay));
  ok("first completion toast clears the pill", !lay.overlap, JSON.stringify(lay));
  await p.context().setOffline(true);
  await p.waitForTimeout(600);
  ok("offline: one toast says changes are kept", (await p.locator("[data-toast-system]").innerText()).includes("offline"));
  await shot(p, "offline-desktop.png");
  await p.context().setOffline(false);
  await p.waitForTimeout(700);
  ok("reconnect replaces it in place", (await p.locator("[data-toast-system] li[data-kind='saved']").innerText()).includes("Back online") && !(await p.locator("[data-toast-system]").innerText()).includes("You’re offline"));
  await shot(p, "reconnect-desktop.png");
  await p.context().close();
}

ok("console clean", !errs.length, errs.slice(0, 4).join(" | "));
if (capture) writeFileSync(path.join(out, "report.json"), JSON.stringify({ base, at: new Date().toISOString(), report }, null, 2));
await browser.close();
console.log(fails ? `${fails} failing` : "all green");
process.exit(fails ? 1 : 0);
