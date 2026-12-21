// Usage (from the worktree root, dev server running on the seeded database):
//   node docs/guides/evidence/seating-stale-save/shoot.mjs <file.db> <baseUrl> <outDir>
// The seating stale-save notice, end to end against a real local database
// (21 Dec 2026). The page opens the plan; then Finn saves a newer revision
// straight into the database; then Mara moves a household on screen. The
// server refuses her save, the screen shows Finn's plan with the notice, and
// Undo puts her move back on top. Captured whole-window at 1920x1080 and
// 390x844, scale 1. Invented names only; never production.
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { chromium } from "playwright";

const [file, base, out] = process.argv.slice(2);
if (!file || !base || !out) throw new Error("Give the database file, the base URL and the output folder.");
const ws = "p-mara-finn-wedding";
const db = createClient({ url: pathToFileURL(file).href });
const run = (sql, args = []) => db.execute({ sql, args });
const now = Math.floor(Date.now() / 1000);

/** A plan Mara saved: four round tables, three households seated. Revision 1. */
async function resetPlan() {
  await run("DELETE FROM wedding_seats WHERE workspace_id = ?", [ws]);
  await run("DELETE FROM wedding_tables WHERE workspace_id = ?", [ws]);
  await run("DELETE FROM wedding_seat_rules WHERE workspace_id = ?", [ws]);
  const tables = [["t1", 1, "Top table", "long", 10, 0.5, 0.15, 1], ["t2", 2, "Table 2", "round", 10, 0.25, 0.6, 0], ["t3", 3, "Table 3", "round", 10, 0.5, 0.6, 0], ["t4", 4, "Table 4", "round", 10, 0.75, 0.6, 0]];
  for (const [id, number, name, shape, places, x, y, oneSide] of tables) {
    await run("INSERT INTO wedding_tables (id, workspace_id, number, name, shape, places, x, y, one_side, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [`${ws}~${id}`, ws, number, name, shape, places, x, y, oneSide, now, now]);
  }
  const seats = [["couple:david", "t1"], ["couple:finn", "t1"], ["wg-0", "t2"], ["wg-1", "t2"], ["wg-2", "t2"], ["wg-3", "t3"], ["wg-4", "t3"], ["wg-5", "t3"]];
  for (const [i, [person, table]] of seats.entries()) await run("INSERT INTO wedding_seats (workspace_id, person_id, table_id, position) VALUES (?, ?, ?, ?)", [ws, person, `${ws}~${table}`, i]);
  await run("UPDATE wedding_settings SET seating_revision = 1, seating_by = 'david' WHERE workspace_id = ?", [ws]);
}

/** Finn, on his own screen, moves the second household from Table 3 to Table 4 and saves first. */
async function finnSaves() {
  await run("UPDATE wedding_seats SET table_id = ? WHERE workspace_id = ? AND person_id IN ('wg-3','wg-4','wg-5')", [`${ws}~t4`, ws]);
  await run("UPDATE wedding_settings SET seating_revision = seating_revision + 1, seating_by = 'finn' WHERE workspace_id = ?", [ws]);
}

const readBack = async () => {
  const [settings] = (await run("SELECT seating_revision AS revision, seating_by AS byId FROM wedding_settings WHERE workspace_id = ?", [ws])).rows;
  const seats = (await run("SELECT person_id AS person, table_id AS tableId FROM wedding_seats WHERE workspace_id = ? ORDER BY table_id, position", [ws])).rows;
  return { revision: Number(settings.revision), by: settings.byId, seats: seats.map((s) => `${s.person}@${String(s.tableId).split("~")[1]}`).join(" ") };
};

const browser = await chromium.launch();
const report = [];
for (const [size, width, height] of [["desktop", 1920, 1080], ["phone", 390, 844]]) {
  await resetPlan();
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: size === "phone" ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  const errors = [];
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  await p.goto(`${base}/app/wedding/seating?workspaceId=${ws}`, { waitUntil: "load", timeout: 240000 });
  await p.locator("main").first().waitFor({ state: "visible", timeout: 120000 });
  // Clerk's keyless "Configure your application" prompt appears only on a local dev server; it covers the foot of the screen.
  await p.addStyleTag({ content: "#clerk-components { display: none !important; }" });
  await p.waitForTimeout(3000);
  await finnSaves();
  // Mara seats the first household still to seat, with Move to (the keyboard path).
  const move = p.locator("[data-hh] button[aria-label^='Move']").first();
  if (size === "phone" && !(await move.isVisible().catch(() => false))) {
    const rail = p.getByRole("button", { name: /Still to seat/ }).first();
    if (await rail.count()) { await rail.click(); await p.waitForTimeout(500); }
  }
  await move.focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(300);
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  const notice = p.getByText(/changed the plan\. Showing the latest\./).first();
  await notice.waitFor({ state: "visible", timeout: 20000 });
  await p.waitForTimeout(size === "phone" ? 300 : 700);
  await p.screenshot({ path: `${out}/seating-stale-notice-${size}.png` });
  const shown = await readBack();
  report.push(`${size}: notice "${(await notice.innerText()).trim()}"; database after the refused save: revision ${shown.revision} by ${shown.by}; ${shown.seats}`);
  await p.getByRole("button", { name: "Undo" }).first().click();
  await p.waitForTimeout(2500);
  const after = await readBack();
  report.push(`${size}: after Undo: revision ${after.revision} by ${after.by}; ${after.seats}`);
  await p.screenshot({ path: `${out}/seating-stale-after-undo-${size}.png` });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  report.push(`${size}: console errors ${errors.length ? errors.join(" | ") : "none"}; sideways scroll ${overflow}`);
  await ctx.close();
}
await browser.close();
db.close();
console.log(report.join("\n"));
