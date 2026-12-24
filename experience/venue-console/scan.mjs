/* node scan.mjs [file.html]   The measured half of SCORECARD.md. Prints a table and writes dist/scan.json. */
import { createRequire } from "node:module"; import { existsSync, readFileSync, writeFileSync } from "node:fs"; import { createServer } from "node:http"; import { dirname, join, resolve } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)); const mods = [resolve(here, "../../node_modules"), resolve(here, "../../../../../app/node_modules")].find((p) => existsSync(join(p, "react")));
const { chromium } = createRequire(pathToFileURL(join(mods, "@playwright/test/package.json")))("@playwright/test");
const html = readFileSync(process.argv[2] ?? join(here, "dist/index.html")); const srv = createServer((q, r) => { r.writeHead(q.url.startsWith("/favicon") ? 204 : 200, { "content-type": "text/html" }); r.end(html); }); await new Promise((ok) => srv.listen(0, "127.0.0.1", ok)); const base = `http://127.0.0.1:${srv.address().port}/`;
const VIEWS = ["", "?as=home", "?as=couples", "?as=couples-c30", "?as=give", "?as=rooms", "?as=room-rounds", "?as=preview", "?as=preview-number-c36", "?as=couples-number", "?as=seal", "?as=team", "?as=team-dara"];
const b = await chromium.launch(); const out = { contrast: [], hit: [], cut: [], sideways: [], types: [], errors: [], still: [] };
const look = () => {
  const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d", { willReadFrequently: true });
  const over = (list) => { x.clearRect(0, 0, 1, 1); for (const v of list) { x.fillStyle = v; x.fillRect(0, 0, 1, 1); } return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const lum = (p) => { const [r, g, bl] = p.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && +s.opacity > 0.05 && !e.closest(".sr,.skip,[hidden]"); };
  const name = (e) => `${e.tagName.toLowerCase()}${typeof e.className === "string" && e.className ? "." + e.className.split(" ")[0] : ""} "${(e.innerText || e.getAttribute("aria-label") || "").trim().slice(0, 28)}"`;
  const contrast = [], hit = [], cut = [], types = new Set();
  const top = document.querySelector("[role=dialog]") ?? document.body;
  for (const e of top.querySelectorAll("*")) {
    if (e.closest("svg") || !seen(e)) continue; const s = getComputedStyle(e);
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own) {
      if (!e.closest(".env")) types.add(s.fontSize); const bg = []; let fade = 1; for (let p = e; p; p = p.parentElement) { const q = getComputedStyle(p); bg.unshift(q.backgroundColor); fade *= +q.opacity; } bg.unshift("#000");
      const B = over(bg), F0 = over([...bg, s.color]), F = F0.map((v, i) => B[i] + (v - B[i]) * fade); const [hi, lo] = [lum(F), lum(B)].sort((m, n) => n - m); const k = (hi + 0.05) / (lo + 0.05);
      if (k < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5) && !e.closest(":disabled,[aria-disabled=true],.env")) contrast.push(`${k.toFixed(1)} ${name(e)}`);
      if (e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(s.overflowX)) cut.push(name(e));
    }
    if (innerWidth < 500 && e.matches("button,a[href],select,input:not([type=file])")) { const r = e.getBoundingClientRect(); if (e.matches("tr .name")) continue; const dense = e.matches("[data-day]"); const need = dense ? 24 : 44; if (Math.min(r.width, r.height) < need - 0.5) hit.push(`${Math.round(r.width)}x${Math.round(r.height)} ${name(e)}`); }
  }
  return { contrast, hit, cut, types: types.size, list: [...types].sort().join(" "), sideways: document.documentElement.scrollWidth > innerWidth + 1 };
};
const q = VIEWS.flatMap((v) => [[1920, 1080, ""], [1366, 768, ""], [390, 844, ""], [1920, 1080, "&light"], [390, 844, "&light"]].map((s) => [v, ...s])).filter(([v, , , l]) => v || !l);
await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const [v, w, h, l] = q.shift(); const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" }); const p = await c.newPage(); const at = `${v || "sign-in"} ${w}${l ? " light" : ""}`; p.on("pageerror", (e) => out.errors.push(`${at}: ${e.message}`)); p.on("console", (m) => m.type() === "error" && out.errors.push(`${at}: ${m.text()}`)); await p.goto(base + v + l); await p.waitForTimeout(500); const r = await p.evaluate(look); for (const k of ["contrast", "hit", "cut"]) for (const x of new Set(r[k])) out[k].push(`${at}: ${x}`); if (r.sideways) out.sideways.push(at); if (r.types > 7) out.types.push(`${at}: ${r.types}, ${r.list}`); if (await p.evaluate(() => document.getAnimations().some((a) => a.playState === "running" && a.effect.getComputedTiming().duration > 1))) out.still.push(at); await c.close(); } }));
// Speed, on its own so nothing else is running.
const c = await b.newContext({ viewport: { width: 1920, height: 1080 } }); const p = await c.newPage(); p.setDefaultTimeout(4000); const speed = {};
await p.addInitScript(() => { window.__f = []; let t = 0; const f = (n) => { if (window.__on) { if (t) window.__f.push(n - t); t = n; } else t = 0; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const frames = async (f) => { await p.evaluate(() => { window.__f = []; window.__on = true; }); await f(); return p.evaluate(() => { window.__on = false; const a = window.__f.sort((m, n) => m - n); return +a[Math.floor(a.length * 0.95)].toFixed(1); }); };
await p.goto(base + "?as=room-rounds"); await p.waitForTimeout(900); const t = await p.locator(".ed-stage .table").nth(6).boundingBox(); await p.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await p.mouse.down();
speed.drag = await frames(async () => { for (let i = 0; i < 60; i++) { await p.mouse.move(t.x + t.width / 2 + i * 3, t.y + t.height / 2 + Math.sin(i / 6) * 60); } }); await p.mouse.up();
await p.evaluate(() => localStorage.clear()); await p.goto(base + "?as=room-longs"); await p.waitForTimeout(600); speed.slide = await frames(async () => { await p.focus("#gs"); for (let i = 0; i < 30; i++) await p.keyboard.press("ArrowLeft"); });
await p.waitForTimeout(300); const paint = async (sel) => p.evaluate((s) => new Promise((ok) => { const e = [...document.querySelectorAll(s)].at(0); const n = performance.now(); e.click(); requestAnimationFrame(() => requestAnimationFrame(() => ok(Math.round(performance.now() - n)))); }), sel);
speed.press = {}; for (const i of [1, 2, 3, 4, 5]) { speed.press[i] = await paint(`.rail li:nth-child(${i}) button`); await p.waitForTimeout(700); } await p.click(".rail li:nth-child(1) button"); await p.waitForTimeout(800); speed.press.tool = await paint(".tools button:nth-child(3)");
await b.close(); srv.close(); out.speed = speed; writeFileSync(join(here, "dist/scan.json"), JSON.stringify(out, null, 1));
for (const k of ["contrast", "hit", "cut", "sideways", "types", "errors", "still"]) { const g = {}; for (const x of out[k]) { const i = x.indexOf(": "); const key = i > 0 ? x.slice(i + 2) : x; (g[key] ??= []).push(x.slice(0, i)); } console.log(`${k}: ${out[k].length ? out[k].length : "pass"}`); for (const [m, at] of Object.entries(g).slice(0, 14)) console.log(`   ${m}   (${at.length}) ${at[0]}`); }
console.log("speed", JSON.stringify(speed));
