// Build the founder's comparison page for the four gift directions, in one
// self-contained file: gift/review.html.
//
//   node gift/build-review.mjs
//
// Reads gift/review.json (the words, the scores, the recommendation, the
// questions) and the frames in gift/shots/. Every frame is repacked to WebP
// with the browser Playwright already provides, and the two Geist faces are
// inlined from ../fonts, so the page loads nothing from anywhere when it is
// published alone.
import { chromium } from "@playwright/test";
import { readFile, writeFile, rm, stat } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "shots");
const FONTS = path.join(HERE, "..", "fonts");
const data = JSON.parse(await readFile(path.join(HERE, "review.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SEQ = 12;

/* What to pack, and how wide. Desk frames are kept wide enough to read in the
   full-size view; the flipbooks are smaller because they play in a column. */
const jobs = [];
for (const d of data.directions) {
  for (const f of data.frames) {
    const width = f.kind === "desk" ? 1200 : f.kind === "mail" ? 600 : 390;
    jobs.push({ id: `${d.key}-${f.id}`, file: `${d.key}-${f.file}.png`, width, quality: 0.82 });
  }
  for (const m of data.moments) {
    for (let i = 1; i <= SEQ; i++) {
      const n = String(i).padStart(2, "0");
      jobs.push({ id: `${d.key}-${m.id}-${n}`, file: `${d.key}-${m.id}-seq-${n}.png`, width: m.kind === "desk" ? 720 : 390, quality: 0.74 });
    }
  }
}

/* One browser at a time on this machine: the same lock the shoot scripts take. */
const LOCK = path.join(HERE, ".shoot.lock");
for (const began = Date.now(); ;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - (await stat(LOCK)).mtimeMs > 360000) { await rm(LOCK, { recursive: true, force: true }); continue; } } catch { continue; }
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
  for (const job of jobs) {
    let buffer;
    try { buffer = await readFile(path.join(SHOTS, job.file)); } catch { missing.push(job.file); continue; }
    frames[job.id] = await page.evaluate(async ([source, target, quality]) => {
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
      return canvas.toDataURL("image/webp", quality);
    }, [`data:image/png;base64,${buffer.toString("base64")}`, job.width, job.quality]);
  }
  await browser.close();
} finally { await rm(LOCK, { recursive: true, force: true }); }

if (missing.length) { console.error(`missing frames (${missing.length}):\n  ` + missing.join("\n  ")); process.exit(1); }

const font = async (file) => `data:font/woff2;base64,${(await readFile(path.join(FONTS, file))).toString("base64")}`;
const geist = await font("Geist.woff2");
const geistMono = await font("GeistMono.woff2");

/* Typographer's quotes and apostrophes in every sentence, then HTML escaping. */
const typo = (s) => String(s ?? "").replace(/"([^"]*)"/g, "“$1”").replace(/(\w)'(\w)/g, "$1’$2").replace(/'/g, "’");
const esc = (s) => typo(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = (n) => n.toFixed(1);
const lowestLens = (d) => data.lenses.reduce((lo, l) => (d.scores[l.id] < d.scores[lo.id] ? l : lo), data.lenses[0]);
const pick = data.directions.find((d) => d.pick);

const overview = `
<ol class="board" aria-label="The four directions at a glance">
  ${data.directions.map((d) => `<li class="board__item${d.pick ? " is-pick" : ""}">
    <a href="#dir-${d.key}" class="board__link">
      <span class="lab">Direction ${d.letter}${d.pick ? ` · <span class="pickword">Recommended</span>` : ""}</span>
      <span class="board__name">${esc(d.name)}</span>
      <span class="board__nums"><span class="board__mean">${fmt(d.mean)}</span><span class="board__unit"><span class="lab">Mean</span><span class="lab">Lowest ${fmt(d.min)}</span></span></span>
    </a>
  </li>`).join("")}
</ol>`;

const lensBars = (d) => {
  const lo = lowestLens(d);
  return `<dl class="lenses">
    ${data.lenses.map((l) => {
      const v = d.scores[l.id];
      const isLow = l.id === lo.id;
      return `<div class="lens${isLow ? " is-low" : ""}">
        <dt>${esc(l.title)}${isLow ? ` <span class="lab lab--low">Lowest</span>` : ""}</dt>
        <dd><span class="lens__track" aria-hidden="true"><span class="lens__fill" style="width:${v * 10}%"></span></span><span class="lens__num">${fmt(v)}</span></dd>
      </div>`;
    }).join("")}
  </dl>`;
};

const frameGrid = (d) => `<div class="frames">
  ${data.frames.map((f) => `<figure class="frame frame--${f.kind}">
    <button type="button" class="shot" data-zoom="${d.key}-${f.id}" aria-label="${esc(d.name)}, ${esc(f.label)}: open at full size">
      <img alt="${esc(d.name)}: ${esc(f.label)}" data-frame="${d.key}-${f.id}" decoding="async">
    </button>
    <figcaption><span class="lab">${esc(f.label)}</span><span class="cap">${esc(f.note)}</span></figcaption>
  </figure>`).join("")}
</div>`;

const flipbook = (d, m) => {
  const ids = Array.from({ length: SEQ }, (_, i) => `${d.key}-${m.id}-${String(i + 1).padStart(2, "0")}`);
  return `<figure class="flip flip--${m.kind}" data-flip data-state="still" aria-labelledby="${d.key}-${m.id}-cap">
    <div class="flip__stage">
      <div class="flip__strip">${ids.map((id, i) => `<img alt="" data-frame="${id}" decoding="async"${i ? ' aria-hidden="true"' : ""}>`).join("")}</div>
    </div>
    <div class="flip__sheet" aria-hidden="true">${ids.map((id) => `<img alt="" data-frame="${id}" decoding="async">`).join("")}</div>
    <figcaption id="${d.key}-${m.id}-cap">
      <span class="flip__words"><span class="lab">${esc(m.label)}</span><span class="cap">${esc(m.note)}</span></span>
      <span class="flip__ctl">
        <span class="flip__count lab" aria-hidden="true"><span data-count>01</span> / 12</span>
        <button type="button" class="btn" data-toggle aria-label="Play ${esc(m.label.toLowerCase())}, ${esc(d.name.toLowerCase())}"><svg class="ico ico--play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z"/></svg><svg class="ico ico--pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3.5h2.5v9H4.5zM9 3.5h2.5v9H9z"/></svg><span data-word>Play</span></button>
      </span>
    </figcaption>
  </figure>`;
};

const direction = (d) => `
<section class="dir${d.pick ? " dir--pick" : ""}" id="dir-${d.key}" aria-labelledby="dir-${d.key}-h">
  <div class="wrap">
    <header class="dir__head">
      <div class="dir__words">
        <p class="kicker">Direction ${d.letter}${d.pick ? ` · <span class="pickword">Recommended base</span>` : ""}</p>
        <h2 id="dir-${d.key}-h" class="h64">${esc(d.name)}</h2>
        <p class="thesis">${esc(d.thesis)}</p>
      </div>
      <div class="dir__score">
        <div class="score">
          <p class="score__big"><span class="score__mean">${fmt(d.mean)}</span><span class="lab">Mean of six lenses</span></p>
          <p class="score__low"><span class="score__min">${fmt(d.min)}</span><span class="lab">Lowest lens</span></p>
        </div>
        ${lensBars(d)}
      </div>
    </header>
    <h3 class="sub">Key frames</h3>
    ${frameGrid(d)}
    <h3 class="sub">Three moments</h3>
    <p class="subnote">Each moment as twelve stills, played as a loop.</p>
    <div class="flips">${data.moments.map((m) => flipbook(d, m)).join("")}</div>
  </div>
</section>`;

const rec = data.recommendation;
const graftGroups = [...new Set(rec.grafts.map((g) => g.from))].map((from) => ({ from, items: rec.grafts.filter((g) => g.from === from) }));

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${esc(data.title)}</title>
<style>
@font-face { font-family: "Geist"; src: url("${geist}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url("${geistMono}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }
:root {
  --bg: #111111; --canvas: #0f0f10; --raised: #161618; --raised2: #1d1d20;
  --fg: #ffffff; --fg2: rgba(255, 255, 255, 0.72); --fg3: rgba(255, 255, 255, 0.6);
  --rule: rgba(255, 255, 255, 0.16); --rule2: rgba(255, 255, 255, 0.36); --wash: rgba(255, 255, 255, 0.06); --fill: rgba(255, 255, 255, 0.08);
  --indigo: #4f46e5; --acc: #6f68ee; --acc-ring: #6366f1; --flight: #f59e0b;
  --sans: "Geist", ui-sans-serif, system-ui, sans-serif; --mono: "Geist Mono", ui-monospace, monospace;
  --ease: cubic-bezier(0.23, 1, 0.32, 1); --travel: cubic-bezier(0.77, 0, 0.175, 1);
  --m: 72px;
}
* { box-sizing: border-box; }
html { background: var(--bg); }
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--sans); font-weight: 400; font-size: 16px; line-height: 24px; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
::selection { background: var(--indigo); color: var(--fg); }
img { display: block; max-width: 100%; }
a { color: inherit; }
:focus-visible { outline: 2px solid var(--acc); outline-offset: 4px; border-radius: 4px; }
.wrap { max-width: 1440px; margin: 0 auto; padding: 0 var(--m); }
.lab, .kicker { font-family: var(--mono); font-weight: 400; font-size: 11px; line-height: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); }
.kicker { font-size: 15px; line-height: 20px; margin: 0 0 24px; }
.pickword { color: var(--acc); }
.h64 { font-weight: 600; font-size: 64px; line-height: 64px; letter-spacing: -0.04em; margin: 0; text-wrap: balance; }
.cap { font-size: 13px; line-height: 18px; color: var(--fg2); }
.wordmark { font-weight: 600; font-size: 17px; line-height: 24px; letter-spacing: -0.03em; white-space: nowrap; }
.wordmark i { font-style: normal; color: var(--acc); }

/* Opening */
.top { display: flex; justify-content: space-between; align-items: center; height: 64px; border-bottom: 1px solid var(--rule); }
.hero { position: relative; padding: 96px 0 64px; overflow: hidden; }
.hero::before { content: ""; position: absolute; inset: -40% -10% auto auto; width: 900px; height: 900px; background: radial-gradient(closest-side, rgba(111, 104, 238, 0.14), rgba(111, 104, 238, 0)); pointer-events: none; }
.hero .wrap { position: relative; }
h1 { font-weight: 600; font-size: 128px; line-height: 112px; letter-spacing: -0.05em; margin: 0 0 48px; max-width: 11ch; text-wrap: balance; }
.lead { font-size: 28px; line-height: 36px; letter-spacing: -0.015em; margin: 0 0 32px; max-width: 34ch; text-wrap: pretty; }
.said { display: grid; grid-template-columns: auto 1fr; gap: 16px; align-items: baseline; margin: 0 0 40px; max-width: 760px; padding: 20px 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.said q { font-size: 38px; line-height: 40px; letter-spacing: -0.03em; font-weight: 600; quotes: "\\201C" "\\201D"; }
.how { font-size: 17px; line-height: 26px; color: var(--fg2); max-width: 64ch; margin: 0 0 16px; text-wrap: pretty; }
.mailnote { display: flex; gap: 12px; align-items: baseline; font-size: 15px; line-height: 20px; color: var(--fg3); max-width: 64ch; margin: 0; }
.mailnote::before { content: ""; flex: none; width: 10px; height: 10px; box-shadow: inset 0 0 0 1.5px var(--fg2); transform: translateY(1px); }

/* Overview */
.board { list-style: none; margin: 64px 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.board__link { display: flex; flex-direction: column; gap: 12px; height: 100%; min-height: 44px; padding: 24px; border-radius: 12px; background: var(--raised); box-shadow: inset 0 0 0 1px var(--rule); text-decoration: none; transition: background-color 0.22s var(--ease), box-shadow 0.22s var(--ease); }
.board__link:hover { background: var(--raised2); box-shadow: inset 0 0 0 1px var(--rule2); }
.is-pick .board__link { box-shadow: inset 0 0 0 1px var(--acc-ring), 0 0 0 1px rgba(99, 102, 241, 0.36); background: linear-gradient(180deg, rgba(79, 70, 229, 0.16), rgba(79, 70, 229, 0) 70%), var(--raised); }
.board__name { font-weight: 600; font-size: 20px; line-height: 24px; letter-spacing: -0.015em; flex: 1; text-wrap: balance; }
.board__nums { display: flex; align-items: flex-end; gap: 16px; }
.board__mean { font-weight: 600; font-size: 64px; line-height: 56px; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.board__unit { display: flex; flex-direction: column; gap: 4px; padding-bottom: 4px; }
.boardnote { margin: 16px 0 0; font-size: 13px; line-height: 18px; color: var(--fg3); }

/* A direction */
.dir { padding: 128px 0 32px; border-top: 1px solid var(--rule); position: relative; overflow-x: clip; }
.dir--pick::before { content: ""; position: absolute; left: 50%; top: 0; width: 1200px; height: 640px; transform: translateX(-50%); background: radial-gradient(closest-side, rgba(111, 104, 238, 0.14), rgba(111, 104, 238, 0)); pointer-events: none; }
.dir .wrap { position: relative; }
.dir__head { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 64px; align-items: start; margin-bottom: 96px; }
.thesis { font-size: 20px; line-height: 30px; color: var(--fg2); margin: 32px 0 0; max-width: 52ch; text-wrap: pretty; }
.score { display: flex; align-items: flex-end; gap: 40px; margin: 0 0 32px; }
.score p { margin: 0; display: flex; flex-direction: column; gap: 8px; }
.score__mean { font-weight: 600; font-size: 128px; line-height: 104px; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
.score__min { font-weight: 600; font-size: 38px; line-height: 40px; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; color: var(--fg2); }
.lenses { margin: 0; display: grid; gap: 0; }
.lens { display: grid; grid-template-columns: minmax(0, 1fr) 176px; gap: 16px; align-items: center; min-height: 44px; border-top: 1px solid var(--rule); }
.lens:last-child { border-bottom: 1px solid var(--rule); }
.lens dt { font-size: 15px; line-height: 20px; color: var(--fg2); }
.lens dd { margin: 0; display: grid; grid-template-columns: 1fr 40px; gap: 12px; align-items: center; }
.lens__track { display: block; height: 6px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.lens__fill { display: block; height: 100%; background: var(--fg2); border-radius: 2px; }
.lens__num { font-family: var(--mono); font-size: 15px; line-height: 20px; text-align: right; font-variant-numeric: tabular-nums; }
.lens.is-low dt { color: var(--fg); }
.lens.is-low .lens__fill { background: var(--flight); }
.lab--low { color: var(--flight); margin-left: 8px; white-space: nowrap; }

.sub { font-family: var(--mono); font-weight: 400; font-size: 15px; line-height: 20px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg); margin: 0 0 24px; padding-top: 16px; border-top: 1px solid var(--rule2); }
.subnote { margin: -12px 0 24px; font-size: 13px; line-height: 18px; color: var(--fg3); }

.frames { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 40px 24px; margin-bottom: 96px; align-items: start; }
.frame { margin: 0; display: flex; flex-direction: column; gap: 12px; }
.frame--desk { grid-column: span 6; }
.frame:nth-child(3) { grid-column: span 6; }
.frame--mail, .frame--phone { grid-column: span 2; }
figcaption { display: flex; flex-direction: column; gap: 4px; }
.shot { appearance: none; display: block; width: 100%; padding: 0; border: 0; margin: 0; background: var(--canvas); border-radius: 12px; overflow: hidden; cursor: zoom-in; box-shadow: 0 0 0 1px var(--rule); transition: box-shadow 0.22s var(--ease), transform 0.22s var(--ease); }
.shot:hover { box-shadow: 0 0 0 1px var(--rule2); transform: translateY(-2px); }
.shot img { width: 100%; height: auto; }
.frame--phone .shot, .frame--mail .shot { border-radius: 16px; }

.flips { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }
.flip { margin: 0; display: flex; flex-direction: column; gap: 12px; }
.flip__stage { position: relative; overflow: hidden; border-radius: 12px; background: var(--canvas); box-shadow: 0 0 0 1px var(--rule); }
.flip--desk .flip__stage { aspect-ratio: 1440 / 900; }
.flip--phone .flip__stage { aspect-ratio: 390 / 844; border-radius: 16px; }
.flip__strip { display: flex; width: 1200%; height: 100%; }
.flip__strip img { width: calc(100% / 12); height: 100%; object-fit: cover; }
.flip__sheet { display: none; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 12px; background: var(--canvas); box-shadow: 0 0 0 1px var(--rule); }
.flip--desk .flip__sheet { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.flip__sheet img { width: 100%; height: auto; border-radius: 2px; }
.flip[data-state="still"] .flip__stage { display: none; }
.flip[data-state="still"] .flip__sheet { display: grid; }
.flip figcaption { flex-direction: row; justify-content: space-between; align-items: flex-start; gap: 12px; }
.flip--phone figcaption { flex-direction: column; }
.flip--phone .flip__ctl { width: 100%; justify-content: space-between; }
.flip__words { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.flip__ctl { display: flex; align-items: center; gap: 12px; flex: none; }
.flip__count { font-variant-numeric: tabular-nums; }
.flip[data-state="still"] .flip__count { visibility: hidden; }
.btn { appearance: none; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; min-width: 44px; padding: 0 16px; border: 0; border-radius: 8px; background: var(--raised2); color: var(--fg); font: 400 15px/20px var(--sans); cursor: pointer; box-shadow: inset 0 0 0 1px var(--rule2); transition: background-color 0.14s var(--ease), box-shadow 0.14s var(--ease); }
.btn:hover { background: var(--fill); box-shadow: inset 0 0 0 1px var(--fg2); }
.btn:active { transform: scale(0.98); }
.ico { width: 16px; height: 16px; fill: currentColor; }
.ico--pause { display: none; }
.flip[data-state="playing"] .ico--play { display: none; }
.flip[data-state="playing"] .ico--pause { display: block; }

/* The recommendation */
.rec { position: relative; padding: 128px 0; border-top: 1px solid var(--rule); overflow: hidden; }
.rec::before { content: ""; position: absolute; left: -200px; top: -200px; width: 1000px; height: 1000px; background: radial-gradient(closest-side, rgba(111, 104, 238, 0.14), rgba(111, 104, 238, 0)); pointer-events: none; }
.rec .wrap { position: relative; }
.rec__base { font-weight: 600; font-size: 38px; line-height: 40px; letter-spacing: -0.03em; margin: 0 0 48px; max-width: 30ch; text-wrap: balance; }
.rec__why { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px 64px; margin: 0 0 96px; }
.rec__why p { margin: 0; font-size: 17px; line-height: 26px; color: var(--fg2); text-wrap: pretty; }
.rec__why p:first-child { grid-column: 1 / -1; font-size: 20px; line-height: 30px; color: var(--fg); max-width: 60ch; }
.grafts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.grafts section { padding: 24px; border-radius: 12px; background: var(--raised); box-shadow: inset 0 0 0 1px var(--rule); }
.grafts h4 { margin: 0 0 16px; }
.grafts ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
.grafts li { padding: 12px 0; border-top: 1px solid var(--rule); font-size: 15px; line-height: 22px; color: var(--fg2); }
.grafts li:first-child { border-top: 0; padding-top: 0; }

/* Questions */
.qs { padding: 128px 0; border-top: 1px solid var(--rule); }
.qs ol { list-style: none; margin: 0; padding: 0; counter-reset: q; }
.q { display: grid; grid-template-columns: 64px minmax(0, 6fr) minmax(0, 5fr); gap: 24px; padding: 32px 0; border-top: 1px solid var(--rule); counter-increment: q; }
.q:last-child { border-bottom: 1px solid var(--rule); }
.q::before { content: counter(q, decimal-leading-zero); font-family: var(--mono); font-size: 15px; line-height: 20px; color: var(--fg3); padding-top: 4px; }
.q__ask { margin: 0; font-weight: 600; font-size: 20px; line-height: 30px; letter-spacing: -0.015em; text-wrap: pretty; }
.q__rec { margin: 0; display: flex; flex-direction: column; gap: 8px; font-size: 16px; line-height: 24px; color: var(--fg2); text-wrap: pretty; }
.q__rec .lab { color: var(--acc); }
.q:first-child .q__ask { font-size: 28px; line-height: 36px; }

/* Console grafts */
.cg { padding: 128px 0 96px; border-top: 1px solid var(--rule); }
.cg__lead { font-size: 20px; line-height: 30px; color: var(--fg2); margin: 24px 0 48px; max-width: 56ch; }
.cg ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 64px; }
.cg li { display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 16px; padding: 20px 0; border-top: 1px solid var(--rule); }
.cg li::before { content: ""; width: 10px; height: 10px; margin-top: 7px; box-shadow: inset 0 0 0 1.5px var(--fg2); }
.cg li:last-child::before { background: var(--acc); box-shadow: none; }
.cg b { display: block; font-weight: 600; font-size: 17px; line-height: 24px; margin-bottom: 4px; }
.cg span { font-size: 15px; line-height: 22px; color: var(--fg2); }

footer.foot { padding: 48px 0 96px; border-top: 1px solid var(--rule); }
footer.foot p { margin: 0; font-size: 13px; line-height: 18px; color: var(--fg3); max-width: 64ch; }

/* The full-size view */
.zoom { padding: 0; border: 0; margin: 0; width: 100vw; max-width: 100vw; height: 100vh; max-height: 100vh; background: rgba(15, 15, 16, 0.96); color: var(--fg); }
.zoom::backdrop { background: rgba(15, 15, 16, 0.8); }
.zoom[open] { display: flex; flex-direction: column; }
.zoom__bar { flex: none; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 24px; border-bottom: 1px solid var(--rule); }
.zoom__body { flex: 1; overflow: auto; padding: 24px; display: flex; justify-content: center; align-items: flex-start; }
.zoom__body img { width: auto; max-width: 100%; height: auto; border-radius: 12px; box-shadow: 0 0 0 1px var(--rule); }
.zoom[open] .zoom__body img { animation: rise 0.22s var(--ease) both; }
@keyframes rise { from { opacity: 0; translate: 0 8px; } to { opacity: 1; translate: 0 0; } }

@media (max-width: 1279px) {
  :root { --m: 48px; }
  h1 { font-size: 96px; line-height: 88px; }
  .frame--mail, .frame--phone { grid-column: span 4; }
  .frame--desk, .frame:nth-child(3) { grid-column: span 6; }
  .frame:nth-child(3) { grid-column: span 12; }
  .flips { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .flip--desk { grid-column: 1 / -1; }
}
@media (max-width: 1023px) {
  .board { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dir__head { grid-template-columns: minmax(0, 1fr); gap: 48px; }
  .grafts { grid-template-columns: minmax(0, 1fr); }
  .rec__why { grid-template-columns: minmax(0, 1fr); }
  .q { grid-template-columns: 48px minmax(0, 1fr); }
  .q__rec { grid-column: 2; }
  .cg ul { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 759px) {
  :root { --m: 16px; }
  body { font-size: 15px; line-height: 22px; }
  .top { height: 48px; }
  .hero { padding: 48px 0 48px; }
  h1 { font-size: 64px; line-height: 64px; margin-bottom: 32px; }
  .lead { font-size: 20px; line-height: 30px; }
  .said { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .said q { font-size: 28px; line-height: 36px; }
  .kicker { font-size: 11px; line-height: 16px; margin-bottom: 16px; }
  .board { grid-template-columns: minmax(0, 1fr); margin-top: 48px; }
  .board__link { flex-direction: row; flex-wrap: wrap; align-items: flex-end; padding: 16px; gap: 8px 16px; }
  .board__link > .lab { width: 100%; }
  .board__nums { order: 2; }
  .board__mean { font-size: 38px; line-height: 40px; }
  .dir { padding: 64px 0 16px; }
  .dir__head { margin-bottom: 64px; gap: 32px; }
  .h64 { font-size: 38px; line-height: 40px; letter-spacing: -0.03em; }
  .thesis { font-size: 16px; line-height: 24px; margin-top: 16px; }
  .score__mean { font-size: 96px; line-height: 80px; }
  .score { gap: 24px; }
  .lens { grid-template-columns: minmax(0, 1fr) 120px; }
  .lens dt { font-size: 13px; line-height: 18px; }
  .lab--low { display: block; margin: 0; }
  .frames { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px 12px; margin-bottom: 64px; }
  .frame--desk, .frame:nth-child(3) { grid-column: 1 / -1; }
  .frame--mail { grid-column: 1 / -1; }
  .frame--mail .shot { max-width: 300px; }
  .frame--phone { grid-column: span 1; }
  .flips { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px 12px; }
  .flip figcaption { flex-direction: column; }
  .flip__ctl { width: 100%; justify-content: space-between; }
  .flip--desk .flip__ctl { width: auto; }
  .flip--desk figcaption { flex-direction: row; }
  .flip__sheet { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .rec, .qs, .cg { padding: 64px 0; }
  .rec__base { font-size: 28px; line-height: 36px; }
  .rec__why p:first-child { font-size: 17px; line-height: 26px; }
  .rec__why { margin-bottom: 64px; }
  .q { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 24px 0; }
  .q__rec { grid-column: 1; }
  .q:first-child .q__ask { font-size: 20px; line-height: 30px; }
  .cg__lead { font-size: 16px; line-height: 24px; }
  .zoom__body { padding: 12px; }
  .zoom__bar { padding: 8px 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .shot, .shot:hover, .board__link, .btn { transition: none; transform: none; }
  .zoom[open] .zoom__body img { animation: fade 0.22s var(--ease) both; }
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
}
</style>
</head>
<body>
<div class="wrap"><div class="top"><span class="wordmark">signal studio<i>.</i></span><span class="lab">Design study · invented data</span></div></div>
<main>
  <header class="hero">
    <div class="wrap">
      <p class="kicker">${esc(data.kicker)}</p>
      <h1>${esc(data.headline)}</h1>
      <p class="lead">${esc(data.lead)}</p>
      <p class="said"><span class="lab">In your words</span><q>${esc(data.quote)}</q></p>
      <p class="how">${esc(data.how)}</p>
      <p class="mailnote">${esc(data.email)}</p>
      ${overview}
      <p class="boardnote">Mean and lowest of six lenses, each scored out of 10. The recommendation follows the four directions.</p>
    </div>
  </header>

  ${data.directions.map(direction).join("")}

  <section class="rec" id="recommendation" aria-labelledby="rec-h">
    <div class="wrap">
      <p class="kicker">The art director's recommendation</p>
      <h2 id="rec-h" class="h64" style="margin-bottom:32px">Build on ${esc(pick.name.toLowerCase())}.</h2>
      <p class="rec__base">${esc(rec.base)}</p>
      <div class="rec__why">${rec.why.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      <h3 class="sub">What it borrows from the others</h3>
      <div class="grafts">
        ${graftGroups.map((g) => `<section aria-label="From ${esc(g.from)}"><h4 class="lab">From ${esc(g.from)}</h4><ul>${g.items.map((i) => `<li>${esc(i.idea)}</li>`).join("")}</ul></section>`).join("")}
      </div>
    </div>
  </section>

  <section class="qs" id="questions" aria-labelledby="qs-h">
    <div class="wrap">
      <p class="kicker">For you to decide</p>
      <h2 id="qs-h" class="h64" style="margin-bottom:48px">Questions for you.</h2>
      <ol>
        ${data.questions.map((q) => `<li class="q"><p class="q__ask">${esc(q.question)}</p><p class="q__rec"><span class="lab">Recommendation</span><span>${esc(q.recommendation)}</span></p></li>`).join("")}
      </ol>
    </div>
  </section>

  <section class="cg" id="console" aria-labelledby="cg-h">
    <div class="wrap">
      <p class="kicker">The console</p>
      <h2 id="cg-h" class="h64">Console grafts from your reference.</h2>
      <p class="cg__lead">${esc(data.consoleLead)}</p>
      <ul>${data.consoleGrafts.map((g) => `<li><span><b>${esc(g.title)}</b>${esc(g.idea)}</span></li>`).join("")}</ul>
    </div>
  </section>
</main>
<footer class="foot"><div class="wrap"><p>${esc(data.foot)}</p></div></footer>

<dialog class="zoom" aria-labelledby="zoom-title">
  <div class="zoom__bar"><span class="lab" id="zoom-title">Full size</span><button type="button" class="btn" data-close>Close</button></div>
  <div class="zoom__body"><img alt=""></div>
</dialog>

<script id="frames" type="application/json">${JSON.stringify(frames)}</script>
<script>
(function () {
  var FRAMES = JSON.parse(document.getElementById("frames").textContent);
  document.querySelectorAll("img[data-frame]").forEach(function (img) { img.src = FRAMES[img.dataset.frame]; });

  /* The full-size view. */
  var zoom = document.querySelector(".zoom"), big = zoom.querySelector("img"), title = zoom.querySelector("#zoom-title"), last = null;
  document.querySelectorAll("[data-zoom]").forEach(function (button) {
    button.addEventListener("click", function () {
      last = button;
      var img = button.querySelector("img");
      big.src = FRAMES[button.dataset.zoom];
      big.alt = img.alt;
      title.textContent = img.alt;
      zoom.showModal();
      zoom.querySelector("[data-close]").focus();
    });
  });
  zoom.querySelector("[data-close]").addEventListener("click", function () { zoom.close(); });
  zoom.addEventListener("click", function (e) { if (e.target === zoom || e.target.classList.contains("zoom__body")) zoom.close(); });
  zoom.addEventListener("close", function () { big.removeAttribute("src"); if (last) last.focus(); });

  /* The flipbooks: twelve stills on a strip, stepped by the Web Animations
     API over 1400 ms, then held on the last still for 1200 ms and played
     again. Under reduced motion each shows its twelve stills at once until
     someone presses Play. */
  var STEP = 1400, HOLD = 1200, N = 12;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var books = [];
  document.querySelectorAll("[data-flip]").forEach(function (fig) {
    var strip = fig.querySelector(".flip__strip");
    var button = fig.querySelector("[data-toggle]");
    var word = button.querySelector("[data-word]");
    var count = fig.querySelector("[data-count]");
    var label = button.getAttribute("aria-label").replace(/^Play /, "");
    var anim = strip.animate([{ translate: "0 0" }, { translate: (-100 * (N - 1) / N) + "% 0" }], { duration: STEP, easing: "steps(" + N + ", jump-none)", fill: "forwards" });
    anim.pause();
    var book = { fig: fig, anim: anim, hold: 0, wanted: false, visible: false };
    anim.onfinish = function () {
      clearTimeout(book.hold);
      book.hold = setTimeout(function () { if (book.wanted && book.visible) { anim.currentTime = 0; anim.play(); } }, HOLD);
    };
    function show(state) {
      fig.dataset.state = state;
      var playing = state === "playing";
      word.textContent = playing ? "Pause" : "Play";
      button.setAttribute("aria-label", (playing ? "Pause " : "Play ") + label);
    }
    function run() {
      if (!book.visible) return;
      if (anim.playState === "finished" || (anim.currentTime || 0) >= STEP) anim.currentTime = 0;
      anim.play();
    }
    book.play = function () { book.wanted = true; show("playing"); run(); };
    book.pause = function () { book.wanted = false; clearTimeout(book.hold); anim.pause(); show("paused"); };
    book.setVisible = function (v) {
      book.visible = v;
      if (!book.wanted) return;
      if (v) run(); else { clearTimeout(book.hold); anim.pause(); }
    };
    book.frame = function () { return Math.min(N - 1, Math.floor((anim.currentTime || 0) / (STEP / N))); };
    button.addEventListener("click", function () { if (book.wanted) book.pause(); else book.play(); });
    book.count = count;
    books.push(book);
    if (!reduce.matches) { book.wanted = true; show("playing"); }
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var b = books.find(function (x) { return x.fig === e.target; });
      if (b) b.setVisible(e.isIntersecting);
    });
  }, { rootMargin: "64px 0px" });
  books.forEach(function (b) { io.observe(b.fig); });

  /* The counter beside each control, read from the animation itself. */
  var lastShown = new Map();
  (function tick() {
    books.forEach(function (b) {
      if (!b.visible) return;
      var f = b.frame();
      if (lastShown.get(b) !== f) { lastShown.set(b, f); b.count.textContent = String(f + 1).padStart(2, "0"); }
    });
    requestAnimationFrame(tick);
  })();

  window.__review = { books: books };
})();
</script>
</body>
</html>
`;

await writeFile(path.join(HERE, "review.html"), html, "utf8");
const bytes = Buffer.byteLength(html);
console.log(`review.html written: ${Object.keys(frames).length} frames, ${(bytes / 1048576).toFixed(2)} MB`);
