// Usage: node shoot.mjs <mode real|demo> <baseUrl> <outDir>
import { chromium } from "playwright";
const [mode, base, out, only] = process.argv.slice(2);
const ws = mode === "real" ? "p-mara-finn-wedding" : "demo-project-mara-finn";
const sizes = [["desktop", 1920, 1080], ["phone", 390, 844]];
const report = [];
const browser = await chromium.launch();
async function page(w, h, reduced = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: reduced ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  const errors = [];
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  return { ctx, p, errors };
}
// Never wait for "networkidle": the dev server holds its HMR websocket open and
// Clerk's bot-protect requests hang on odd ports, so the network is never idle.
// Wait for "load", then for a visible element that proves the page drew.
const ready = { guests: "#guests-quick-add, [data-household]", money: "[data-money-focus]", seating: "[data-drop], button:has-text('Set up tables')", home: "section[aria-labelledby='home-wedding-title'], main", calendar: "[data-payment]" };
const go = async (p, tool) => {
  const path = tool === "home" ? `/app/home?workspaceId=${ws}` : tool === "calendar" ? `/app/tasks/calendar?workspaceId=${ws}` : `/app/wedding/${tool}?workspaceId=${ws}`;
  await p.goto(`${base}${path}`, { waitUntil: "load", timeout: 240000 });
  await p.locator(ready[tool]).first().waitFor({ state: "visible", timeout: 120000 });
  await p.waitForTimeout(1200);
};

if (mode === "real" && !only) {
  // Flow: add two households, mark one coming, set a budget, add a cost; reload and read them back.
  const { ctx, p, errors } = await page(1920, 1080);
  await go(p, "guests");
  await p.getByRole("button", { name: "Add a household" }).first().click();
  const quick = p.locator("#guests-quick-add");
  for (const line of ["Aoife and Ciarán Byrne", "Tadhg Lynch"]) { await quick.fill(line); await quick.press("Enter"); await p.waitForTimeout(700); }
  await p.waitForTimeout(1500);
  await go(p, "guests");
  const afterReload = await p.locator("[data-household]").count();
  report.push(`real guests: households after reload = ${afterReload}`);
  await p.screenshot({ path: `${out}/real-guests-list-desktop.png` });
  await go(p, "money");
  await p.screenshot({ path: `${out}/real-money-first-visit-desktop.png` });
  await p.locator("[data-money-focus=budget]").first().click();
  const budget = p.locator("main input, #app-main-content input").first();
  await budget.fill("18000");
  await budget.press("Enter");
  await p.waitForTimeout(1500);
  await go(p, "money");
  const text = await p.locator("main, #app-main-content").first().innerText();
  report.push(`real money: budget saved and read back = ${/18,000/.test(text)}`);
  await p.screenshot({ path: `${out}/real-money-after-budget-desktop.png` });
  report.push(`real flow console errors: ${errors.length ? errors.join(" | ") : "none"}`);
  await ctx.close();
}
// A fourth argument names the tools to shoot, comma separated, and skips the flow.
const tools = only ? only.split(",") : ["guests", "money", "seating", "home", "calendar"];
for (const tool of tools) {
  for (const [name, w, h] of sizes) {
    const { ctx, p, errors } = await page(w, h, name === "phone");
    await go(p, tool);
    await p.screenshot({ path: `${out}/${mode}-${tool}-${name}${name === "phone" ? "-reduced-motion" : ""}.png` });
    // Keyboard: Tab five times and record what holds focus, and that focus is visible.
    const stops = [];
    for (let i = 0; i < 6; i++) { await p.keyboard.press("Tab"); stops.push(await p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}:${(a.textContent || a.getAttribute("aria-label") || "").trim().slice(0, 24)}` : "none"; })); }
    const ring = await p.evaluate(() => { const a = document.activeElement; if (!a) return "none"; const s = getComputedStyle(a); return `${s.outlineStyle} ${s.outlineWidth} / ${s.boxShadow.slice(0, 40)}`; });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    // What the check is about, read from the page itself.
    if (name === "phone" && (tool === "home")) {
      await p.getByRole("button", { name: "Open navigation" }).click();
      await p.waitForTimeout(600);
      await p.screenshot({ path: `${out}/${mode}-sidebar-phone-reduced-motion.png` });
      await p.keyboard.press("Escape");
    }
    const facts = await p.evaluate((t) => {
      const text = (sel) => [...document.querySelectorAll(sel)].map((n) => (n.textContent || "").trim().replace(/\s+/g, " "));
      if (t === "home") return { moneyLinksInSidebar: [...document.querySelectorAll("aside a")].filter((a) => a.textContent.trim() === "Money").length, projectRows: document.querySelectorAll("aside a[data-project-row]").length, hub: text("nav[data-group='wedding-hub'] a").join(", "), hubHrefs: [...document.querySelectorAll("nav[data-group='wedding-hub'] a")].map((a) => a.getAttribute("href")).join(" "), bigDay: text("[aria-labelledby='home-launch-title']")[0]?.slice(0, 120) ?? "" };
      if (t === "money") return { moneyLinksInSidebar: [...document.querySelectorAll("aside a")].filter((a) => a.textContent.trim() === "Money").length, groups: text("[data-money-focus^='row:']").length + " rows; groups " + [...document.querySelectorAll("section[aria-label] h3")].map((h) => h.textContent).join(", ") };
      if (t === "calendar") return { payments: [...document.querySelectorAll("[data-payment]")].map((a) => `${a.getAttribute("aria-label")} -> ${a.getAttribute("href")}`).join(" | ") };
      return {};
    }, tool);
    if (Object.keys(facts).length) report.push(`${mode} ${tool} ${name} facts: ${JSON.stringify(facts)}`);
    if (tool === "home" && name === "desktop") {
      await p.locator("aside[aria-label='Signal Studio']").screenshot({ path: `${out}/${mode}-sidebar-desktop.png` });
    }
    report.push(`${mode} ${tool} ${name}: console errors ${errors.length ? errors.join(" | ") : "none"}; horizontal overflow ${overflow}; tab stops ${stops.join(" > ")}; focus style ${ring}`);
    await ctx.close();
  }
}
await browser.close();
console.log(report.join("\n"));
