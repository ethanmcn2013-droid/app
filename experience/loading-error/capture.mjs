/**
 * Loading-error v2 capture: renders every state from the real app in demo
 * mode at 1920x1080 and 390x844, emulating the network in Playwright, and
 * writes PNGs plus a console report to docs/guides/evidence/loading-error/.
 *
 *   node experience/loading-error/capture.mjs http://localhost:3417
 *
 * Needs a demo-mode production server (prefetch must run for the loading
 * boundary to show on a held navigation). One browser, closed at the end.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3417";
const out = path.resolve("docs/guides/evidence/loading-error");
mkdirSync(out, { recursive: true });

const SIZES = { desktop: { width: 1920, height: 1080 }, phone: { width: 390, height: 844 } };
const report = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Only real navigations are held: prefetches pass, so the loading boundary is cached. */
async function holdTasks(page, ms) {
  await page.route(/\/app\/tasks/, async (route) => {
    const h = route.request().headers();
    if (h.rsc && !h["next-router-prefetch"] && !h["next-router-segment-prefetch"]) await wait(ms);
    await route.continue().catch(() => {});
  });
}

/** Go to Tasks the way a person does: through the sidebar link (opened from the menu on a phone). */
async function clickTasks(page, size) {
  if (size === "phone") {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await wait(500);
  }
  const link = page.locator('aside a[href="/the-orchard-events-demows/tasks"]').first();
  await link.hover().catch(() => {});
  await wait(800);
  await link.click();
}

async function run(browser, name, size, fn, { reduced = false, expectErrors = false } = {}) {
  const context = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: 1, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const shots = [];
  const shot = async (label) => {
    const file = `${name}-${label}-${size}.png`;
    await page.screenshot({ path: path.join(out, file) });
    shots.push(file);
  };
  try {
    await fn({ page, context, shot });
  } catch (e) {
    errors.push(`capture: ${String(e).slice(0, 200)}`);
  }
  const unexpected = expectErrors ? [] : errors.filter((t) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|net::ERR/.test(t));
  report.push({ name, size, reduced, shots, consoleErrors: errors, clean: unexpected.length === 0 });
  await context.close();
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
try {
  for (const size of ["desktop", "phone"]) {
    // First load and slow loads: a held navigation into Tasks.
    await run(browser, "slow", size, async ({ page, shot }) => {
      await holdTasks(page, 40000);
      await page.goto(`${base}/the-orchard-events-demows`, { waitUntil: "networkidle" });
      await clickTasks(page, size);
      await wait(1200);
      await shot("waiting");
      await wait(15500);
      await shot("held");
      const line = await page.locator("[data-connection-line]").innerText().catch(() => "");
      report.push({ name: "slow-line", size, text: line });
    });

    // Slow connection: the browser reports a slow line, so the line blames it.
    await run(browser, "slowline", size, async ({ page, context, shot }) => {
      await holdTasks(page, 40000);
      await page.goto(`${base}/the-orchard-events-demows`, { waitUntil: "networkidle" });
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 1500, downloadThroughput: 50000, uploadThroughput: 20000, connectionType: "cellular2g" });
      const hint = await page.evaluate(() => ({ type: navigator.connection?.effectiveType, rtt: navigator.connection?.rtt }));
      report.push({ name: "slowline-hint", size, hint });
      await clickTasks(page, size);
      await wait(17000);
      await shot("held");
      const line = await page.locator("[data-connection-line]").innerText().catch(() => "");
      report.push({ name: "slowline-line", size, text: line });
    });

    // Offline: keep two ticks here, then send them on reconnect.
    await run(browser, "offline", size, async ({ page, context, shot }) => {
      await page.goto(`${base}/the-orchard-events-demows/tasks/list`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-act="tick"]');
      await context.setOffline(true);
      await wait(700);
      const ticks = page.locator('[data-act="tick"][aria-pressed="false"]');
      await ticks.nth(0).click();
      await ticks.nth(1).click();
      await wait(600);
      // Ticked tasks move to Done: open it so the kept rings are in view.
      await page.evaluate(() => {
        const label = [...document.querySelectorAll("span,button,div")].find((el) => el.childElementCount === 0 && el.textContent?.trim() === "Done");
        (label?.closest("button") ?? label)?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await wait(500);
      await shot("kept");
      const line = await page.locator("[data-connection-line]").innerText().catch(() => "");
      const kept = await page.locator("[data-kept]").count();
      report.push({ name: "offline-line", size, text: line, keptRings: kept });
      await context.setOffline(false);
      await wait(150);
      await shot("sending");
      await wait(1500);
      await shot("sent");
      const after = await page.locator("[data-connection-line]").innerText().catch(() => "");
      report.push({ name: "offline-after", size, text: after, keptRings: await page.locator("[data-kept]").count() });
    });

    await run(browser, "signedout", size, async ({ page, shot }) => {
      await page.goto(`${base}/the-orchard-events-demows/tasks/list?state=signed-out`, { waitUntil: "networkidle" });
      await wait(700);
      await shot("sheet");
    });

    for (const [name, url] of [["notfound", "/the-orchard-events-demows/tsks"], ["notfound-page", "/tsks"], ["ended", "/share/review-ended"], ["crash", "/review-states/crash"]]) {
      await run(browser, name, size, async ({ page, shot }) => {
        await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        await wait(1600);
        await shot("rest");
      });
    }
    await run(browser, "broke", size, async ({ page, shot }) => {
      await page.goto(`${base}/the-orchard-events-demows/review-states/broke`, { waitUntil: "networkidle" });
      await wait(1600);
      await shot("rest");
    }, { expectErrors: true });
  }

  // Reduced motion: every state settles at once.
  await run(browser, "reduced-slow", "desktop", async ({ page, shot }) => {
    await holdTasks(page, 40000);
    await page.goto(`${base}/the-orchard-events-demows`, { waitUntil: "networkidle" });
    await page.locator('a[href="/the-orchard-events-demows/tasks"]').first().click();
    await wait(700);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    report.push({ name: "reduced-running-animations", running });
    await shot("waiting");
  }, { reduced: true });
  await run(browser, "reduced-notfound", "desktop", async ({ page, shot }) => {
    await page.goto(`${base}/the-orchard-events-demows/tsks`, { waitUntil: "networkidle" });
    await wait(100);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    report.push({ name: "reduced-notfound-running-animations", running });
    await shot("rest");
  }, { reduced: true });
} finally {
  await browser.close();
}

writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.map((r) => ({ n: r.name, s: r.size, clean: r.clean, text: r.text, kept: r.keptRings, hint: r.hint, running: r.running, errs: r.consoleErrors?.slice(0, 2) })), null, 1));
