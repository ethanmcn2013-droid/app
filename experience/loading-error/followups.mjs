/**
 * Loading-error follow-ups: behaviour gate and captures, in demo mode.
 *
 *   node experience/loading-error/followups.mjs http://localhost:3417 [--out=<dir>]
 *
 * Covers: a router.push wait (the lockup draws, then the held line), the
 * phone status line reading in full at 390, the offline line saying changes
 * are kept until the tab closes, the lockup holding an in-app dead end's form
 * (with the top bar lockup on a phone), and the ended link's "Ask for a new
 * link" and flight home. One browser, closed at the end. Exit 0 = green.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const base = (process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3417").replace(/\/$/, "");
const outArg = process.argv.find((a) => a.startsWith("--out="));
const out = outArg ? path.resolve(outArg.slice(6)) : null;
if (out) mkdirSync(out, { recursive: true });

const SIZES = { desktop: { width: 1920, height: 1080 }, phone: { width: 390, height: 844 } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (name, cond, extra = "") => {
  if (!cond) fails++;
  console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : ""));
};

async function open(browser, size, { reduced = false } = {}) {
  const context = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: 1, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, `${name}-${size}.png`) }); };
  return { context, page, errors, shot };
}

/** Real navigations into Tasks are held; prefetches pass. */
async function holdTasks(page, ms) {
  await page.route(/\/app\/tasks/, async (route) => {
    const h = route.request().headers();
    if (h.rsc && !h["next-router-prefetch"] && !h["next-router-segment-prefetch"]) await wait(ms);
    await route.continue().catch(() => {});
  });
}

const lockState = (page) => page.evaluate(() => {
  const side = document.querySelector("aside [data-s]");
  const top = document.querySelector("[data-topbar-lockup] [data-s]");
  return { side: side?.getAttribute("data-s") ?? null, top: top?.getAttribute("data-s") ?? null };
});

/** The line fits: nothing clipped or overflowing the window, and no two of its parts overlap. */
const lineFits = (page) => page.evaluate(() => {
  const line = document.querySelector("[data-connection-line]");
  if (!line) return { ok: false, why: "no line" };
  const parts = [...line.querySelectorAll("b, span > span, button")].filter((el) => el.getBoundingClientRect().width > 0);
  const clipped = parts.filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible");
  const rects = parts.map((el) => el.getBoundingClientRect());
  const outside = rects.some((r) => r.left < 0 || r.right > innerWidth + 0.5);
  const leaf = [...line.querySelectorAll("b, button")].map((el) => el.getBoundingClientRect());
  const overlap = leaf.some((a, i) => leaf.some((b, j) => j > i && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top));
  const ellipsis = [...line.querySelectorAll("*")].some((el) => getComputedStyle(el).textOverflow === "ellipsis");
  return { ok: !clipped.length && !outside && !overlap && !ellipsis, why: JSON.stringify({ clipped: clipped.length, outside, overlap, ellipsis }), text: line.textContent };
});

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
try {
  for (const size of ["desktop", "phone"]) {
    // router.push: New task on Home pushes to Tasks; the lockup draws, then the held line.
    {
      const { context, page, errors, shot } = await open(browser, size);
      await page.goto(`${base}/the-orchard-events-demows`, { waitUntil: "networkidle" });
      await holdTasks(page, 40000);
      await page.locator("[data-shell-create]").first().click();
      await wait(1200);
      if (size === "desktop") ok(`${size}: router.push marks a wait, the lockup draws`, (await lockState(page)).side === "waiting", JSON.stringify(await lockState(page)));
      await shot("push-waiting");
      await wait(15000);
      const line = await page.locator("[data-connection-line]").innerText().catch(() => "");
      ok(`${size}: a held router.push reaches the top bar`, /Slow (to answer|connection)/.test(line) && /Try again/.test(line), line.replace(/\s+/g, " "));
      const fit = await lineFits(page);
      ok(`${size}: the held line reads in full`, fit.ok, fit.why);
      await shot("push-held");
      ok(`${size}: console clean (push)`, errors.length === 0, errors.join(" | "));
      await context.close();
    }

    // Offline: the line says the changes are kept until this tab closes, and reads in full.
    {
      const { context, page, errors, shot } = await open(browser, size);
      await page.goto(`${base}/the-orchard-events-demows/tasks/list`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-act="tick"]');
      await context.setOffline(true);
      await wait(700);
      const ticks = page.locator('[data-act="tick"][aria-pressed="false"]');
      await ticks.nth(0).click();
      await ticks.nth(1).click();
      await wait(600);
      const line = (await page.locator("[data-connection-line]").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
      ok(`${size}: offline says changes are kept until this tab closes`, /2 changes kept here until this tab closes/.test(line), line);
      const fit = await lineFits(page);
      ok(`${size}: the offline line reads in full`, fit.ok, fit.why);
      await page.evaluate(() => document.querySelector("[data-shell-content]")?.scrollTo(0, 0));
      await shot("offline-kept");
      await context.setOffline(false);
      await wait(1800);
      const unexpected = errors.filter((t) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|net::ERR/.test(t));
      ok(`${size}: console clean (offline)`, unexpected.length === 0, unexpected.join(" | "));
      await context.close();
    }

    // In-app dead ends hold the lockup in their form; on a phone the top bar carries it.
    for (const [name, url, form] of [["broke", "/the-orchard-events-demows/review-states/broke", "broke"], ["notfound", "/the-orchard-events-demows/tools/nope", "notfound"]]) {
      const { context, page, shot } = await open(browser, size);
      await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
      await wait(1400);
      const s = await lockState(page);
      if (size === "desktop") ok(`${size}: ${name} holds the sidebar lockup in its form`, s.side === form, JSON.stringify(s));
      else {
        const lockup = page.locator("[data-topbar-lockup]");
        const look = await lockup.evaluate((el) => ({ text: el.textContent?.trim(), weight: getComputedStyle(el).fontWeight, shown: el.getBoundingClientRect().width > 0, whole: el.scrollWidth <= el.clientWidth })).catch(() => null);
        ok(`${size}: ${name} shows the ring and dot plus "Signal Studio" at 600 in the top bar, whole`, look?.shown && look.whole && look.text === "Signal Studio" && look.weight === "600" && s.top === form, JSON.stringify({ look, s }));
      }
      await shot(`${name}-lockup`);
      if (name === "broke") {
        await page.getByRole("link", { name: "Go home" }).click();
        await page.waitForURL(/\/app\/home/);
        await wait(800);
        const after = await lockState(page);
        ok(`${size}: leaving the dead end lets the lockup go whole`, after.side === "whole" && after.top === null, JSON.stringify(after));
      }
      await context.close();
    }

    // The ended link: Ask for a new link copies a message and says so; Sign in flies the mark home.
    {
      const { context, page, errors, shot } = await open(browser, size);
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
      await page.goto(`${base}/share/review-ended`, { waitUntil: "networkidle" });
      await wait(1500);
      await shot("ended-rest");
      await page.getByRole("button", { name: "Ask for a new link" }).click();
      await wait(300);
      const hint = await page.locator("[role=status]").filter({ hasText: "new link" }).innerText().catch(() => "");
      const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
      ok(`${size}: Ask for a new link copies a message and says so`, /is copied/.test(hint) && /has ended\. Could you send me a new one\?/.test(copied), hint);
      await shot("ended-asked");
      await page.getByRole("link", { name: "Sign in" }).click();
      await wait(620 + 420);
      const mid = await page.evaluate(() => {
        const f = document.querySelector("[data-dead-flyer]");
        const r = f?.getBoundingClientRect();
        return { shown: f ? getComputedStyle(f).visibility === "visible" : false, width: r?.width ?? 0, left: r?.left ?? 0 };
      });
      ok(`${size}: Sign in lights the ring and flies it home`, mid.shown && mid.width > 0, JSON.stringify(mid));
      await shot("ended-flight");
      await page.waitForURL(/\/sign-in/, { timeout: 15000 }).catch(() => {});
      ok(`${size}: then the sign-in page opens`, /\/sign-in/.test(page.url()), page.url());
      const unexpected = errors.filter((t) => !/status of 404|clerk/i.test(t));
      ok(`${size}: console clean (ended)`, unexpected.length === 0, unexpected.join(" | "));
      await context.close();
    }
  }

  // Reduced motion: Sign in goes straight to the sign-in page, with no flight.
  {
    const { context, page } = await open(browser, "desktop", { reduced: true });
    await page.goto(`${base}/share/review-ended`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Sign in" }).click();
    await wait(150);
    const shown = await page.evaluate(() => {
      const f = document.querySelector("[data-dead-flyer]");
      return f ? getComputedStyle(f).visibility : "gone";
    });
    ok("reduced motion: Sign in goes without the flight", shown !== "visible", shown);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(fails ? `\n${fails} failed` : "\nall green");
process.exit(fails ? 1 : 0);
