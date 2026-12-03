// Build the founder's review page for the gift hybrid (H: A's card in C's
// envelope), in one self-contained file: gift/hybrid.html.
//
//   node gift/build-hybrid.mjs
//
// The page carries the live hybrid itself (gift-h.html, with Geist and Geist
// Mono inlined, run in two srcdoc frames at desk and phone size), the three
// moments as twelve-frame strips, every scene's still at desk and phone, and
// the critique result. Frames are repacked to WebP with the browser Playwright
// already provides. Nothing on the page loads from anywhere: no remote
// scripts, fonts or images.
//
// A srcdoc frame has no query string and cannot rewrite its address, so the
// build makes three changes to its copy of gift-h.html (the source file is
// never touched):
//   1. the two font URLs become data URIs;
//   2. the page reads its query from window.__GIFT_Q__, which the review page
//      sets before the page script runs, so ?scene= works inside the frame;
//   3. a small bridge script turns the page's history.replaceState calls into
//      messages to the review page, keeps links inside the frame, and lets the
//      review page call the page's own API (replay and turn).
import { chromium } from "@playwright/test";
import { readFile, writeFile, rm, stat } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(HERE, "shots");
const FONTS = path.join(HERE, "..", "fonts");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SEQ = 12;

/* ── the live page, made self-contained ─────────────────────────────── */
const font = async (file) => `data:font/woff2;base64,${(await readFile(path.join(FONTS, file))).toString("base64")}`;
const geist = await font("Geist.woff2");
const geistMono = await font("GeistMono.woff2");

let live = await readFile(path.join(HERE, "gift-h.html"), "utf8");
function swap(from, to) {
  if (!live.includes(from)) { console.error(`build-hybrid: expected to find ${JSON.stringify(from)} in gift-h.html`); process.exit(1); }
  live = live.split(from).join(to);
}
swap('url("../fonts/Geist.woff2")', `url("${geist}")`);
swap('url("../fonts/GeistMono.woff2")', `url("${geistMono}")`);
swap("new URLSearchParams(location.search)", 'new URLSearchParams(typeof window.__GIFT_Q__ === "string" ? window.__GIFT_Q__ : location.search)');

const BRIDGE = `<script>
/* Review-page bridge, added by build-hybrid.mjs. Not part of the design. */
(function () {
  window.__GIFT_Q__ = /*__GIFT_Q__*/"";
  window.__giftErrors = [];
  addEventListener("error", function (e) { window.__giftErrors.push(String(e.message || e)); });
  addEventListener("unhandledrejection", function (e) { window.__giftErrors.push(String(e.reason)); });
  function post(m) { m.gift = 1; try { parent.postMessage(m, "*"); } catch (e) {} }
  function sceneOf(u) { var m = /[?&]scene=([a-z-]+)/.exec(String(u || "")); return m ? m[1] : null; }
  /* The frame has no address of its own to rewrite: report the move instead. */
  var moved = function (s, t, u) { var sc = sceneOf(u); if (sc) post({ type: "moved", scene: sc }); };
  try { history.replaceState = moved; history.pushState = moved; } catch (e) {}
  /* Links stay inside the frame. A link the page does not handle itself
     (the rail, the wordmark) asks the review page to load that scene. A web
     link never opens: this is a study, and the email's link carries a code. */
  function keep(e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/^(https?:|mailto:)/i.test(h)) { e.preventDefault(); return; }
    if (h.charAt(0) === "?") {
      e.preventDefault();
      if (e.type === "click" && !a.hasAttribute("data-go") && !a.hasAttribute("data-start")) post({ type: "go", q: h.replace(/&amp;/g, "&") });
    }
  }
  document.addEventListener("click", keep, true);
  document.addEventListener("auxclick", keep, true);
  /* The review page's controls call the page's own API. */
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== parent || !d || d.gift !== 1 || !window.__gift) return;
    if (d.type === "replay") window.__gift.replay();
    if (d.type === "turn") { var c = document.querySelector("#card"); if (d.to && c && c.getAttribute("data-face") === d.to) return; if (window.__gift.settle) window.__gift.settle(); var b = document.querySelector("[data-turn]"); if (b) b.click(); else window.__gift.turn(); }
  });
  /* Tell the review page what is showing, whenever it changes. */
  var queued = false;
  function report() {
    queued = false;
    if (!window.__gift) return;
    var card = document.querySelector("#card");
    post({ type: "state", scene: window.__gift.scene, turnable: !!(card && card.querySelector(".face-back") && document.querySelector("[data-turn], .obj.is-turnable")), face: card ? card.getAttribute("data-face") : null });
  }
  function soon() { if (!queued) { queued = true; setTimeout(report, 0); } }
  addEventListener("DOMContentLoaded", function () {
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-face"] });
    soon();
  });
})();
</script>`;
swap('<meta charset="utf-8">', '<meta charset="utf-8">\n' + BRIDGE);

/* ── the frames to pack ───────────────────────────────────────────── */
const MOMENTS = [
  { id: "mint", kind: "desk", total: 1400, kicker: "At the desk · 1440 × 900 · 1.4 seconds", title: "The venue seals it.", note: "Dara presses Make their plan. The envelope rises around the card and the flap swings shut. Then the year’s next square lifts off the shelf, flies across and presses the envelope shut as its seal, and the count rolls from 57 to 56." },
  { id: "redeem", kind: "phone", total: 2400, kicker: "On a phone · 390 × 844 · 2.4 seconds", title: "The couple open it.", note: "The envelope arrives sealed. The seal lifts as if a thumb is under it, holds a beat and breaks, and the break springs the flap open. The card slides up out of the pocket, the envelope falls away, and the card’s edge lifts to show it has a back." },
  { id: "turn", kind: "phone", total: 900, kicker: "On a phone · 390 × 844 · 0.9 seconds", title: "Turned over to the indigo.", note: "A real turn. It slows near edge-on so the painted indigo edges catch, rises a little at the half, and lands on the Signal Studio indigo cover with the wordmark, their names and their code." },
];

/* Every scene, at the desk and on a phone. */
const ROWS = [
  { title: "Give", note: "Dara types their names and the card writes itself as she types.", shots: [["give--1440x900", "desk", "Desk"], ["give--390x844", "phone", "Phone"]] },
  { title: "Sealed", note: "The plan made: the envelope sealed with square 24, 56 left of 80, and a new line in the register.", shots: [["mint--1440x900", "desk", "Desk"], ["mint--390x844", "phone", "Phone"]] },
  { title: "Sealed, with other names", note: "Typed as Clodagh & Marcus with no date. Every line after the give follows what Dara typed.", shots: [["mint-typed--1440x900", "desk", "Desk"]] },
  { title: "Handed over", note: "One press turns the card onto its cover and lands the link and code. The plan’s history notes it.", shots: [["handover--1440x900", "desk", "Desk"], ["handover--390x844", "phone", "Phone"]] },
  { title: "Shown to the couple", note: "The whole screen turns to the couple: the sealed envelope, a QR code and the code. No venue rail, counts or other couples.", shots: [["handover-show--1440x900", "desk", "Desk"], ["handover-show--390x844", "phone", "Phone"]] },
  { title: "Print", note: "An A4 fold card. The back prints white with an indigo frame, never as solid indigo. The QR prints at 34.9 mm.", shots: [["print--1440x900", "desk", "Desk"]] },
  { title: "The email", note: "Designed for when email is switched on. Plans go by link and code only today.", shots: [["email--600x1100", "mail", "Light"], ["email-dark--600x1100", "mail", "Dark"], ["email-imagesoff--600x1100", "mail", "Images off"], ["email-text--600x1100", "mail", "Plain text"], ["email--390x844", "phone", "Phone, light"], ["email-dark--390x844", "phone", "Phone, dark"]] },
  { title: "Opened", note: "The couple’s first screen once the envelope has opened, with Start your plan and Turn it over.", shots: [["redeem--1440x900", "desk", "Desk"], ["redeem--390x844", "phone", "Phone"], ["redeem-nonames--390x844", "phone", "Without names"]] },
  { title: "Turned over", note: "The indigo cover: the wordmark, For their names, From Glenmara House, the mark the seal left, and the code with Copy code.", shots: [["flipped--1440x900", "desk", "Desk"], ["flipped--390x844", "phone", "Phone"], ["flipped-nonames--390x844", "phone", "Without names"]] },
  { title: "Start", note: "The card’s paper becomes the page, with the seal resting on it.", shots: [["start--1440x900", "desk", "Desk"], ["start--390x844", "phone", "Phone"]] },
  { title: "Gone", note: "A kind dead end: the open, empty envelope. Withdrawn shows a plain liner; already started shows the broken half of the seal.", shots: [["gone--1440x900", "desk", "Withdrawn"], ["gone--390x844", "phone", "Withdrawn, phone"], ["gone-started--1440x900", "desk", "Started"], ["gone-started--390x844", "phone", "Started, phone"]] },
];

const jobs = [];
for (const m of MOMENTS) {
  for (let i = 1; i <= SEQ; i++) {
    const n = String(i).padStart(2, "0");
    jobs.push({ id: `${m.id}-${n}`, file: `h-${m.id}-seq-${n}.png`, width: m.kind === "desk" ? 1200 : 390, quality: 0.8 });
  }
}
for (const r of ROWS) for (const [file, kind] of r.shots) {
  jobs.push({ id: file, file: `h-${file}.png`, width: kind === "desk" ? 1440 : kind === "mail" ? 600 : 390, quality: 0.82 });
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
const dims = {};
const missing = [];
try {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("about:blank");
  for (const job of jobs) {
    let buffer;
    try { buffer = await readFile(path.join(SHOTS, job.file)); } catch { missing.push(job.file); continue; }
    const out = await page.evaluate(async ([source, target, quality]) => {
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
      return { url: canvas.toDataURL("image/webp", quality), w: image.naturalWidth, h: image.naturalHeight };
    }, [`data:image/png;base64,${buffer.toString("base64")}`, job.width, job.quality]);
    frames[job.id] = out.url;
    dims[job.id] = [out.w, out.h];
  }
  await browser.close();
} finally { await rm(LOCK, { recursive: true, force: true }); }

if (missing.length) { console.error(`missing frames (${missing.length}):\n  ` + missing.join("\n  ")); process.exit(1); }

/* ── the critique, as recorded by the hybrid's build run ─────────────── */
const LENSES = [
  { name: "The couple", score: 8.0, fixed: [
    "The email image now says From Glenmara House at a size that reads on a phone, and Start your plan sits inside the first screen.",
    "On a phone the page now says what the plan is before anything else.",
    "Start your plan is live from the first frame, and the page is never hidden while the type loads.",
    "The break is framed closer and holds a beat, so the seal you liked reads at phone size.",
    "Plainer sentences on sharing the plan and on what the venue can see.",
  ] },
  { name: "Visual craft", score: 7.3, fixed: [
    "Copy code is a quiet text control, so Start your plan stays the one solid action.",
    "The cover’s middle is the mark the broken seal left: centred, frameless, crossed by the break line. It no longer reads as a chip.",
    "The cover reads like the front: For, their names, then From Glenmara House.",
    "C’s seal is back at C’s scale and sits in the paper, without a glow.",
    "The flap reads as its own sheet, and the liner is the year’s 80 squares.",
    "The empty envelope reads as an opened envelope, not a house.",
  ] },
  { name: "The venue at the desk", score: 7.3, fixed: [
    "Everything after the give follows what Dara typed. The shoot now checks this with Clodagh & Marcus and no date.",
    "One press shows the code. Print is not offered before it, so the code is never shown without the record.",
    "The printed QR code is 34.9 mm across, measured.",
    "Show to the couple fills the screen: no rail, no counts, no other couples.",
    "Dashes replace checkbox-like squares, so a square only ever means a plan.",
  ] },
  { name: "Rules and access", score: 7.3, fixed: [
    "The view turned to the couple holds focus, and Escape returns it to the button that opened it.",
    "Their names appear as typed on the cover.",
    "The measured gate now passes at all four sizes, with the evidence kept.",
  ] },
  { name: "Motion", score: 6.3, fixed: [
    "The seal’s broken top half goes with the flap instead of floating over the card.",
    "The envelope falls away whole instead of ghosting under the card.",
    "The press is a real press: 1.08 down to 0.94 on contact, then settling to 1, with its shadow.",
    "The flap springs open from the break, with no dead beat between them.",
    "The turn slows near edge-on so the painted edges show, and the hint changes as the face does.",
    "The 57 to 56 roll is a full line, with no double exposure.",
  ] },
];
const MEAN = LENSES.reduce((s, l) => s + l.score, 0) / LENSES.length;
const OPEN = [
  ["The flight is quick in the middle.", "The square still peaks at about 2400 px a second across the desk. Slowing it would break the 1.4 second budget for the moment."],
  ["The edge-on pause is short.", "About 80 ms. It reads in the frames; at real speed it is your call whether it wants more."],
  ["Handover shows the bare card.", "A deliberate choice: the envelope stays the couple’s to open, so the venue’s copy is shown unsealed."],
  ["Two small access points remain.", "The focus ring on the email’s button is white on white, and a press on the code turns the card. Neither was in the fix report."],
];

/* ── words ──────────────────────────────────────────────────────────── */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = (n) => n.toFixed(1);
const ms = (m, i) => Math.round((m.total * i) / (SEQ - 1));

const SCENES = [
  { group: "At the venue’s desk", items: [
    ["give", "?scene=give", "Give", "Type their names and the card writes itself. Then press Make their plan."],
    ["mint", "?scene=mint", "Seal it", "Plays on load: the envelope rises, the flap shuts and square 24 presses the seal. Then press Show the link and code."],
    ["handover", "?scene=handover", "Hand over", "Press Replay to see the press: the card turns onto its indigo cover and the code lands."],
    ["show", "?scene=handover&show=1", "Show the couple", "The screen Dara turns towards the couple. Done or Escape closes it."],
    ["print", "?scene=print", "Print", "The A4 fold card. The back prints white."],
  ] },
  { group: "The couple", items: [
    ["email", "?scene=email", "The email", "Designed for when email is switched on. Press Start your plan in the email to open it as the couple."],
    ["redeem", "?scene=redeem", "Open it", "Plays on load: the seal breaks and the card slides out. Then press Turn it over, or the card."],
    ["flipped", "?scene=flipped", "Turned over", "The indigo cover. Copy code is on it. Replay turns it from the front."],
    ["start", "?scene=start", "Start", "Press Replay to see the card’s paper become the page."],
    ["gone", "?scene=gone", "Gone", "The kind dead end, for a plan that was withdrawn."],
  ] },
];
const DEFAULT = "redeem";

const picker = SCENES.map((g) => `<div class="pick__group" role="group" aria-label="${esc(g.group)}">
  <span class="lab pick__lab">${esc(g.group)}</span>
  <div class="pick__row">${g.items.map(([id, q, label]) => `<button type="button" class="chip" data-scene="${id}" data-q="${esc(q)}" aria-pressed="${id === DEFAULT}">${esc(label)}</button>`).join("")}</div>
</div>`).join("");
const hints = Object.fromEntries(SCENES.flatMap((g) => g.items.map(([id, , , hint]) => [id, hint])));

const scoreStrip = `<ol class="scores" aria-label="Scores before fixes">
  ${LENSES.map((l) => `<li><span class="scores__n">${fmt(l.score)}</span><span class="lab">${esc(l.name)}</span></li>`).join("")}
</ol>`;

const momentBlock = (m) => {
  const ids = Array.from({ length: SEQ }, (_, i) => `${m.id}-${String(i + 1).padStart(2, "0")}`);
  return `<article class="moment moment--${m.kind}" data-flip data-total="${m.total}" aria-labelledby="mo-${m.id}-h">
    <div class="moment__words">
      <p class="lab">${esc(m.kicker)}</p>
      <h3 id="mo-${m.id}-h" class="h38">${esc(m.title)}</h3>
      <p class="moment__note">${esc(m.note)}</p>
      <div class="moment__ctl">
        <button type="button" class="btn" data-toggle aria-label="Play ${esc(m.title.replace(/\.$/, "").toLowerCase())}"><svg class="ico ico--play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z"/></svg><svg class="ico ico--pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3.5h2.5v9H4.5zM9 3.5h2.5v9H9z"/></svg><span data-word>Play</span></button>
        <span class="lab moment__at" aria-live="off"><span data-count>01</span> / 12 · <span data-ms>0</span> ms</span>
      </div>
      <ol class="strip" aria-label="Twelve frames">
        ${ids.map((id, i) => `<li><button type="button" class="strip__f" data-i="${i}" aria-label="Frame ${i + 1}, ${ms(m, i)} ms"${i === 0 ? ' aria-current="true"' : ""}><img alt="" data-frame="${id}" decoding="async"><span class="strip__t">${ms(m, i)}</span></button></li>`).join("")}
      </ol>
    </div>
    <div class="moment__view"><img class="moment__img" alt="${esc(m.title)} Frame 1 of 12." data-frame="${ids[0]}" decoding="async" width="${dims[ids[0]][0]}" height="${dims[ids[0]][1]}"></div>
  </article>`;
};

const stillRow = (r) => `<section class="row" aria-label="${esc(r.title)}">
  <div class="row__words"><h3 class="row__h">${esc(r.title)}</h3><p class="cap">${esc(r.note)}</p></div>
  <div class="row__shots">
    ${r.shots.map(([file, kind, label]) => { const [w, h] = dims[file]; return `<figure class="still still--${kind}" style="--ar:${(w / h).toFixed(4)}">
      <button type="button" class="shot" data-zoom="${file}" aria-label="${esc(r.title)}, ${esc(label)}: open at full size"><img alt="${esc(r.title)}, ${esc(label)}" data-frame="${file}" decoding="async" width="${w}" height="${h}"></button>
      <figcaption class="lab">${esc(label)} · ${w} × ${h}</figcaption>
    </figure>`; }).join("")}
  </div>
</section>`;

const html = `<!DOCTYPE html>
<html lang="en-IE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<title>The gift, hybrid · Venue console</title>
<style>
@font-face { font-family: "Geist"; src: url("${geist}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url("${geistMono}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }
:root {
  --bg: #111111; --canvas: #0f0f10; --raised: #161618; --raised2: #1d1d20;
  --fg: #ffffff; --fg2: rgba(255, 255, 255, 0.72); --fg3: rgba(255, 255, 255, 0.6);
  --rule: rgba(255, 255, 255, 0.16); --rule2: rgba(255, 255, 255, 0.36); --fill: rgba(255, 255, 255, 0.08);
  --indigo: #4f46e5; --indigo2: #4338ca; --acc: #6f68ee; --acc-ring: #6366f1; --flight: #f59e0b;
  --sans: "Geist", ui-sans-serif, system-ui, sans-serif; --mono: "Geist Mono", ui-monospace, monospace;
  --ease: cubic-bezier(0.23, 1, 0.32, 1); --travel: cubic-bezier(0.77, 0, 0.175, 1);
  --m: 72px;
}
* { box-sizing: border-box; }
html { background: var(--bg); }
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--sans); font-weight: 400; font-size: 16px; line-height: 24px; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
::selection { background: var(--indigo); color: var(--fg); }
img { display: block; max-width: 100%; }
:focus-visible { outline: 2px solid var(--acc); outline-offset: 4px; border-radius: 4px; }
.wrap { max-width: 1440px; margin: 0 auto; padding: 0 var(--m); }
.lab { font-family: var(--mono); font-weight: 400; font-size: 11px; line-height: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); }
.kicker { font-family: var(--mono); font-size: 15px; line-height: 20px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); margin: 0 0 24px; }
.h64 { font-weight: 600; font-size: 64px; line-height: 64px; letter-spacing: -0.04em; margin: 0; text-wrap: balance; }
.h38 { font-weight: 600; font-size: 38px; line-height: 40px; letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
.cap { font-size: 13px; line-height: 18px; color: var(--fg2); margin: 0; text-wrap: pretty; }
.wordmark { font-weight: 600; font-size: 17px; line-height: 24px; letter-spacing: -0.03em; white-space: nowrap; }
.wordmark i { font-style: normal; color: var(--acc); }
.btn { appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; min-width: 44px; padding: 0 16px; border: 0; border-radius: 8px; background: var(--raised2); color: var(--fg); font: 400 15px/20px var(--sans); cursor: pointer; box-shadow: inset 0 0 0 1px var(--rule2); transition: background-color 0.14s var(--ease), box-shadow 0.14s var(--ease), transform 0.14s var(--ease), opacity 0.14s var(--ease); }
.btn:hover { background: var(--fill); box-shadow: inset 0 0 0 1px var(--fg2); }
.btn:active { transform: scale(0.97); }
.btn.is-solid { background: var(--fg); color: #111111; box-shadow: none; font-weight: 600; }
.btn.is-solid:hover { background: rgba(255, 255, 255, 0.86); }
.btn.is-indigo { background: var(--indigo); color: var(--fg); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16); font-weight: 600; }
.btn.is-indigo:hover { background: var(--acc-ring); }
.btn[disabled] { opacity: 0.36; cursor: default; transform: none; }
.ico { width: 16px; height: 16px; fill: currentColor; flex: none; }

/* Opening */
.top { display: flex; justify-content: space-between; align-items: center; height: 64px; border-bottom: 1px solid var(--rule); }
.hero { position: relative; padding: 48px 0 40px; overflow: hidden; }
.hero::before { content: ""; position: absolute; right: -240px; top: -360px; width: 1100px; height: 1100px; background: radial-gradient(closest-side, rgba(79, 70, 229, 0.22), rgba(79, 70, 229, 0)); pointer-events: none; }
.hero .wrap { position: relative; display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 6fr); gap: 24px 64px; align-items: start; }
h1 { font-weight: 600; font-size: 64px; line-height: 64px; letter-spacing: -0.04em; margin: 0 0 20px; text-wrap: balance; }
.lead { font-size: 17px; line-height: 26px; color: var(--fg2); margin: 0; max-width: 52ch; text-wrap: pretty; }
.lead b { color: var(--fg); font-weight: 600; }
.parts { margin: 0; display: grid; gap: 0; }
.parts div { display: grid; grid-template-columns: 88px minmax(0, 1fr); gap: 16px; padding: 10px 0; border-top: 1px solid var(--rule); }
.parts div:last-child { border-bottom: 1px solid var(--rule); }
.parts dt { padding-top: 3px; }
.parts dd { margin: 0; font-size: 13px; line-height: 19px; color: var(--fg2); text-wrap: pretty; }
.parts dd b { color: var(--fg); font-weight: 600; }
.parts .is-indigo dt { color: #a5a1f5; }
.said { display: flex; gap: 16px; align-items: baseline; margin: 16px 0 0; font-size: 15px; line-height: 22px; color: var(--fg3); }
.said q { color: var(--fg2); quotes: "\\201C" "\\201D"; }
.judged { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 6fr); gap: 12px 64px; align-items: center; padding-top: 20px; border-top: 1px solid var(--rule); }
.scores { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0; }
.scores li { display: flex; flex-direction: column; gap: 2px; padding: 0 16px; border-left: 1px solid var(--rule); }
.scores li:first-child { border-left: 0; padding-left: 0; }
.scores__n { font-weight: 600; font-size: 28px; line-height: 36px; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.scores li:last-child .scores__n { color: var(--flight); }
.judged p { margin: 0; font-size: 13px; line-height: 19px; color: var(--fg2); text-wrap: pretty; }
.judged a { color: var(--fg); text-underline-offset: 3px; }

/* The live hybrid */
.live { position: relative; padding: 32px 0 96px; border-top: 1px solid var(--rule); overflow-x: clip; }
.live::before { content: ""; position: absolute; left: 50%; top: 80px; width: 1400px; height: 900px; transform: translateX(-50%); background: radial-gradient(closest-side, rgba(79, 70, 229, 0.12), rgba(79, 70, 229, 0)); pointer-events: none; }
.live .wrap { position: relative; }
.live__head { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 12px 64px; align-items: baseline; margin-bottom: 8px; }
.live__how { margin: 0; font-size: 15px; line-height: 22px; color: var(--fg2); max-width: 72ch; text-wrap: pretty; }
.controls { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px 32px; padding: 16px 0; margin-bottom: 24px; background: linear-gradient(180deg, var(--bg) calc(100% - 8px), rgba(17, 17, 17, 0)); }
.pick { display: flex; flex-wrap: wrap; gap: 12px 32px; }
.pick__group { display: flex; flex-direction: column; gap: 8px; }
.pick__row { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 12px; background: var(--raised); box-shadow: inset 0 0 0 1px var(--rule); }
.chip { appearance: none; min-height: 40px; padding: 0 14px; border: 0; border-radius: 8px; background: transparent; color: var(--fg2); font: 400 15px/20px var(--sans); cursor: pointer; white-space: nowrap; transition: background-color 0.14s var(--ease), color 0.14s var(--ease); }
.chip:hover { color: var(--fg); background: var(--fill); }
.chip[aria-pressed="true"] { background: var(--fg); color: #111111; font-weight: 600; }
.acts { display: flex; gap: 8px; }
.hint { display: flex; gap: 12px; align-items: baseline; margin: -8px 0 24px; font-size: 15px; line-height: 22px; color: var(--fg2); min-height: 22px; }
.hint::before { content: ""; flex: none; width: 12px; height: 2px; background: var(--acc); transform: translateY(-4px); }
.stage { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; justify-content: center; }
.dev { margin: 0; display: flex; flex-direction: column; gap: 12px; flex: none; }
.dev__bar { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; white-space: nowrap; min-width: 0; }
.dev__bar > span { overflow: hidden; text-overflow: ellipsis; }
.dev__now { color: var(--fg); }
.dev__box { position: relative; overflow: hidden; background: var(--canvas); box-shadow: 0 0 0 1px var(--rule2), 0 40px 120px -40px rgba(0, 0, 0, 0.8); }
.dev--desk .dev__box { border-radius: 12px; }
.dev--phone .dev__box { border-radius: 28px; box-shadow: 0 0 0 1px var(--rule2), 0 0 0 6px #18181b, 0 0 0 7px var(--rule), 0 40px 120px -40px rgba(0, 0, 0, 0.8); }
.dev iframe { position: absolute; left: 0; top: 0; border: 0; transform-origin: 0 0; background: #0f0f10; }
.stage__note { margin: 20px 0 0; font-size: 13px; line-height: 18px; color: var(--fg3); text-align: center; }

/* Sections */
.sec { padding: 112px 0 64px; border-top: 1px solid var(--rule); }
.sec__head { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 24px 64px; align-items: end; margin-bottom: 64px; }
.sec__head p:not(.kicker) { margin: 0; font-size: 17px; line-height: 26px; color: var(--fg2); max-width: 60ch; text-wrap: pretty; }

/* The moments */
.moment { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 32px 64px; align-items: start; padding: 48px 0; border-top: 1px solid var(--rule); }
.moment--phone { grid-template-columns: minmax(0, 1fr) 380px; }
.moment__words { display: flex; flex-direction: column; gap: 16px; }
.moment__words .h38 { margin-top: -4px; }
.moment__note { margin: 0; font-size: 16px; line-height: 24px; color: var(--fg2); max-width: 52ch; text-wrap: pretty; }
.moment__ctl { display: flex; align-items: center; gap: 16px; margin-top: 8px; }
.moment__at { font-variant-numeric: tabular-nums; }
.ico--pause { display: none; }
[data-state="playing"] .ico--play { display: none; }
[data-state="playing"] .ico--pause { display: block; }
.strip { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.moment--phone .strip { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.strip__f { appearance: none; position: relative; display: block; width: 100%; padding: 0; border: 0; border-radius: 6px; overflow: hidden; background: var(--canvas); cursor: pointer; box-shadow: 0 0 0 1px var(--rule); transition: box-shadow 0.14s var(--ease), opacity 0.14s var(--ease); opacity: 0.6; }
.strip__f:hover { opacity: 0.86; }
.strip__f[aria-current="true"] { opacity: 1; box-shadow: 0 0 0 2px var(--fg); }
.strip__f img { width: 100%; height: auto; }
.strip__t { position: absolute; left: 4px; bottom: 4px; padding: 0 4px; border-radius: 2px; background: rgba(15, 15, 16, 0.8); font: 400 11px/16px var(--mono); color: var(--fg2); font-variant-numeric: tabular-nums; }
.moment__view { position: sticky; top: 24px; border-radius: 12px; overflow: hidden; background: var(--canvas); box-shadow: 0 0 0 1px var(--rule2); }
.moment--phone .moment__view { border-radius: 24px; }
.moment__img { width: 100%; height: auto; }

/* The stills */
.row { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 9fr); gap: 24px 48px; padding: 40px 0; border-top: 1px solid var(--rule); }
.row__words { display: flex; flex-direction: column; gap: 8px; }
.row__h { margin: 0; font-weight: 600; font-size: 20px; line-height: 24px; letter-spacing: -0.015em; }
.row__shots { --h: 360px; display: flex; flex-wrap: wrap; gap: 24px 16px; align-items: flex-start; }
.still { margin: 0; display: flex; flex-direction: column; gap: 8px; width: calc(var(--h) * var(--ar)); max-width: 100%; }
.shot { appearance: none; display: block; width: 100%; padding: 0; border: 0; margin: 0; background: var(--canvas); border-radius: 10px; overflow: hidden; cursor: zoom-in; box-shadow: 0 0 0 1px var(--rule); transition: box-shadow 0.22s var(--ease), transform 0.22s var(--ease); }
.shot:hover { box-shadow: 0 0 0 1px var(--rule2); transform: translateY(-2px); }
.shot img { width: 100%; height: auto; }
.still--phone .shot, .still--mail .shot { border-radius: 14px; }

/* The critique in full */
.lenses { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin-bottom: 64px; }
.lensc { padding: 20px; border-radius: 12px; background: var(--raised); box-shadow: inset 0 0 0 1px var(--rule); display: flex; flex-direction: column; gap: 12px; }
.lensc__top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.lensc__n { font-weight: 600; font-size: 28px; line-height: 36px; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.lensc__bar { display: block; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.lensc__bar i { display: block; height: 100%; background: var(--fg2); }
.lensc ul { list-style: none; margin: 4px 0 0; padding: 0; }
.lensc li { padding: 10px 0; border-top: 1px solid var(--rule); font-size: 13px; line-height: 19px; color: var(--fg2); text-wrap: pretty; }
.open { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 32px; list-style: none; margin: 0; padding: 0; }
.open li { padding: 20px 0; border-top: 1px solid var(--rule2); }
.open b { display: block; font-weight: 600; font-size: 17px; line-height: 24px; margin-bottom: 6px; }
.open span { font-size: 15px; line-height: 22px; color: var(--fg2); }
.sub { font-family: var(--mono); font-weight: 400; font-size: 15px; line-height: 20px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg); margin: 0 0 16px; }

footer.foot { padding: 48px 0 96px; border-top: 1px solid var(--rule); }
footer.foot p { margin: 0; font-size: 13px; line-height: 18px; color: var(--fg3); max-width: 72ch; }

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
  .hero .wrap, .judged { grid-template-columns: minmax(0, 1fr); }
  .lenses { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .open { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .row { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 1023px) {
  .live__head, .sec__head { grid-template-columns: minmax(0, 1fr); }
  .moment, .moment--phone { grid-template-columns: minmax(0, 1fr); }
  .moment--phone .moment__view { max-width: 380px; }
  .moment__view { position: static; }
  .controls { position: static; }
}
@media (max-width: 759px) {
  :root { --m: 16px; }
  body { font-size: 15px; line-height: 22px; }
  .top { height: 48px; }
  .hero { padding: 32px 0 32px; }
  h1 { font-size: 38px; line-height: 40px; letter-spacing: -0.03em; margin-bottom: 16px; }
  .lead { font-size: 17px; line-height: 26px; }
  .kicker { font-size: 11px; line-height: 16px; margin-bottom: 16px; }
  .parts div { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .said { flex-direction: column; gap: 4px; }
  .scores { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 0; }
  .scores li:nth-child(4) { border-left: 0; padding-left: 0; }
  .scores__n { font-size: 20px; line-height: 24px; }
  .live { padding: 48px 0 64px; }
  .h64 { font-size: 38px; line-height: 40px; letter-spacing: -0.03em; }
  .h38 { font-size: 28px; line-height: 36px; letter-spacing: -0.02em; }
  .pick { gap: 12px; }
  .chip { padding: 0 10px; font-size: 13px; }
  .stage { flex-direction: column; align-items: center; }
  .sec { padding: 64px 0 32px; }
  .sec__head { margin-bottom: 32px; }
  .moment { padding: 32px 0; }
  .strip, .moment--phone .strip { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .row__shots { --h: 300px; gap: 16px 12px; }
  .still--desk { width: 100%; }
  .lenses, .open { grid-template-columns: minmax(0, 1fr); }
  .zoom__body { padding: 12px; }
  .zoom__bar { padding: 8px 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .shot, .shot:hover, .btn, .chip, .strip__f { transition: none; transform: none; }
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
      <div>
        <p class="kicker">Venue console · The gift · 3 December 2026</p>
        <h1>A’s card in C’s envelope.</h1>
        <p class="lead">The hybrid you asked for. <b>Direction A’s white keepsake card, sealed inside Direction C’s envelope with C’s seal.</b> When the couple turn the card over, it lands on the Signal Studio indigo cover, where their code lives.</p>
        <p class="said"><span class="lab">In your words</span><q>When it does turn over … I want it to be the Signal Studio Indigo.</q></p>
      </div>
      <dl class="parts">
        <div><dt class="lab">From A</dt><dd><b>The card.</b> White stock with painted indigo edges, made at the desk as Dara types, and a real turn with weight.</dd></div>
        <div><dt class="lab">From C</dt><dd><b>The envelope and the seal.</b> The year’s next square flies off the shelf and presses it shut. The couple break it open. One seal, on the envelope only.</dd></div>
        <div class="is-indigo"><dt class="lab">The turn</dt><dd><b>The indigo cover.</b> The card’s back is Signal Studio indigo: the wordmark, their names, the mark the seal left, and their code.</dd></div>
      </dl>
      <div class="judged">
        ${scoreStrip}
        <p><b>Judged blind on the first build, before fixes.</b> Five critics found 65 points; a refuter checked 57 and confirmed 50. One fix pass followed, and both gates pass again. Two motion points are only partly met and two small access points remain. It has not been rescored, so these are starting scores, not current ones. <a href="#critique">What changed, and what is still open</a>.</p>
      </div>
    </div>
  </header>

  <section class="live" id="live" aria-labelledby="live-h">
    <div class="wrap">
      <div class="live__head">
        <h2 id="live-h" class="h38">Play it live.</h2>
        <p class="live__how">Both screens are the working hybrid, not a recording. Pick a moment, or use it as Dara and the couple would: type names and press Make their plan, press Show the link and code, open the email, turn the card and copy the code. Replay runs the moment again.</p>
      </div>
      <div class="controls">
        <div class="pick">${picker}</div>
        <div class="acts">
          <button type="button" class="btn is-solid" data-replay><svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5a5.5 5.5 0 1 1-5.2 3.7l1.4.5A4 4 0 1 0 8 4v2L4.8 3.3 8 .5z"/></svg>Replay</button>
          <button type="button" class="btn is-indigo" data-turnall>Turn the card</button>
        </div>
      </div>
      <p class="hint" data-hint aria-live="polite">${esc(hints[DEFAULT])}</p>
      <div class="stage" data-stage>
        <figure class="dev dev--desk" data-dev="desk">
          <figcaption class="dev__bar"><span class="lab">Desk · 1440 × 900 · <span data-scale></span></span><span class="lab dev__now" data-now></span></figcaption>
          <div class="dev__box"><iframe title="The hybrid at the desk, 1440 by 900" width="1440" height="900" allow="clipboard-write"></iframe></div>
        </figure>
        <figure class="dev dev--phone" data-dev="phone">
          <figcaption class="dev__bar"><span class="lab">Phone · 390 × 844 · <span data-scale></span></span><span class="lab dev__now" data-now></span></figcaption>
          <div class="dev__box"><iframe title="The hybrid on a phone, 390 by 844" width="390" height="844" allow="clipboard-write"></iframe></div>
        </figure>
      </div>
      <p class="stage__note">Scaled to fit. Invented data: the code unlocks nothing, and no link leaves this page.</p>
    </div>
  </section>

  <section class="sec" id="moments" aria-labelledby="mo-h">
    <div class="wrap">
      <div class="sec__head">
        <div><p class="kicker">Frame by frame</p><h2 id="mo-h" class="h64">Three moments.</h2></div>
        <p>Each moment as twelve evenly spaced frames from the build, timed in milliseconds. They play at half speed so you can see each beat; the live build above runs at full speed.</p>
      </div>
      ${MOMENTS.map(momentBlock).join("")}
    </div>
  </section>

  <section class="sec" id="stills" aria-labelledby="st-h">
    <div class="wrap">
      <div class="sec__head">
        <div><p class="kicker">Every scene</p><h2 id="st-h" class="h64">At the desk and on a phone.</h2></div>
        <p>Each scene settled, at 1440 × 900 and 390 × 844, with the email at its own width. Select any frame to see it at full size.</p>
      </div>
      ${ROWS.map(stillRow).join("")}
    </div>
  </section>

  <section class="sec" id="critique" aria-labelledby="cr-h">
    <div class="wrap">
      <div class="sec__head">
        <div><p class="kicker">How it was judged</p><h2 id="cr-h" class="h64">Scores before fixes, and what changed.</h2></div>
        <p>Five critics each judged one lens, blind, on the first build. Mean ${fmt(MEAN)}, lowest ${fmt(Math.min(...LENSES.map((l) => l.score)))} on motion. A refuter then tested every point against the build and the brief: 50 confirmed, 7 rejected as taste or already decided. The confirmed points went to one fix pass; the eight smallest access points were not put to the refuter. Afterwards the measured gate passed at 1440, 1280, 768 and 390, and the shoot passed with no console errors or sideways scroll. The hybrid has not been rescored.</p>
      </div>
      <div class="lenses">
        ${LENSES.map((l) => `<section class="lensc" aria-label="${esc(l.name)}">
          <div class="lensc__top"><span class="lab">${esc(l.name)}</span><span class="lensc__n">${fmt(l.score)}</span></div>
          <span class="lensc__bar" aria-hidden="true"><i style="width:${l.score * 10}%"></i></span>
          <ul>${l.fixed.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
        </section>`).join("")}
      </div>
      <h3 class="sub">Still open</h3>
      <ul class="open">${OPEN.map(([b, s]) => `<li><b>${esc(b)}</b><span>${esc(s)}</span></li>`).join("")}</ul>
    </div>
  </section>
</main>
<footer class="foot"><div class="wrap"><p>A design study on invented data. Nothing here is live, sent or merged. Glenmara House, its couples and its code are made up. Email stays switched off; plans go by link and code only.</p></div></footer>

<dialog class="zoom" aria-labelledby="zoom-title">
  <div class="zoom__bar"><span class="lab" id="zoom-title">Full size</span><button type="button" class="btn" data-close>Close</button></div>
  <div class="zoom__body"><img alt=""></div>
</dialog>

<script id="gift-src" type="application/json">${JSON.stringify(live).replace(/</g, "\\u003c")}</script>
<script id="frames" type="application/json">${JSON.stringify(frames).replace(/</g, "\\u003c")}</script>
<script>
(function () {
  var FRAMES = JSON.parse(document.getElementById("frames").textContent);
  var SRC = JSON.parse(document.getElementById("gift-src").textContent);
  var HINTS = ${JSON.stringify(hints)};
  var NAMES = { give: "Give", mint: "Sealed", handover: "Handed over", print: "Print", email: "The email", redeem: "Opened", flipped: "Turned over", start: "Start", gone: "Gone" };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("img[data-frame]").forEach(function (img) { img.src = FRAMES[img.dataset.frame]; });

  /* ── the live hybrid ─────────────────────────────────────────── */
  var stage = document.querySelector("[data-stage]");
  var devs = ["desk", "phone"].map(function (k) {
    var fig = document.querySelector('[data-dev="' + k + '"]');
    return { key: k, fig: fig, box: fig.querySelector(".dev__box"), frame: fig.querySelector("iframe"), w: k === "desk" ? 1440 : 390, h: k === "desk" ? 900 : 844, now: fig.querySelector("[data-now]"), scaleEl: fig.querySelector("[data-scale]"), state: {} };
  });
  function load(dev, q) {
    dev.state = {};
    dev.now.textContent = "";
    dev.frame.srcdoc = SRC.replace('/*__GIFT_Q__*/""', JSON.stringify(q));
  }
  function fit() {
    var W = stage.clientWidth, gap = 24, side = W >= 1000;
    var s, p;
    if (side) { s = (W - gap) / (1440 + 390 * 900 / 844); p = s * 900 / 844; }
    else { s = W / 1440; p = Math.min(1, W / 390); }
    [[devs[0], s], [devs[1], p]].forEach(function (pair) {
      var d = pair[0], k = pair[1];
      d.box.style.width = Math.floor(d.w * k) + "px";
      d.box.style.height = Math.floor(d.h * k) + "px";
      d.frame.style.transform = "scale(" + k + ")";
      d.scaleEl.textContent = Math.round(k * 100) + "%";
      d.fig.style.width = Math.floor(d.w * k) + "px";
    });
  }
  new ResizeObserver(fit).observe(stage);
  fit();

  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-scene]"));
  var hint = document.querySelector("[data-hint]");
  var turnAll = document.querySelector("[data-turnall]");
  var current = "${DEFAULT}";
  function choose(id) {
    var chip = chips.find(function (c) { return c.dataset.scene === id; });
    if (!chip) return;
    current = id;
    chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
    hint.textContent = HINTS[id] || "";
    devs.forEach(function (d) { load(d, chip.dataset.q); });
    updateTurn();
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { choose(c.dataset.scene); }); });
  function send(msg) { devs.forEach(function (d) { try { d.frame.contentWindow.postMessage(Object.assign({ gift: 1 }, msg), "*"); } catch (e) {} }); }
  document.querySelector("[data-replay]").addEventListener("click", function () { send({ type: "replay" }); });
  turnAll.addEventListener("click", function () { var t = devs.filter(function (d) { return d.state.turnable; }); var allBack = t.length && t.every(function (d) { return d.state.face === "back"; }); send({ type: "turn", to: allBack ? "front" : "back" }); });
  function updateTurn() {
    var any = devs.some(function (d) { return d.state.turnable; });
    turnAll.disabled = !any;
    var backs = devs.filter(function (d) { return d.state.turnable && d.state.face === "back"; }).length;
    turnAll.textContent = any && backs === devs.filter(function (d) { return d.state.turnable; }).length ? "Turn it back" : "Turn the card";
  }
  addEventListener("message", function (e) {
    var d = e.data; if (!d || d.gift !== 1) return;
    var dev = devs.find(function (x) { return x.frame.contentWindow === e.source; });
    if (!dev) return;
    if (d.type === "state") {
      dev.state = d;
      dev.now.textContent = (d.scene === "mint" && d.face === "back" ? NAMES.handover : NAMES[d.scene]) || "";
      updateTurn();
    } else if (d.type === "moved") {
      dev.now.textContent = (d.scene === "mint" && d.face === "back" ? NAMES.handover : NAMES[d.scene]) || "";
    } else if (d.type === "go") {
      load(dev, d.q);
    }
  });
  choose(current);

  /* ── the moments: twelve frames, stepped at half speed ─────────── */
  var books = [];
  document.querySelectorAll("[data-flip]").forEach(function (fig) {
    var total = +fig.dataset.total, N = 12, STEP = (total / (N - 1)) * 2, HOLD = 1200;
    var view = fig.querySelector(".moment__img");
    var thumbs = Array.prototype.slice.call(fig.querySelectorAll(".strip__f"));
    var ids = thumbs.map(function (t) { return t.querySelector("img").dataset.frame; });
    var button = fig.querySelector("[data-toggle]"), word = button.querySelector("[data-word]");
    var count = fig.querySelector("[data-count]"), msEl = fig.querySelector("[data-ms]");
    var label = button.getAttribute("aria-label").replace(/^Play /, "");
    var title = fig.querySelector("h3").textContent;
    var book = { fig: fig, i: 0, timer: 0, wanted: false, visible: false };
    function show(i) {
      book.i = i;
      view.src = FRAMES[ids[i]];
      view.alt = title + " Frame " + (i + 1) + " of 12.";
      thumbs.forEach(function (t, j) { if (j === i) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current"); });
      count.textContent = String(i + 1).padStart(2, "0");
      msEl.textContent = Math.round((total * i) / (N - 1));
    }
    function setState(s) {
      fig.dataset.state = s;
      var playing = s === "playing";
      word.textContent = playing ? "Pause" : "Play";
      button.setAttribute("aria-label", (playing ? "Pause " : "Play ") + label);
    }
    function tick() {
      clearTimeout(book.timer);
      if (!book.wanted || !book.visible) return;
      var next = book.i + 1;
      if (next >= N) next = 0;
      book.timer = setTimeout(function () { show(next); tick(); }, book.i === N - 1 ? HOLD : STEP);
    }
    book.play = function () { book.wanted = true; setState("playing"); tick(); };
    book.pause = function () { book.wanted = false; clearTimeout(book.timer); setState("paused"); };
    book.setVisible = function (v) { book.visible = v; if (book.wanted) { if (v) tick(); else clearTimeout(book.timer); } };
    button.addEventListener("click", function () { if (book.wanted) book.pause(); else book.play(); });
    thumbs.forEach(function (t, j) { t.addEventListener("click", function () { book.pause(); show(j); }); });
    show(0);
    setState("paused");
    if (!reduce.matches) book.play();
    books.push(book);
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { var b = books.find(function (x) { return x.fig === e.target; }); if (b) b.setVisible(e.isIntersecting); });
  }, { rootMargin: "64px 0px" });
  books.forEach(function (b) { io.observe(b.fig); });

  /* ── the full-size view ─────────────────────────────────────────── */
  var zoom = document.querySelector(".zoom"), big = zoom.querySelector("img"), ztitle = zoom.querySelector("#zoom-title"), last = null;
  document.querySelectorAll("[data-zoom]").forEach(function (button) {
    button.addEventListener("click", function () {
      last = button;
      var img = button.querySelector("img");
      big.src = FRAMES[button.dataset.zoom];
      big.alt = img.alt;
      ztitle.textContent = img.alt;
      zoom.showModal();
      zoom.querySelector("[data-close]").focus();
    });
  });
  zoom.querySelector("[data-close]").addEventListener("click", function () { zoom.close(); });
  zoom.addEventListener("click", function (e) { if (e.target === zoom || e.target.classList.contains("zoom__body")) zoom.close(); });
  zoom.addEventListener("close", function () { big.removeAttribute("src"); if (last) last.focus(); });

  window.__hybrid = { devs: devs, books: books, choose: choose, get scene() { return current; } };
})();
</script>
</body>
</html>
`;

/* House rules for the words: no em dashes, no exclamation marks in prose. */
const prose = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
if (/\u2014/.test(prose)) { console.error("build-hybrid: an em dash crept into the words"); process.exit(1); }
if (/[A-Za-z]!/.test(prose)) { console.error("build-hybrid: an exclamation mark crept into the words"); process.exit(1); }

await writeFile(path.join(HERE, "hybrid.html"), html, "utf8");
const bytes = Buffer.byteLength(html);
console.log(`hybrid.html written: ${Object.keys(frames).length} frames, live page ${(Buffer.byteLength(live) / 1024).toFixed(0)} KB, total ${(bytes / 1048576).toFixed(2)} MB`);
if (bytes > 8 * 1048576) { console.error("hybrid.html is over 8 MB"); process.exit(1); }
