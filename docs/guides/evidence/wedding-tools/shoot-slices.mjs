// Usage: node shoot-slices.mjs <real|demo> <baseUrl> <outDir> [replySecret]
// Rendered checks for the reply page, Replies, Seating and the Home card at
// 1920x1080 and 390x844 (the phone with reduced motion): console errors,
// sideways scroll, keyboard focus, and in real mode the flows read back.
import { chromium } from "playwright";
const [mode, base, out, secret] = process.argv.slice(2);
const ws = mode === "real" ? "p-mara-finn-wedding" : "demo-project-mara-finn";
const report = [];
const browser = await chromium.launch();
async function open(w, h, reduced = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: reduced ? "reduce" : "no-preference", acceptDownloads: true });
  const p = await ctx.newPage();
  const errors = [];
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  return { ctx, p, errors };
}
// Wait for "load" and then a visible element, never "networkidle": the dev
// server's HMR websocket and Clerk's hanging bot-protect requests keep the network busy.
const go = async (p, path) => {
  await p.goto(`${base}${path}`, { waitUntil: "load", timeout: 240000 });
  await p.locator("h1, h2, main").first().waitFor({ state: "visible", timeout: 120000 });
  await p.waitForTimeout(2500);
};
const q = `?workspaceId=${ws}`;
const replyPath = mode === "real" ? `/reply/${secret}` : "/reply/d9q4-lynch";
const pages = [
  ["reply", replyPath],
  ["guests-replies", `/app/wedding/guests${q}&tab=replies`],
  ["seating", `/app/wedding/seating${q}`],
  ["home", `/app/home${q}`],
];

async function settle(p) {
  // Reduced motion settles: nothing is still animating a moment after load.
  return p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity).length);
}

for (const [name, path] of pages) {
  for (const [size, w, h] of [["desktop", 1920, 1080], ["phone", 390, 844]]) {
    const { ctx, p, errors } = await open(w, h, size === "phone");
    await go(p, path);
    await p.screenshot({ path: `${out}/${mode}-${name}-${size}${size === "phone" ? "-reduced-motion" : ""}.png`, fullPage: name === "reply" });
    const running = size === "phone" ? await settle(p) : "n/a";
    const stops = [];
    for (let i = 0; i < 5; i++) { await p.keyboard.press("Tab"); stops.push(await p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}:${(a.getAttribute("aria-label") || a.textContent || "").trim().slice(0, 22)}` : "none"; })); }
    const ring = await p.evaluate(() => { const a = document.activeElement; if (!a) return "none"; const s = getComputedStyle(a); return `${s.outlineStyle} ${s.outlineWidth}`; });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    report.push(`${mode} ${name} ${size}: console errors ${errors.length ? errors.join(" | ") : "none"}; sideways scroll ${overflow}; animations running after load ${running}; focus ${ring}; tab ${stops.join(" > ")}`);
    await ctx.close();
  }
}

if (mode === "real") {
  const { ctx, p, errors } = await open(1920, 1080);
  // A forged link shows the same page as a turned-off one.
  await go(p, "/reply/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
  report.push(`real forged link: ${await p.locator("h1").first().innerText()}`);
  await p.screenshot({ path: `${out}/real-reply-forged-desktop.png` });
  // The household replies on its link, then the couple's list shows it.
  await go(p, `/reply/${secret}`);
  const html = await p.content();
  report.push(`real reply page holds another household's name: ${/Quinlan household|Ferris household/.test(html)}; holds money: ${/€|4,000|Venue/.test(html)}`);
  for (const b of await p.getByRole("button", { name: "Coming", exact: true }).all()) await b.click();
  await p.getByRole("button", { name: "Send reply" }).click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/real-reply-sent-desktop.png` });
  report.push(`real reply sent: ${await p.locator("h1").first().innerText()}`);
  await go(p, `/app/wedding/guests${q}`);
  const row = await p.locator("[data-household]").filter({ hasText: "Hegarty Beag" }).first().innerText().catch(() => "not found");
  report.push(`real guests after the reply: ${row.replace(/\s+/g, " ").slice(0, 80)}`);
  // Seating: set up tables, seat a household with Move to (the keyboard path), add a rule, reload.
  await go(p, `/app/wedding/seating${q}`);
  await p.screenshot({ path: `${out}/real-seating-first-visit-desktop.png` });
  await p.getByRole("button", { name: "Set up tables" }).click();
  await p.waitForTimeout(1200);
  const move = p.locator("[data-hh] button[aria-label^='Move']").first();
  if (await move.count()) { await move.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(300); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter"); await p.waitForTimeout(800); }
  // Drag the next household onto table 3.
  const hh = p.locator("[data-hh]").first().locator("button").first();
  const target = p.locator("[data-drop] [data-table-open]").nth(2);
  const a = await hh.boundingBox(), b = await target.boundingBox();
  if (a && b) { await p.mouse.move(a.x + 20, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + 60, a.y + 40, { steps: 6 }); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(900); }
  await p.screenshot({ path: `${out}/real-seating-seated-desktop.png` });
  const headline = async () => (await p.getByText(/\d+ seated of/).first().innerText().catch(() => "")).replace(/\s+/g, " ");
  const before = await headline();
  await p.waitForTimeout(1500);
  await go(p, `/app/wedding/seating${q}`);
  report.push(`real seating before reload "${before}", after reload "${await headline()}"`);
  // Rules: open table 3, keep its first guest apart from its second.
  await p.locator("[data-drop] [data-table-open]").nth(2).click();
  await p.waitForTimeout(600);
  const rules = p.getByRole("button", { name: /with someone, or keep them apart/ }).first();
  if (await rules.count()) {
    await rules.click();
    await p.getByRole("menuitem", { name: "Keep apart from someone" }).click();
    await p.waitForTimeout(400);
    // The picker lists everyone with their table; choose someone else at table 3.
    await p.locator("[class*=ruleChoice]").filter({ hasText: "Table 3" }).first().click();
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/real-seating-keep-apart-warning-desktop.png` });
    report.push(`real keep apart: warning shown ${await p.getByText("You asked to keep them apart").count() > 0}`);
  }
  // Finish and share: three downloads.
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Finish and share" }).click();
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/real-seating-share-desktop.png` });
  const files = [];
  for (const which of ["caterer", "venue", "sign"]) {
    const [download] = await Promise.all([p.waitForEvent("download", { timeout: 10000 }), p.locator(`[data-download="${which}"]`).click()]);
    files.push(download.suggestedFilename());
  }
  report.push(`real downloads: ${files.join(", ")}`);
  await go(p, `/app/home${q}`);
  report.push(`real home card: ${(await p.locator("section[aria-labelledby='home-wedding-title']").innerText().catch(() => "missing")).replace(/\s+/g, " ")}`);
  report.push(`real flows console errors: ${errors.length ? errors.join(" | ") : "none"}`);
  await ctx.close();
}
await browser.close();
console.log(report.join("\n"));
