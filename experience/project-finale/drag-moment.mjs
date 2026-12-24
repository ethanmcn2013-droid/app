// The small board moment, captured from a real drag: a card is picked up
// with real pointer moves, carried into the Done column and let go, and the
// frames are laid on a fixed timeline (every 40 ms for 1.2 s by default).
// Writes a labelled frame strip and an mp4, then deletes the raw frames.
//
// node experience/project-finale/drag-moment.mjs <baseUrl> <out-dir> [--frames=<dir>] [--step=40] [--span=1200]
//   [--theme=dark|light] [--folded] [--keep-frames]
//
// It targets the card and the Done column only ([data-lane], [data-done],
// article[data-id]), never header positions, so header changes don't move it.
// Frames come from the compositor's own screencast with their timestamps, so
// the drag runs at real speed and each timeline slot shows the latest frame
// painted by then. Needs ffmpeg on PATH. Demo mode: undoes the move at the end.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, fallback) => (args.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${fallback}`).split("=").slice(1).join("=");
const base = (args.find((a) => a.startsWith("http")) ?? "http://localhost:3000").replace(/\/$/, "");
const out = path.resolve(args.filter((a) => !a.startsWith("--") && !a.startsWith("http"))[0] ?? "drag-moment");
const frames = path.resolve(flag("frames", path.join(out, "frames")));
const STEP = Number(flag("step", 40));
const SPAN = Number(flag("span", 1200));
const theme = flag("theme", "dark");
const keep = args.includes("--keep-frames");
const W = 1920, H = 1080;

mkdirSync(out, { recursive: true });
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });

let fails = 0;
const ok = (name, cond, extra = "") => { if (!cond) fails++; console.log((cond ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); };
const errs = [];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: theme });
await ctx.addInitScript((t) => { try { localStorage.setItem("signal-tasks.first-completion-seen", "1"); localStorage.setItem("signal:theme-mode", t); } catch {} }, theme);
const p = await ctx.newPage();
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));

await p.goto(base + "/the-orchard-events-demows/tasks", { waitUntil: "networkidle", timeout: 120000 });
await p.waitForSelector("[data-act='tick'], [data-completed-bar]", { timeout: 60000 });
await p.waitForTimeout(600);
const reopen = p.getByRole("button", { name: "Reopen project" });
if (await reopen.count()) { await reopen.click(); await p.waitForSelector("[data-act='tick']", { timeout: 20000 }); await p.waitForTimeout(600); }

// Done opens as its short list, so the landing is seen, unless --folded keeps
// it as the person left it. Then the open card nearest to Done: the first card
// of the nearest lane to its left that has one. A folded Done lane is a drop
// target too.
const unfold = p.locator("[data-board] [data-done-lane][data-collapsed] button").first();
if (!args.includes("--folded") && (await unfold.count())) { await unfold.click(); await p.waitForTimeout(700); }
// The short list shows only the newest few, which may not include the card
// just dropped, so open the whole list to see where it lands.
const showAll = p.locator("[data-board] [data-lane][data-done]").getByRole("button", { name: /^Show all/ }).first();
if (!args.includes("--folded") && (await showAll.count())) { await showAll.click(); await p.waitForTimeout(500); }
const plan = await p.evaluate(() => {
  const board = document.querySelector("[data-board]");
  if (!board) return { error: "no board" };
  const lanes = [...board.querySelectorAll(":scope > [data-lane]")];
  const doneAt = lanes.findIndex((l) => l.hasAttribute("data-done") || l.hasAttribute("data-done-lane"));
  if (doneAt < 0) return { error: "no Done lane" };
  const done = lanes[doneAt];
  let card = null;
  for (let i = doneAt - 1; i >= 0 && !card; i--) card = lanes[i].querySelector("article[data-id]:not([data-done])");
  for (let i = doneAt + 1; i < lanes.length && !card; i++) card = lanes[i].querySelector("article[data-id]:not([data-done])");
  if (!card) return { error: "no open card" };
  card.scrollIntoView({ block: "nearest", inline: "nearest" });
  const c = card.getBoundingClientRect();
  // A grab point on the card that isn't a button, link or field.
  let grab = null;
  for (const fy of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    for (const fx of [0.62, 0.75, 0.5, 0.88]) {
      const x = c.left + c.width * fx, y = c.top + c.height * fy;
      const hit = document.elementFromPoint(x, y);
      if (hit && card.contains(hit) && !hit.closest("[data-act], input, textarea, a, button, [contenteditable='true']")) { grab = { x, y }; break; }
    }
    if (grab) break;
  }
  const d = done.getBoundingClientRect();
  const count = (l) => Number((l.querySelector("[data-lane-count]")?.textContent ?? l.getAttribute("aria-label") ?? "").match(/\d+/)?.[0] ?? NaN);
  return {
    id: card.dataset.id,
    title: card.getAttribute("aria-label"),
    from: card.closest("[data-lane]")?.getAttribute("data-lane"),
    to: done.getAttribute("data-lane"),
    grab,
    drop: { x: d.left + d.width / 2, y: Math.min(d.top + Math.max(140, d.height * 0.3), window.innerHeight - 120) },
    doneCount: count(done),
  };
});
if (plan.error || !plan.grab) {
  ok("board: a card to drag and a Done column to drop it in", false, plan.error ?? "no grab point on the card");
  await browser.close();
  process.exit(1);
}
ok("board: a card to drag and a Done column to drop it in", true, `"${plan.title}" from ${plan.from} to ${plan.to}`);

// Screencast: every painted frame, with its compositor timestamp.
const cdp = await ctx.newCDPSession(p);
const shots = [];
cdp.on("Page.screencastFrame", async (f) => {
  shots.push({ ts: f.metadata.timestamp * 1000, data: f.data });
  try { await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch {}
});

// Hover first, as a person would, so t = 0 is the press and not the arrival.
await p.mouse.move(plan.grab.x - 60, plan.grab.y + 30);
await p.mouse.move(plan.grab.x, plan.grab.y, { steps: 6 });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
await p.waitForTimeout(350);

// The gesture: press, a short lift, an eased carry, a brief settle over the
// column, release. Times are from the press.
const LIFT = 80, CARRY = 520, HOVER = 90;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const t0 = Date.now();
await p.mouse.down();
const at = (ms) => { const w = ms - (Date.now() - t0); return w > 0 ? p.waitForTimeout(w) : null; };
// Each move goes where the hand is at that moment by the clock, so a slow
// round trip makes the path coarser, never the gesture longer.
const since = () => Date.now() - t0;
for (let ms = since(); ms < LIFT; ms = since()) { const k = ms / LIFT; await p.mouse.move(plan.grab.x + k * 8, plan.grab.y - k * 6); await at(ms + 16); }
const sx = plan.grab.x + 8, sy = plan.grab.y - 6;
for (let ms = since() - LIFT; ; ms = since() - LIFT) {
  const k = ease(Math.min(1, ms / CARRY));
  // A slight arc, the way a hand carries a card.
  await p.mouse.move(sx + (plan.drop.x - sx) * k, sy + (plan.drop.y - sy) * k - Math.sin(Math.PI * k) * 36);
  if (k === 1) break;
  await at(LIFT + ms + 16);
}
await at(LIFT + CARRY + HOVER);
await p.mouse.move(plan.drop.x, plan.drop.y + 2);
const releaseMs = Date.now() - t0;
await p.mouse.up();
await at(SPAN + 200);
await cdp.send("Page.stopScreencast");
await p.waitForTimeout(200);

// Did it land, by drag, in Done?
const landed = await p.evaluate(({ id, to }) => {
  const lane = document.querySelector(`[data-board] [data-lane="${CSS.escape(to)}"]`);
  const node = document.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const count = lane ? Number((lane.querySelector("[data-lane-count]")?.textContent ?? lane.getAttribute("aria-label") ?? "").match(/\d+/)?.[0] ?? NaN) : null;
  return { inDone: Boolean(lane && node && lane.contains(node)) || Boolean(lane?.hasAttribute("data-collapsed")), count };
}, plan);
ok("drag: the card is in Done", landed.inDone);
ok("drag: the Done count went up one", landed.count === plan.doneCount + 1, `${plan.doneCount} then ${landed.count}`);
ok("capture: the compositor painted frames", shots.length > 5, `${shots.length} frames`);

// Lay the frames on the timeline: each slot shows the latest frame painted by
// then. Timestamps are wall-clock, the same clock as the press.
const pressTs = t0;
shots.sort((a, b) => a.ts - b.ts);
const slots = [];
for (let t = 0; t < SPAN; t += STEP) {
  const want = pressTs + t;
  let pick = 0;
  for (let i = 0; i < shots.length && shots[i].ts <= want; i++) pick = i;
  const file = path.join(frames, `f${String(slots.length).padStart(3, "0")}.jpg`);
  writeFileSync(file, Buffer.from(shots[pick].data, "base64"));
  slots.push({ t, file, pick, lagMs: Math.round(want - shots[pick].ts) });
}
const distinct = new Set(slots.map((s) => s.pick)).size;
ok("timeline: slots filled", slots.length === Math.ceil(SPAN / STEP), `${slots.length} slots, ${distinct} distinct frames, release at ${releaseMs} ms`);

// The mp4: one slot per frame at the slot rate, so it plays in real time.
const fps = 1000 / STEP;
const mp4 = path.join(out, "drag-moment.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(frames, "f%03d.jpg"),
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "slow", "-movflags", "+faststart", mp4]);
ok("mp4 written", existsSync(mp4) && statSync(mp4).size > 10000, mp4);

// The strip: whole frames, scaled, labelled with their time, laid out by the browser.
const cols = 5, cellW = 576, cellH = 324, gap = 16, pad = 32, label = 28;
const rows = Math.ceil(slots.length / cols);
const sheetW = pad * 2 + cols * cellW + (cols - 1) * gap;
const sheetH = pad * 2 + rows * (cellH + label) + (rows - 1) * gap;
const sheet = await ctx.newPage();
await sheet.setViewportSize({ width: sheetW, height: sheetH });
await sheet.route("http://strip.local/**", (route) => {
  const name = path.basename(new URL(route.request().url()).pathname);
  route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync(path.join(frames, name)) });
});
const releaseSlot = Math.round(releaseMs / STEP) * STEP;
await sheet.route("http://strip.local/", (route) => route.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><meta charset="utf-8">
<style>
  html,body{margin:0;background:#101012;color:#a1a1aa;font:500 13px/1 ui-sans-serif,system-ui,"Segoe UI",sans-serif}
  main{display:grid;grid-template-columns:repeat(${cols},${cellW}px);gap:${gap}px;padding:${pad}px}
  figure{margin:0}
  img{display:block;width:${cellW}px;height:${cellH}px;border-radius:6px;outline:1px solid #26262b}
  figcaption{height:${label}px;display:flex;align-items:end;gap:8px;font-variant-numeric:tabular-nums}
  b{color:#e4e4e7;font-weight:600}
</style>
<main>${slots.map((s) => `<figure><img src="http://strip.local/${path.basename(s.file)}"><figcaption><b>${s.t} ms</b>${s.t === 0 ? "press" : s.t === releaseSlot ? "release" : ""}</figcaption></figure>`).join("")}</main>` }));
await sheet.goto("http://strip.local/");
await sheet.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
const strip = path.join(out, "drag-moment-strip.png");
await sheet.screenshot({ path: strip, fullPage: true });
await sheet.close();
ok("strip written", existsSync(strip), strip);

writeFileSync(path.join(out, "drag-moment.json"), JSON.stringify({
  base, theme, viewport: `${W}x${H}`, stepMs: STEP, spanMs: SPAN, releaseMs, card: plan.title, from: plan.from, to: plan.to,
  doneCount: [plan.doneCount, landed.count], paintedFrames: shots.length, slots: slots.map(({ t, lagMs }) => ({ t, lagMs })),
}, null, 2));

// Put the board back: the receipt's Undo, or the keyboard.
const undo = p.getByRole("button", { name: "Undo" });
if (await undo.count()) await undo.first().click(); else await p.keyboard.press("Control+z");
await p.waitForTimeout(800);
const back = await p.evaluate(({ id, to }) => {
  const lane = document.querySelector(`[data-board] [data-lane="${CSS.escape(to)}"]`);
  const node = document.querySelector(`[data-id="${CSS.escape(id)}"]`);
  return Boolean(node && lane && !lane.contains(node));
}, plan);
ok("undo: the card is back where it was", back);

ok("console is clean", errs.length === 0, errs.slice(0, 4).join(" || "));
await browser.close();

if (!keep && existsSync(strip) && existsSync(mp4)) rmSync(frames, { recursive: true, force: true });
console.log(fails ? `${fails} failing` : "all green");
process.exit(fails ? 1 : 0);
