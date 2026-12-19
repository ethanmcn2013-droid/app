// Completion moment and toasts: behaviour gate and evidence capture, in demo mode.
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

const headline = (p) => p.locator("[data-moment-headline]").innerText();
const markState = (p) => p.evaluate(() => document.querySelector("[data-completion-mark]")?.getAttribute("data-s"));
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
  const p = await open("/app/tasks/list", { w, h });
  await shot(p, `open-${tag}.png`);
  const left = await tickAllButOne(p);
  ok(`${tag}: one task left to tick`, left === 1, `${left} open`);
  await p.waitForTimeout(1600);
  ok(`${tag}: starts open, no dot`, (await markState(p)) === "open");
  await shot(p, `one-left-${tag}.png`);

  // Sample the headline's opacity through the whole moment.
  await p.evaluate(() => {
    window.__gap = 0; window.__run = 0; let last = performance.now(); const t0 = last;
    (function f(now) {
      const el = document.querySelector("[data-moment-headline] > *");
      const o = el ? +getComputedStyle(el).opacity : 0;
      const empty = !el || !el.textContent.trim() || o < 0.05;
      if (empty) window.__run += now - last; else { window.__gap = Math.max(window.__gap, window.__run); window.__run = 0; }
      last = now;
      if (now - t0 < 3000) requestAnimationFrame(f); else window.__gap = Math.max(window.__gap, window.__run);
    })(t0);
  });
  const t0 = Date.now();
  await openTicks(p).first().click();

  if (tag === "desktop" && capture) {
    // One timed frame strip of the moment.
    const frames = [];
    for (const at of [0, 160, 320, 480, 640, 800, 1000, 1400]) {
      const wait = at - (Date.now() - t0);
      if (wait > 0) await p.waitForTimeout(wait);
      const buf = await p.screenshot({ clip: { x: 264, y: 64, width: 840, height: 132 } });
      frames.push({ at: Date.now() - t0, src: "data:image/png;base64," + buf.toString("base64") });
    }
    const sp = await browser.newPage({ viewport: { width: 1760, height: 600 } });
    await sp.setContent(`<body style="margin:0;background:#111;font:600 15px Geist,system-ui;color:#fff;display:grid;grid-template-columns:repeat(2,1fr);gap:16px;padding:24px">${frames.map((f) => `<figure style="margin:0"><img src="${f.src}" style="width:100%;display:block;border-radius:6px"><figcaption style="margin-top:8px;font:400 12px/16px ui-monospace,monospace;letter-spacing:.08em;color:rgba(255,255,255,.72)">${f.at} MS</figcaption></figure>`).join("")}</body>`);
    await sp.screenshot({ path: path.join(out, "moment-strip-desktop.png"), fullPage: true });
    await sp.close();
  } else {
    await p.waitForTimeout(380);
    ok(`${tag}: one carried object in flight`, (await p.locator("[data-flyer]").count()) === 1);
    ok(`${tag}: never doubled: no dot in the mark while it flies`, (await markState(p)) === "open");
  }
  await p.waitForTimeout(Math.max(0, 1800 - (Date.now() - t0)));
  ok(`${tag}: mark whole after the last tick`, (await markState(p)) === "whole");
  ok(`${tag}: no flyer left`, (await p.locator("[data-flyer]").count()) === 0);
  const hl = await headline(p);
  ok(`${tag}: says what is done`, /is done\.$/.test(hl.trim()), hl);
  ok(`${tag}: sub says when and who`, /You ticked the last one\./.test(await p.locator("[data-moment-sub]").innerText()));
  ok(`${tag}: one next step`, (await p.locator("[data-moment-next]").count()) === 1);
  ok(`${tag}: announced`, /done/.test(await p.locator("[data-moment-live]").innerText()));
  ok(`${tag}: no toast for ticking`, (await p.locator("[data-toast-system] > li").count()) === 0);
  ok(`${tag}: focus stays on the row`, await p.evaluate(() => Boolean(document.activeElement?.closest("[data-act='tick'], [role='row'], [role='gridcell'], [data-moment-headline]"))));
  await p.waitForTimeout(1300);
  const gap = await p.evaluate(() => window.__gap);
  ok(`${tag}: the completion headline is never empty while it changes`, gap === 0, `${Math.round(gap)} ms empty`);
  await shot(p, `done-${tag}.png`);

  if (!(await p.locator("[data-act='tick'][aria-pressed='true']").count())) await p.locator("[role='grid']").getByText("Done", { exact: true }).first().click();
  await p.waitForTimeout(400);
  await p.locator("[data-act='tick'][aria-pressed='true']").last().click();
  await p.waitForTimeout(900);
  ok(`${tag}: unticking reopens it`, (await headline(p)).trim() === "Tasks" && (await markState(p)) === "open");
  await p.locator("[data-act='tick'][aria-pressed='false']").first().click();
  await p.waitForTimeout(1800);
  ok(`${tag}: ticking again completes again`, /is done\.$/.test((await headline(p)).trim()));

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

// Any key lands it at once.
{
  const p = await open("/app/tasks/list?slow=8");
  await tickAllButOne(p);
  await p.waitForTimeout(1500);
  await openTicks(p).first().click();
  await p.waitForSelector("[data-flyer]", { timeout: 15000 });
  await p.keyboard.press("x");
  await p.waitForTimeout(500);
  ok("a key lands the moment at once", /is done\.$/.test((await headline(p)).trim()) && (await p.locator("[data-flyer]").count()) === 0 && (await markState(p)) === "whole");
  await p.context().close();
}

// Reduced motion settles straight away.
for (const [w, h, tag] of [[1920, 1080, "desktop"], [390, 844, "phone"]]) {
  const p = await open("/app/tasks/list", { w, h, rm: true });
  await tickAllButOne(p);
  await p.waitForTimeout(800);
  await openTicks(p).first().click();
  await p.waitForTimeout(250);
  ok(`reduced motion ${tag}: no flyer, settled frame`, (await p.locator("[data-flyer]").count()) === 0 && /is done\.$/.test((await headline(p)).trim()) && (await markState(p)) === "whole");
  await p.evaluate(() => window.dispatchEvent(new CustomEvent("tasks:toast", { detail: { title: "Due date moved to 14\u00a0Aug", kind: "saved" } })));
  await p.waitForTimeout(100);
  ok(`reduced motion ${tag}: toast arrives without moving`, await p.evaluate(() => [...document.querySelectorAll("[data-toast-system] > li")].every((t) => t.getAnimations().every((a) => !JSON.stringify(a.effect.getKeyframes()).includes("translate")))));
  await p.waitForTimeout(400);
  await shot(p, `reduced-done-${tag}.png`);
  await p.context().close();
}

// A later visit is settled; the first completion speaks through the one system.
{
  const p = await open("/app/tasks/list", { seen: false });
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
