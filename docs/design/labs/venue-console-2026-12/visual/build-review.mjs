// Build the review page for the visual push: every treatment's frames beside
// its blind scores, in one self-contained file.
//
//   node visual/build-review.mjs
//
// Reads visual/review.json (names, theses, scores, what the judges said, the
// art director's decision) and the frames in visual/shots/, packs each frame
// to a WebP data URI with the browser Playwright already provides, and writes
// visual/review.html. A published page may load nothing from another host
// except the Geist stylesheets, so the frames travel inside the file.
import { chromium } from "@playwright/test";
import { readFile, writeFile, rm, stat } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "shots");
const data = JSON.parse(await readFile(path.join(HERE, "review.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VIEWS = [
  { id: "home", label: "Home", frames: [{ file: "home--1440x900", width: 1200 }] },
  { id: "give", label: "Giving a plan", frames: [{ file: "give--1440x900", width: 1200 }] },
  { id: "plan", label: "One plan open", frames: [{ file: "plan--1440x900", width: 1200 }] },
  { id: "insights", label: "Insights", frames: [{ file: "insights--1440x900", width: 1200 }] },
  { id: "phone", label: "On a phone", frames: [{ file: "home--390x844", width: 390 }, { file: "plan--390x844", width: 390 }] },
];

/* One browser at a time on this machine: the same lock the shoot script takes. */
const LOCK = path.join(HERE, ".shoot.lock");
for (const began = Date.now(); ;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - (await stat(LOCK)).mtimeMs > 240000) { await rm(LOCK, { recursive: true, force: true }); continue; } } catch { continue; }
    if (Date.now() - began > 600000) { console.error("gave up waiting for the lock"); process.exit(3); }
    await sleep(1500);
  }
}

const frames = {};
const missing = [];
try {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("about:blank");
  for (const c of data.candidates) for (const view of VIEWS) for (const f of view.frames) {
    const name = `${c.key}-${f.file}`;
    let buffer;
    try { buffer = await readFile(path.join(SHOTS, `${name}.png`)); } catch { missing.push(name); continue; }
    frames[name] = await page.evaluate(async ([source, target]) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const scale = Math.min(1, target / image.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", 0.84);
    }, [`data:image/png;base64,${buffer.toString("base64")}`, f.width]);
  }
  await browser.close();
} finally { await rm(LOCK, { recursive: true, force: true }); }

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = (n) => (typeof n === "number" ? n.toFixed(1) : "·");
/* A look can carry its own tag (the control, last round's best); the recommended base carries the decision's tag. */
const tagsFor = (c, gap) => (c.control || c.tag ? `${gap}<span class="tag">${esc(c.tag ?? "the build you saw")}</span>` : "") + (c.key === data.decision?.base ? `${gap}<span class="tag tag--pick">${esc(data.decision.tag ?? "chosen as the base")}</span>` : "");
const tone = (n) => (typeof n !== "number" ? "none" : n >= 9 ? "top" : n >= 8 ? "high" : n >= 7 ? "mid" : "low");

const ranked = data.candidates.slice().sort((a, b) => (b.mean ?? 0) - (a.mean ?? 0));
const board = `
<table class="board">
  <thead><tr><th scope="col" class="board__who">Look</th><th scope="col" class="board__sum">Average</th><th scope="col" class="board__sum">Lowest</th>${data.lenses.map((l) => `<th scope="col">${esc(l.title)}</th>`).join("")}</tr></thead>
  <tbody>
  ${ranked.map((c, i) => `<tr${c.control ? ' class="is-control"' : ""}${c.key === data.decision?.base ? ' data-base="true"' : ""}>
    <th scope="row" class="board__who"><span class="board__rank">${i + 1}</span><a href="#${c.key}">${esc(c.name)}</a>${tagsFor(c, "")}</th>
    <td class="board__sum" data-tone="${tone(c.mean)}">${fmt(c.mean)}</td><td class="board__sum" data-tone="${tone(c.min)}">${fmt(c.min)}</td>
    ${data.lenses.map((l) => `<td data-tone="${tone(c.scores?.[l.id])}">${fmt(c.scores?.[l.id])}</td>`).join("")}
  </tr>`).join("")}
  </tbody>
</table>`;

const section = (c, i) => `
<section class="look${c.control ? " look--control" : ""}" id="${c.key}" aria-labelledby="${c.key}-h">
  <header class="look__head">
    <p class="look__rank">${String(i + 1).padStart(2, "0")}</p>
    <div>
      <h2 id="${c.key}-h">${esc(c.name)}${tagsFor(c, " ")}</h2>
      <p class="look__thesis">${esc(c.thesis)}</p>
    </div>
    <dl class="look__score"><div><dt>Average</dt><dd data-tone="${tone(c.mean)}">${fmt(c.mean)}</dd></div><div><dt>Lowest</dt><dd data-tone="${tone(c.min)}">${fmt(c.min)}</dd></div></dl>
  </header>
  <div class="viewer" data-viewer>
    <div class="tabs" role="tablist" aria-label="${esc(c.name)} screens">
      ${VIEWS.map((v, n) => `<button type="button" role="tab" id="${c.key}-tab-${v.id}" aria-controls="${c.key}-pane-${v.id}" aria-selected="${n === 0}" tabindex="${n === 0 ? 0 : -1}">${esc(v.label)}</button>`).join("")}
    </div>
    ${VIEWS.map((v, n) => `<div class="pane${v.id === "phone" ? " pane--phone" : ""}" role="tabpanel" id="${c.key}-pane-${v.id}" aria-labelledby="${c.key}-tab-${v.id}"${n === 0 ? "" : " hidden"}>
      ${v.frames.map((f) => {
        const name = `${c.key}-${f.file}`;
        return frames[name]
          ? `<button type="button" class="shot" data-zoom="${name}" aria-label="Open ${esc(c.name)}, ${esc(v.label)}, at full size"><img alt="${esc(c.name)}: ${esc(v.label)}" loading="lazy" data-frame="${name}"></button>`
          : `<p class="shot shot--missing">This frame was not captured.</p>`;
      }).join("")}
    </div>`).join("")}
  </div>
  <div class="notes">
    <div><h3>What the judges liked</h3><ul>${(c.strengths ?? []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>
    <div><h3>What holds it back</h3><ul>${(c.weaknesses ?? []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>
  </div>
  ${c.bestIdea ? `<p class="idea"><span>Best idea</span>${esc(c.bestIdea)}</p>` : ""}
</section>`;

const decision = data.decision ? `
<section class="decision" aria-labelledby="decision-h">
  <p class="kicker">${esc(data.decision.kicker ?? "What gets built next")}</p>
  <h2 id="decision-h">${esc(data.decision.headline)}</h2>
  <p class="lead">${esc(data.decision.why)}</p>
  ${data.decision.grafts?.length ? `<h3>Carried over from the others</h3><ul class="grafts">${data.decision.grafts.map((g) => `<li><span>${esc(g.from)}</span>${esc(g.idea)}</li>`).join("")}</ul>` : ""}
  ${data.decision.next ? `<p class="next">${esc(data.decision.next)}</p>` : ""}
</section>` : "";

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(data.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap">
<style>
  :root {
    --ink: #14132b; --ink-2: #4a4866; --ink-3: #7a7894; --line: #e3e1ee; --ground: #f7f6fb; --paper: #ffffff;
    --indigo: #4f46e5; --indigo-deep: #312e81; --indigo-wash: #eef0ff;
    --top: #0f766e; --top-wash: #d9f4ee; --high: #3730a3; --high-wash: #e4e6ff; --mid: #92400e; --mid-wash: #fdf0d5; --low: #9f1239; --low-wash: #fde4ea;
    --sans: "Geist", ui-sans-serif, system-ui, sans-serif; --mono: "Geist Mono", ui-monospace, monospace;
    --ease: cubic-bezier(.2,.8,.2,1);
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 400 16px/1.55 var(--sans); -webkit-font-smoothing: antialiased; }
  ::selection { background: var(--indigo); color: #fff; }
  .wrap { max-width: 1240px; margin: 0 auto; padding: 0 28px; }
  .kicker { font: 500 12px/1 var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--indigo); margin: 0 0 18px; }
  .hero { padding: 72px 0 36px; }
  h1 { font: 600 clamp(36px, 5.4vw, 68px)/1.02 var(--sans); letter-spacing: -.035em; margin: 0 0 22px; max-width: 16ch; }
  .lead { font-size: 19px; line-height: 1.5; color: var(--ink-2); max-width: 64ch; margin: 0 0 14px; }
  .how { font-size: 15px; color: var(--ink-3); max-width: 70ch; margin: 0; }
  h2 { font: 600 30px/1.1 var(--sans); letter-spacing: -.025em; margin: 0; }
  h3 { font: 600 13px/1.2 var(--sans); letter-spacing: 0; margin: 0 0 10px; color: var(--ink); }
  a { color: inherit; text-decoration-color: var(--line); text-underline-offset: 3px; }
  a:hover { text-decoration-color: var(--indigo); }
  :focus-visible { outline: 2px solid var(--indigo); outline-offset: 3px; border-radius: 6px; }

  .tag { display: inline-block; vertical-align: middle; margin-left: 10px; padding: 4px 9px; border-radius: 999px; background: var(--line); color: var(--ink-2); font: 500 11px/1 var(--mono); letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; }
  .tag--pick { background: var(--indigo); color: #fff; }

  .boardwrap { overflow-x: auto; background: var(--paper); border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 1px 0 #fff inset, 0 18px 40px -28px rgba(49,46,129,.35); }
  .board { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; min-width: 760px; }
  .board th, .board td { padding: 15px 14px; text-align: right; border-bottom: 1px solid var(--line); white-space: nowrap; }
  .board thead th, .board thead th.board__who { font: 500 11px/1.35 var(--mono); letter-spacing: .08em; text-transform: uppercase; color: var(--ink-3); white-space: normal; vertical-align: bottom; max-width: 120px; }
  .board thead th.board__who { max-width: none; }
  .board .board__sum + td:not(.board__sum), .board thead .board__sum + th:not(.board__sum) { border-left: 1px solid var(--line); }
  .board td.board__sum { font: 600 18px/1 var(--mono); }
  .board tbody tr:last-child th, .board tbody tr:last-child td { border-bottom: 0; }
  .board .board__who { text-align: left; padding-left: 22px; font-weight: 600; font-size: 16px; }
  .board__rank { display: inline-block; width: 26px; font: 500 12px/1 var(--mono); color: var(--ink-3); }
  .board td { font: 500 16px/1 var(--mono); }
  .board .board__sum { font-weight: 500; background: #fbfaff; }
  .board tr.is-control .board__who a { color: var(--ink-2); font-weight: 500; }
  [data-tone="top"] { color: var(--top); } [data-tone="high"] { color: var(--high); } [data-tone="mid"] { color: var(--mid); } [data-tone="low"] { color: var(--low); } [data-tone="none"] { color: var(--ink-3); }
  .scale { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 16px 2px 0; font-size: 13px; color: var(--ink-3); }
  .scale b { font: 500 13px/1 var(--mono); }

  .look { padding: 64px 0 8px; }
  .look__head { display: grid; grid-template-columns: auto 1fr auto; gap: 22px; align-items: start; margin-bottom: 26px; }
  .look__rank { font: 500 13px/1 var(--mono); color: var(--ink-3); margin: 9px 0 0; letter-spacing: .08em; }
  .look__thesis { margin: 10px 0 0; color: var(--ink-2); max-width: 68ch; font-size: 17px; }
  .look__score { display: flex; gap: 22px; margin: 0; }
  .look__score dt { font: 500 11px/1 var(--mono); letter-spacing: .08em; text-transform: uppercase; color: var(--ink-3); margin-bottom: 8px; }
  .look__score dd { margin: 0; font: 600 34px/1 var(--sans); letter-spacing: -.03em; font-variant-numeric: tabular-nums; }

  .tabs { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: #eceaf5; border-radius: 12px; margin-bottom: 16px; }
  .tabs button { appearance: none; border: 0; background: transparent; color: var(--ink-2); font: 500 14px/1 var(--sans); padding: 10px 14px; border-radius: 9px; cursor: pointer; transition: background .18s var(--ease), color .18s var(--ease), box-shadow .18s var(--ease); }
  .tabs button:hover { color: var(--ink); }
  .tabs button[aria-selected="true"] { background: var(--paper); color: var(--ink); box-shadow: 0 1px 2px rgba(20,19,43,.12), 0 6px 14px -8px rgba(49,46,129,.4); }
  .pane { display: block; }
  .pane[hidden] { display: none; }
  .pane--phone { display: flex; flex-wrap: wrap; gap: 28px; justify-content: center; padding: 28px; background: #eceaf5; border-radius: 18px; }
  .pane--phone[hidden] { display: none; }
  .shot { appearance: none; display: block; width: 100%; padding: 0; border: 1px solid #d9d6e8; border-radius: 14px; overflow: hidden; background: var(--paper); cursor: zoom-in; box-shadow: 0 30px 60px -36px rgba(49,46,129,.45), 0 2px 6px rgba(20,19,43,.06); transition: transform .32s var(--ease), box-shadow .32s var(--ease); }
  .shot:hover { transform: translateY(-2px); box-shadow: 0 38px 70px -36px rgba(49,46,129,.55), 0 2px 6px rgba(20,19,43,.08); }
  .shot img { display: block; width: 100%; height: auto; }
  .pane--phone .shot { width: min(100%, 320px); border-radius: 28px; border-width: 6px; border-color: #14132b; }
  .shot--missing { padding: 60px 20px; text-align: center; color: var(--ink-3); cursor: default; }

  .notes { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 26px; }
  .notes ul { margin: 0; padding: 0; list-style: none; }
  .notes li { position: relative; padding: 9px 0 9px 20px; border-top: 1px solid var(--line); color: var(--ink-2); font-size: 15px; }
  .notes li::before { content: ""; position: absolute; left: 2px; top: 19px; width: 7px; height: 7px; border-radius: 50%; background: var(--top); }
  .notes div + div li::before { background: var(--low); }
  .idea { margin: 22px 0 0; padding: 16px 20px; background: var(--indigo-wash); border-radius: 12px; color: var(--indigo-deep); font-size: 15px; }
  .idea span { display: block; font: 500 11px/1 var(--mono); letter-spacing: .08em; text-transform: uppercase; margin-bottom: 8px; color: var(--indigo); }
  .look--control .shot { box-shadow: none; }

  .decision { margin: 72px 0 0; padding: 44px 44px 40px; border-radius: 24px; color: #fff; background: radial-gradient(120% 140% at 0% 0%, #5b53f0 0%, #3b33c4 42%, #231f6b 100%); box-shadow: 0 40px 80px -40px rgba(49,46,129,.7); }
  .decision .kicker { color: #c9c6ff; }
  .decision h2 { font-size: clamp(28px, 3.6vw, 44px); max-width: 22ch; margin-bottom: 16px; }
  .decision .lead { color: #e4e2ff; }
  .decision h3 { color: #c9c6ff; margin-top: 28px; font: 500 11px/1 var(--mono); letter-spacing: .08em; text-transform: uppercase; }
  .grafts { list-style: none; padding: 0; margin: 12px 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
  .grafts li { padding: 14px 16px; border-radius: 12px; background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); font-size: 15px; color: #f1f0ff; }
  .grafts span { display: block; font-weight: 600; color: #fff; margin-bottom: 4px; }
  .next { margin: 26px 0 0; color: #e4e2ff; max-width: 70ch; }

  footer { padding: 44px 0 72px; color: var(--ink-3); font-size: 13px; }

  .zoom { position: fixed; inset: 0; z-index: 10; display: none; background: rgba(20,19,43,.86); overflow: auto; padding: 28px; cursor: zoom-out; }
  .zoom[data-open="true"] { display: block; }
  .zoom img { display: block; margin: 0 auto; max-width: none; border-radius: 10px; }
  .zoom button { position: fixed; top: 18px; right: 22px; appearance: none; border: 0; border-radius: 999px; padding: 10px 16px; background: #fff; color: var(--ink); font: 500 14px/1 var(--sans); cursor: pointer; }

  @media (max-width: 760px) {
    .wrap { padding: 0 18px; }
    .hero { padding: 44px 0 26px; }
    .look__head { grid-template-columns: 1fr; gap: 12px; }
    .look__rank { margin: 0; }
    .notes { grid-template-columns: 1fr; }
    .decision { padding: 30px 22px; border-radius: 18px; }
    .tabs button { padding: 12px 12px; }
    .zoom { padding: 12px; }
    .zoom img { max-width: 100%; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; scroll-behavior: auto !important; } }
</style>
</head>
<body>
<main class="wrap">
  <header class="hero">
    <p class="kicker">${esc(data.kicker)}</p>
    <h1>${esc(data.headline)}</h1>
    <p class="lead">${esc(data.lead)}</p>
    <p class="how">${esc(data.how)}</p>
  </header>
  <div class="boardwrap">${board}</div>
  <p class="scale"><span><b data-tone="top">9 and up</b> among the best shipping today</span><span><b data-tone="high">8 to 8.9</b> strong and distinctive</span><span><b data-tone="mid">7 to 7.9</b> competent</span><span><b data-tone="low">under 7</b> forgettable or weak</span></p>
  ${decision}
  ${ranked.map(section).join("")}
  <footer>${esc(data.foot)}</footer>
</main>
<div class="zoom" data-zoomhost role="dialog" aria-modal="true" aria-label="Frame at full size"><button type="button" data-close>Close</button><img alt=""></div>
<script id="frames" type="application/json">${JSON.stringify(frames)}</script>
<script>
(function () {
  var FRAMES = JSON.parse(document.getElementById("frames").textContent);
  document.querySelectorAll("img[data-frame]").forEach(function (img) { img.src = FRAMES[img.dataset.frame]; });

  document.querySelectorAll("[data-viewer]").forEach(function (viewer) {
    var tabs = Array.prototype.slice.call(viewer.querySelectorAll('[role="tab"]'));
    function pick(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { pick(tab, false); });
      tab.addEventListener("keydown", function (e) {
        var next = e.key === "ArrowRight" ? tabs[(i + 1) % tabs.length] : e.key === "ArrowLeft" ? tabs[(i - 1 + tabs.length) % tabs.length] : e.key === "Home" ? tabs[0] : e.key === "End" ? tabs[tabs.length - 1] : null;
        if (next) { e.preventDefault(); pick(next, true); }
      });
    });
  });

  var host = document.querySelector("[data-zoomhost]"), big = host.querySelector("img"), last = null;
  function close() { host.dataset.open = "false"; big.removeAttribute("src"); if (last) last.focus(); }
  document.querySelectorAll("[data-zoom]").forEach(function (button) {
    button.addEventListener("click", function () {
      last = button;
      big.src = FRAMES[button.dataset.zoom];
      big.alt = button.querySelector("img").alt;
      host.dataset.open = "true";
      host.scrollTop = 0;
      host.querySelector("[data-close]").focus();
    });
  });
  host.addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && host.dataset.open === "true") close(); });
})();
</script>
</body>
</html>
`;

await writeFile(path.join(HERE, "review.html"), html, "utf8");
const kb = Math.round(Buffer.byteLength(html) / 1024);
console.log(`review.html written: ${Object.keys(frames).length} frames, ${kb} KB`);
if (missing.length) console.log(`missing frames (${missing.length}):\n  ` + missing.join("\n  "));
