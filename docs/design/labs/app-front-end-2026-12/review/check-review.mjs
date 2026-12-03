// Check the Round 1 comparison page renders and works, through the lab's queued browser.
//
//   node review/check-review.mjs
//
// At 1440 x 900 and 390 x 844, in both themes, it fails on: a console error or
// page error; a failed request; any request to another host except
// fonts.googleapis.com and fonts.gstatic.com; a frame that does not decode
// (grid and full size); sideways scroll. It also drives the page: a band's
// frame tabs by arrow key, the lightbox (open, arrow, Escape, focus back), and
// a reaction that must reach the digest. Screenshots go to review/_check-*.png.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { withBrowser } from "../browser.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PAGE = pathToFileURL(path.join(HERE, "index.html")).href;
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);
const problems = [];
const shotsTaken = [];

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844, mobile: true },
];
const THEMES = ["dark", "light"];

await withBrowser("check-review", async (browser) => {
  for (const vp of VIEWPORTS) for (const theme of THEMES) {
    const tag = `${vp.name}-${theme}`;
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile, colorScheme: theme });
    const page = await context.newPage();
    page.on("console", (m) => { if (m.type() === "error") problems.push(`${tag}: console error: ${m.text().slice(0, 200)}`); });
    page.on("pageerror", (e) => problems.push(`${tag}: page error: ${e.message}`));
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.protocol === "file:" || u.protocol === "data:" || u.protocol === "blob:") return;
      if (!FONT_HOSTS.has(u.hostname)) problems.push(`${tag}: remote request to ${u.hostname}`);
    });
    page.on("requestfailed", (r) => {
      const u = new URL(r.url());
      if (FONT_HOSTS.has(u.hostname)) return; /* fonts may be offline; the page falls back */
      problems.push(`${tag}: request failed: ${r.url().slice(-90)} (${r.failure()?.errorText})`);
    });

    await page.goto(`${PAGE}?theme=${theme}`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(400);

    const applied = await page.evaluate(() => document.documentElement.dataset.theme);
    if (applied !== theme) problems.push(`${tag}: theme param not applied (${applied})`);

    /* Every frame must decode: grid sources and the full-size sources the lightbox opens. */
    const frames = await page.evaluate(async () => {
      const grid = [...document.querySelectorAll(".shot img")].map((i) => i.getAttribute("src"));
      const data = JSON.parse(document.getElementById("review-data").textContent);
      const full = Object.values(data.lightbox).flat().map((f) => f.src);
      const all = [...new Set([...grid, ...full])];
      const bad = [];
      await Promise.all(all.map(async (src) => {
        const probe = new Image();
        probe.src = src;
        const ok = await Promise.race([probe.decode().then(() => probe.naturalWidth > 0, () => false), new Promise((r) => setTimeout(() => r(false), 8000))]);
        if (!ok) bad.push(src);
      }));
      return { total: all.length, bad, missing: document.querySelectorAll(".shot--missing").length };
    });
    if (frames.bad.length) problems.push(`${tag}: ${frames.bad.length} frame(s) did not decode: ${frames.bad.slice(0, 5).join(", ")}`);
    if (frames.missing) problems.push(`${tag}: ${frames.missing} frame slot(s) say not photographed`);

    const sideways = async (where) => {
      const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
      if (over > 1) problems.push(`${tag}: sideways scroll of ${over}px (${where})`);
      return over;
    };
    await sideways("at rest");

    /* Find what makes it wide, if anything, so a failure names the culprit. */
    const wide = await page.evaluate(() => {
      const w = window.innerWidth;
      return [...document.querySelectorAll("body *")].filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0) return false;
        let p = el.parentElement;
        while (p) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return false; p = p.parentElement; }
        return r.right > w + 1;
      }).slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} right=${Math.round(el.getBoundingClientRect().right)}`);
    });
    if (wide.length) problems.push(`${tag}: elements past the right edge: ${wide.join("; ")}`);

    const snap = async (name) => {
      const file = path.join(HERE, `_check-${tag}-${name}.png`);
      await page.screenshot({ path: file });
      shotsTaken.push(file);
    };
    const scrollTo = async (sel, offset = 0) => {
      await page.evaluate(([s, o]) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64 + o); }, [sel, offset]);
      await page.waitForTimeout(250);
    };

    await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; });
    await snap("top");
    if (theme === "dark" || vp.name === "1440") {
      await scrollTo("#directions"); await snap("directions");
      await scrollTo("#panel"); await snap("panel");
      await scrollTo("#band-shell"); await snap("band-shell");
      await scrollTo("#band-phone"); await snap("band-phone");
      await scrollTo("#recommendation"); await snap("rec");
    }

    /* Tabs: arrow right moves selection and shows the next panel. */
    const tabOk = await page.evaluate(() => {
      const list = document.querySelector("#band-shell [role=tablist]");
      const tabs = [...list.querySelectorAll("[role=tab]")];
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      const ok = tabs[1].getAttribute("aria-selected") === "true" && document.activeElement === tabs[1] && !document.getElementById(tabs[1].getAttribute("aria-controls")).hidden && document.getElementById(tabs[0].getAttribute("aria-controls")).hidden;
      tabs[0].click();
      return ok;
    });
    if (!tabOk) problems.push(`${tag}: arrow key did not move to the next frame tab`);

    /* Lightbox: open from a frame, arrow to the next, Escape closes and focus returns. */
    const opener = page.locator("#band-plan .frames:not([hidden]) .shot").first();
    await opener.scrollIntoViewIfNeeded();
    await opener.click();
    await page.waitForTimeout(300);
    const lb1 = await page.evaluate(() => ({ open: document.getElementById("lb").open, count: document.querySelector(".lb__count").textContent, src: document.querySelector("#lb img").getAttribute("src") }));
    if (!lb1.open) problems.push(`${tag}: lightbox did not open`);
    const lbImgOk = await page.evaluate(async () => { const i = document.querySelector("#lb img"); try { await i.decode(); return i.naturalWidth >= 390; } catch { return false; } });
    if (!lbImgOk) problems.push(`${tag}: lightbox image did not decode`);
    await snap("lightbox");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const lb2 = await page.evaluate(() => ({ count: document.querySelector(".lb__count").textContent, src: document.querySelector("#lb img").getAttribute("src") }));
    if (lb2.src === lb1.src || !/^2 of /.test(lb2.count)) problems.push(`${tag}: ArrowRight did not step the lightbox (${lb1.count} to ${lb2.count})`);
    await page.keyboard.press("ArrowLeft");
    const lb3 = await page.evaluate(() => document.querySelector(".lb__count").textContent);
    if (!/^1 of /.test(lb3)) problems.push(`${tag}: ArrowLeft did not step back (${lb3})`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    const lb4 = await page.evaluate(() => ({ open: document.getElementById("lb").open, focus: document.activeElement?.classList.contains("shot"), locked: document.documentElement.classList.contains("lb-open") }));
    if (lb4.open) problems.push(`${tag}: Escape did not close the lightbox`);
    if (!lb4.focus) problems.push(`${tag}: focus did not return to the frame after closing`);
    if (lb4.locked) problems.push(`${tag}: page scroll stayed locked after closing`);
    await sideways("after the lightbox");

    /* Reactions reach the digest; Copy answers in the status line. */
    await page.locator('input[name="pick"][value="d4"]').check({ force: true });
    await page.locator('.rx__cell[data-zone="2"][data-key="d1"] .seg__b[data-v="like"]').click();
    await page.locator('.rx__cell[data-zone="6"][data-key="d2"] textarea').fill("Keep the two-line labels");
    const digest = await page.evaluate(() => document.getElementById("rx-digest").value);
    for (const want of ["Pick: Countdown (d4)", "2 · Home", "- Instrument: like", "- Sheet: note. Keep the two-line labels"]) {
      if (!digest.includes(want)) problems.push(`${tag}: digest is missing "${want}"`);
    }
    await page.locator("#rx-copy").click();
    await page.waitForTimeout(300);
    const copyStatus = await page.evaluate(() => document.getElementById("rx-status").textContent);
    if (!copyStatus) problems.push(`${tag}: Copy gave no status`);
    await scrollTo("#reactions", vp.mobile ? 0 : 0);
    await snap("reactions");
    await scrollTo(".digest");
    await snap("digest");
    if (vp.name === "1440" && theme === "dark") { await scrollTo("#after"); await snap("after"); }
    await page.locator("#rx-clear").click();
    const cleared = await page.evaluate(() => document.getElementById("rx-digest").value.includes("No reactions yet."));
    if (!cleared) problems.push(`${tag}: Clear did not empty the digest`);

    /* The theme toggle flips the page theme. */
    const flipped = await page.evaluate(() => { const b = document.getElementById("theme"); const before = document.documentElement.dataset.theme; b.click(); const after = document.documentElement.dataset.theme; b.click(); return before !== after; });
    if (!flipped) problems.push(`${tag}: the theme toggle did not change the theme`);

    console.log(`${tag}: ${frames.total} frame sources, copy status "${copyStatus}"`);
    await context.close();
  }
});

console.log(`${shotsTaken.length} screenshots in review/_check-*.png`);
console.log(problems.length ? "PROBLEMS:\n  " + problems.join("\n  ") : "no problems");
process.exit(problems.length ? 1 : 0);
