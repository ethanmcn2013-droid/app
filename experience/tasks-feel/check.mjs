/**
 * Board feel checks against the lab (node experience/tasks-feel/serve.mjs
 * must be running). Every feel, with motion on and reduced: a mouse drag
 * between columns, a press that never lifts, a click that opens, Escape
 * mid-drag, ten rapid drags, the keyboard carry, completion, and nothing
 * left behind (ghosts, pressed marks, inline transforms). Local only.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const exe = process.argv[2];
const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });
let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks += 1; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks += 1; };
const timings = {};
try {
  for (const motion of ["no-preference", "reduce"]) {
    for (const feel of ["baseline", "c"]) {
      const label = `${feel}/${motion}`;
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: motion, colorScheme: "light" });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.goto(`http://127.0.0.1:3218/?feel=${feel}`);
      await page.waitForSelector("[data-board] [data-lane]");
      eq(await page.evaluate(() => document.documentElement.dataset.feel ?? "baseline"), feel, `${label}: feel in force`);
      const laneOf = (id) => page.evaluate((t) => document.querySelector(`[data-board] [data-id="${t}"]`)?.closest("[data-lane]")?.getAttribute("data-lane") ?? null, id);
      const box = async (l) => (await l.boundingBox());
      const leftovers = () => page.evaluate(() => ({
        ghosts: document.querySelectorAll('[class*="dragGhost"],[class*="flightGhost"]').length,
        pressed: document.querySelectorAll("[data-pressed]").length,
        dragging: document.querySelectorAll("[data-dragging]").length,
        shifted: [...document.querySelectorAll("[data-board] [data-id]")].filter((c) => c.style.transform).length,
        hidden: [...document.querySelectorAll("[data-board] [data-id]")].filter((c) => c.style.opacity === "0").length,
        dimmed: [...document.querySelectorAll("[data-board] [data-tray-body] > [data-id]")].filter((c) => +getComputedStyle(c).opacity < 0.99).length,
      }));
      const clean = async (what) => {
        await page.waitForTimeout(260);
        const l = await leftovers();
        assert.deepEqual(l, { ghosts: 0, pressed: 0, dragging: 0, shifted: 0, hidden: 0, dimmed: 0 }, `${label}: nothing left after ${what}`);
        checks += 1;
      };

      // Press that never lifts: the card gives (motion on, a feel with press) and comes back.
      const first = page.locator('[data-lane="todo"] [data-tray-body] > [data-id]').first();
      const fb = await box(first.locator("p").first());
      await page.mouse.move(fb.x + 20, fb.y + 6);
      await page.mouse.down();
      await page.waitForTimeout(120);
      const pressed = await first.evaluate((el) => el.hasAttribute("data-pressed"));
      eq(pressed, motion === "no-preference" && feel !== "baseline", `${label}: press mark`);
      if (pressed) ok((await first.evaluate((el) => getComputedStyle(el).transform)) !== "none", `${label}: the card gives`);
      await page.mouse.up();
      await page.waitForTimeout(350);
      ok((await page.evaluate(() => window.tasksProbe.opened.length)) >= 1, `${label}: a click still opens the task`);
      await clean("a click");
      // Released to full size (C still rises 1px under the hovering pointer).
      const tf = await first.evaluate((el) => getComputedStyle(el).transform);
      ok(tf === "none" || /^matrix\(1, 0, 0, 1,/.test(tf), `${label}: press released, ${tf}`);

      // Mouse drag between columns, timed from release to settled.
      const card = page.locator('[data-lane="todo"] [data-tray-body] > [data-id]').nth(1);
      const id = await card.getAttribute("data-id");
      const from = await box(card.locator("p").first());
      const to = await box(page.locator('[data-lane="review"] [data-tray-body]'));
      await page.mouse.move(from.x + 20, from.y + 8);
      await page.mouse.down();
      await page.mouse.move(from.x + 40, from.y + 20, { steps: 3 });
      eq(await page.locator("[data-board] [data-dragging]").count(), 1, `${label}: lifts`);
      await page.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 12 });
      const t0 = Date.now();
      await page.mouse.up();
      await page.waitForFunction(() => !document.querySelector('[class*="dragGhost"],[class*="flightGhost"]'), null, { timeout: 2000 });
      timings[label] = Date.now() - t0;
      eq(await laneOf(id), "review", `${label}: a drag moves the card`);
      await page.waitForTimeout(150);
      await clean("a drop");

      // Escape mid-drag puts it back.
      const c2 = page.locator('[data-lane="todo"] [data-tray-body] > [data-id]').nth(1);
      const id2 = await c2.getAttribute("data-id");
      const b2 = await box(c2.locator("p").first());
      await page.mouse.move(b2.x + 20, b2.y + 8);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 10 });
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await page.waitForTimeout(400);
      eq(await laneOf(id2), "todo", `${label}: Escape puts it back`);
      await clean("Escape");

      // Ten rapid drags back and forth, each released at once.
      for (let i = 0; i < 10; i += 1) {
        const src = i % 2 ? "doing" : "todo";
        const dst = i % 2 ? "todo" : "doing";
        const c = page.locator(`[data-lane="${src}"] [data-tray-body] > [data-id]`).first();
        const cb = await box(c.locator("p").first());
        const db = await box(page.locator(`[data-lane="${dst}"] [data-tray-body]`));
        await page.mouse.move(cb.x + 20, cb.y + 8);
        await page.mouse.down();
        await page.mouse.move(db.x + db.width / 2, db.y + 30, { steps: 5 });
        await page.mouse.up();
        await page.waitForTimeout(40);
      }
      await page.waitForTimeout(700);
      await clean("ten rapid drags");

      // Keyboard carry.
      const k = page.locator('[data-lane="todo"] [data-tray-body] > [data-id]').first();
      const kid = await k.getAttribute("data-id");
      await k.focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(200);
      eq(await laneOf(kid), "doing", `${label}: Space then ArrowRight carries`);
      await page.keyboard.press("Space");
      await page.waitForTimeout(500);
      eq(await laneOf(kid), "doing", `${label}: Space drops`);
      await clean("the keyboard carry");

      // Complete, then undo by ticking again: only the completion is confirmed.
      const t = page.locator('[data-lane="doing"] [data-tray-body] > [data-id]').first();
      const tid = await t.getAttribute("data-id");
      await t.locator('[data-act="tick"]').click();
      await page.waitForTimeout(120);
      await page.waitForFunction(() => !document.querySelector('[class*="flightGhost"]'), null, { timeout: 2000 });
      eq(await laneOf(tid), "done", `${label}: ticked lands in Done`);
      const justDone = await page.evaluate((x) => document.querySelector(`[data-id="${x}"]`)?.hasAttribute("data-just-done") ?? null, tid);
      if (justDone !== null) eq(justDone, true, `${label}: completion is acknowledged`);
      await page.waitForTimeout(1000);
      await clean("a completion");

      assert.deepEqual(errors, [], `${label}: console errors`);
      checks += 1;
      await context.close();
    }
  }
  console.log(`${checks} checks passed`);
  console.log("release to settled, ms:", JSON.stringify(timings));
} finally {
  await browser.close();
}
