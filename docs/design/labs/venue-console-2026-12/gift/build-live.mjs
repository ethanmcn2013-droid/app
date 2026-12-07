// Build the founder's desktop review page for the gift hybrid, in one
// self-contained file: gift/live.html.
//
//   node gift/build-live.mjs
//
// The page carries the live hybrid itself (gift-h.html, with Geist and Geist
// Mono inlined, run in one srcdoc frame at desktop size) and a scene picker in
// the order of the journey. No stills and no strips: the motion is there to be
// played. Nothing on the page loads from anywhere, and the build needs no
// browser.
//
// A srcdoc frame has no query string and cannot rewrite its address, so the
// build makes three changes to its copy of gift-h.html (the source file is
// never touched): the two font URLs become data URIs; the page reads its query
// from window.__GIFT_Q__; and a small bridge script reports scene changes to
// the review page, keeps links inside the frame and lets Replay call the
// page's own API.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONTS = path.join(HERE, "..", "fonts");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ── the live page, made self-contained ─────────────────────────────── */
const font = async (file) => `data:font/woff2;base64,${(await readFile(path.join(FONTS, file))).toString("base64")}`;
const geist = await font("Geist.woff2");
const geistMono = await font("GeistMono.woff2");

let live = await readFile(path.join(HERE, "gift-h.html"), "utf8");
function swap(from, to) {
  if (!live.includes(from)) { console.error(`build-live: expected to find ${JSON.stringify(from)} in gift-h.html`); process.exit(1); }
  live = live.split(from).join(to);
}
swap('url("../fonts/Geist.woff2")', `url("${geist}")`);
swap('url("../fonts/GeistMono.woff2")', `url("${geistMono}")`);
swap("new URLSearchParams(location.search)", 'new URLSearchParams(typeof window.__GIFT_Q__ === "string" ? window.__GIFT_Q__ : location.search)');

const BRIDGE = `<script>
/* Review-page bridge, added by build-live.mjs. Not part of the design. */
(function () {
  window.__GIFT_Q__ = /*__GIFT_Q__*/"";
  function post(m) { m.gift = 1; try { parent.postMessage(m, "*"); } catch (e) {} }
  addEventListener("error", function (e) { post({ type: "error", message: String(e.message || e) }); });
  function sceneOf(u) { var m = /[?&]scene=([a-z-]+)/.exec(String(u || "")); return m ? m[1] : null; }
  /* The frame has no address of its own to rewrite: report the move instead. */
  var moved = function (s, t, u) { var sc = sceneOf(u); if (sc) post({ type: "moved", scene: sc }); };
  try { history.replaceState = moved; history.pushState = moved; } catch (e) {}
  /* Links stay inside the frame. A link the page does not handle itself asks
     the review page to load that scene. A web link never opens: this is a
     study, and the email's link carries a code. */
  function keep(e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/^(https?:|mailto:)/i.test(h)) { e.preventDefault(); return; }
    if (h.charAt(0) === "?") {
      e.preventDefault();
      if (e.type === "click" && !a.hasAttribute("data-go") && !a.hasAttribute("data-start") && !a.hasAttribute("data-act")) post({ type: "go", q: h.replace(/&amp;/g, "&") });
    }
  }
  document.addEventListener("click", keep, true);
  document.addEventListener("auxclick", keep, true);
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== parent || !d || d.gift !== 1 || !window.__gift) return;
    if (d.type === "replay") window.__gift.replay();
  });
  addEventListener("DOMContentLoaded", function () { if (window.__gift) post({ type: "moved", scene: window.__gift.scene }); });
})();
</script>`;
swap('<meta charset="utf-8">', '<meta charset="utf-8">\n' + BRIDGE);

/* ── the journey, in order ──────────────────────────────────────────── */
const SCENES = [
  { group: "At the venue’s desk", items: [
    ["give", "?scene=give", "Give", "Type two names and a date. Try a couple who already have a plan (Clodagh & Marcus), or a date like 6/10/28. Then press Make their plan."],
    ["mint", "?scene=mint", "Seal it", "Plays on load: the envelope is sealed and a square flies to the shelf. Replay plays it again."],
    ["handover", "?scene=handover", "Hand over", "The envelope stays sealed. Copy a message, read the code out, show the couple, or print. Change their names or take it back from here."],
    ["show", "?scene=handover&show=1", "Show the couple", "The screen turned towards the couple. Close or Escape returns."],
    ["print", "?scene=print", "Print", "The printed card."],
    ["register", "?scene=register&arrive=done", "After Done", "A stand-in for the register, after Done on the handover."],
    ["register-started", "?scene=register&started=1", "Next visit", "The same stand-in two days later: one plan started, with the day."],
  ] },
  { group: "The couple", items: [
    ["email", "?scene=email", "The email", "Designed for when email is switched on. Its button opens the couple’s page."],
    ["redeem", "?scene=redeem&idle=off", "Sealed", "The envelope waits. Click anywhere on it to open it. Replay seals it again."],
    ["redeem-idle", "?scene=redeem", "Opens by itself", "The same page, left alone: it opens after four seconds."],
    ["opened", "?scene=redeem&opened=1", "Opened", "The card out, with the seal resting on it. Press Turn it over, or Start your plan."],
    ["flipped", "?scene=flipped", "The cover", "The back of the card: the cover of their plan, with the code."],
    ["start", "?scene=start", "Start", "Replay plays the hand-off: the card’s paper becomes the page."],
    ["gone", "?scene=gone", "Gone", "The kind dead end, for a plan that was taken back."],
  ] },
];
const DEFAULT = "redeem";
const picker = SCENES.map((g) => `<div class="pick__group" role="group" aria-label="${esc(g.group)}">
  <span class="lab pick__lab">${esc(g.group)}</span>
  <div class="pick__row">${g.items.map(([id, q, label]) => `<button type="button" class="chip" data-scene="${id}" data-q="${esc(q)}" aria-pressed="${id === DEFAULT}">${esc(label)}</button>`).join("")}</div>
</div>`).join("");
const hints = Object.fromEntries(SCENES.flatMap((g) => g.items.map(([id, , , hint]) => [id, hint])));

/* ── what the page says about the work (edited by hand at each build) ── */
let notes = { changed: [], yours: [], parked: [] };
try { notes = JSON.parse(await readFile(path.join(HERE, "live-notes.json"), "utf8")); } catch { /* no notes yet */ }
let counts = "";
try {
  const rep = JSON.parse(await readFile(path.join(HERE, "gate", "report.json"), "utf8"));
  const rows = rep.results || rep.rows || [];
  const n = (s) => rows.filter((r) => r.status === s && !r.logged).length;
  counts = `${n("pass")} of ${rows.filter((r) => !r.logged).length} measured readings pass at desktop.`;
} catch { /* no report */ }
const list = (items) => items.map((t) => `<li>${esc(t)}</li>`).join("");
const embed = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The venue’s gift · live at desktop</title>
<meta name="claude:search" content="A design review page for a wedding venue gift flow. It runs the working prototype in one desktop frame: pick a scene, such as the sealed envelope, the card or its cover, and play it. Dark page with a scene picker, a size switch and a replay button, plus notes on what changed and what is not done.">
<style>
@font-face { font-family: "Geist"; src: url("${geist}") format("woff2"); font-weight: 100 900; font-display: block; }
@font-face { font-family: "Geist Mono"; src: url("${geistMono}") format("woff2"); font-weight: 100 900; font-display: block; }
:root {
  --bg: #111111; --canvas: #0f0f10; --raised: #161618;
  --fg: #ffffff; --fg2: rgba(255, 255, 255, 0.72); --fg3: rgba(255, 255, 255, 0.6);
  --rule: rgba(255, 255, 255, 0.16); --rule2: rgba(255, 255, 255, 0.36); --fill: rgba(255, 255, 255, 0.08);
  --indigo: #4f46e5; --acc: #6f68ee;
  --sans: "Geist", ui-sans-serif, system-ui, sans-serif; --mono: "Geist Mono", ui-monospace, monospace;
  --m: 48px;
}
* { box-sizing: border-box; }
html { background: var(--bg); }
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--sans); font-weight: 400; font-size: 16px; line-height: 24px; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
::selection { background: var(--indigo); color: var(--fg); }
:focus-visible { outline: 2px solid var(--acc); outline-offset: 4px; border-radius: 4px; }
.wrap { max-width: 1536px; margin: 0 auto; padding: 0 var(--m); }
.lab { font-family: var(--mono); font-size: 11px; line-height: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); }
.top { padding-block: 40px 28px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 48px; align-items: end; }
.kicker { font-family: var(--mono); font-size: 13px; line-height: 20px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); margin: 0 0 16px; }
h1 { font-weight: 600; font-size: 44px; line-height: 48px; letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
.top p { margin: 0; color: var(--fg2); font-size: 15px; line-height: 22px; }
.bar { position: sticky; top: 0; z-index: 2; background: var(--bg); border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.bar__in { display: flex; flex-wrap: wrap; gap: 8px 32px; align-items: center; padding-block: 12px; }
.pick__group { display: flex; align-items: center; gap: 12px; min-width: 0; }
.pick__lab { white-space: nowrap; }
.pick__row { display: flex; flex-wrap: wrap; gap: 2px; }
.chip { appearance: none; min-height: 36px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--fg2); font: 400 14px/20px var(--sans); cursor: pointer; white-space: nowrap; }
.chip:hover { color: var(--fg); background: var(--fill); }
.chip[aria-pressed="true"] { background: var(--fg); color: #111111; font-weight: 600; }
.ctl { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; justify-content: space-between; padding: 16px 0 12px; }
.ctl__hint { margin: 0; color: var(--fg2); font-size: 15px; line-height: 22px; max-width: 72ch; min-height: 44px; }
.ctl__btns { display: flex; gap: 8px; align-items: center; }
.btn { appearance: none; min-height: 40px; padding: 0 16px; border-radius: 8px; border: 1px solid var(--rule2); background: transparent; color: var(--fg); font: 600 14px/20px var(--sans); cursor: pointer; }
.btn:hover { background: var(--fill); }
.btn[aria-pressed="true"] { background: var(--fg); color: #111111; border-color: var(--fg); }
.stage { padding: 0 0 16px; }
.dev { margin: 0 auto; }
.dev__box { position: relative; overflow: hidden; border-radius: 12px; background: var(--canvas); box-shadow: 0 0 0 1px var(--rule), 0 40px 120px -40px rgba(0, 0, 0, 0.8); }
.dev__box iframe { position: absolute; left: 0; top: 0; border: 0; transform-origin: 0 0; background: var(--bg); }
.dev__cap { display: flex; justify-content: space-between; gap: 16px; padding: 10px 2px 0; }
.err { color: #fca5a5; }
.notes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; padding: 40px 0 72px; border-top: 1px solid var(--rule); margin-top: 32px; }
.notes h2 { font-weight: 600; font-size: 20px; line-height: 28px; letter-spacing: -0.01em; margin: 8px 0 12px; }
.notes ul { margin: 0; padding: 0; list-style: none; }
.notes li { color: var(--fg2); font-size: 15px; line-height: 22px; padding: 10px 0; border-top: 1px solid var(--rule); }
@media (max-width: 1000px) {
  :root { --m: 20px; }
  .top { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  h1 { font-size: 32px; line-height: 36px; }
  .notes { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .pick__group { flex-wrap: wrap; }
}
</style>
</head>
<body>
<header class="wrap top">
  <div>
    <p class="kicker">The venue’s gift · round two · desktop</p>
    <h1>The real file, running. Pick a scene and play it.</h1>
  </div>
  <p>This is the hybrid itself, not pictures of it. Everything works: type in the form, click the envelope, turn the card. It is built for a desk, so it is shown at desktop size and scaled to fit your window. ${esc(counts)}</p>
</header>

<nav class="bar" aria-label="Scenes"><div class="wrap bar__in">${picker}</div></nav>

<main class="wrap">
  <div class="ctl">
    <p class="ctl__hint" data-hint aria-live="polite"></p>
    <div class="ctl__btns">
      <button type="button" class="btn" data-size="1440x900" aria-pressed="true">1440 × 900</button>
      <button type="button" class="btn" data-size="1280x720" aria-pressed="false">1280 × 720</button>
      <button type="button" class="btn" data-replay>Replay</button>
    </div>
  </div>
  <section class="stage" data-stage aria-label="The gift, live">
    <figure class="dev" data-dev>
      <div class="dev__box"><iframe title="The gift hybrid, live at desktop size" allow="clipboard-write"></iframe></div>
      <figcaption class="dev__cap"><span class="lab" data-now></span><span class="lab" data-scale></span></figcaption>
    </figure>
  </section>

  <section class="notes" aria-label="Notes on the build">
    <div><p class="lab">Round two</p><h2>What changed</h2><ul>${list(notes.changed)}</ul></div>
    <div><p class="lab">Waiting on you</p><h2>Yours to decide</h2><ul>${list(notes.yours)}</ul></div>
    <div><p class="lab">Said plainly</p><h2>Not done</h2><ul>${list(notes.parked)}</ul></div>
  </section>
</main>

<script type="application/json" id="gift-src">${embed(live)}</script>
<script>
(function () {
  var SRC = JSON.parse(document.getElementById("gift-src").textContent);
  var HINTS = ${embed(hints)};
  var stage = document.querySelector("[data-stage]");
  var fig = document.querySelector("[data-dev]");
  var box = fig.querySelector(".dev__box"), frame = fig.querySelector("iframe");
  var now = fig.querySelector("[data-now]"), scaleEl = fig.querySelector("[data-scale]");
  var hint = document.querySelector("[data-hint]");
  var W = 1440, H = 900, q = "";
  function load(next) {
    q = next; now.textContent = ""; now.classList.remove("err");
    frame.srcdoc = SRC.replace('/*__GIFT_Q__*/""', JSON.stringify(q));
  }
  function fit() {
    var avail = stage.clientWidth, room = Math.max(360, window.innerHeight - 190);
    var k = Math.min(1, avail / W, room / H);
    frame.width = W; frame.height = H;
    frame.style.width = W + "px"; frame.style.height = H + "px";
    frame.style.transform = "scale(" + k + ")";
    box.style.width = Math.floor(W * k) + "px"; box.style.height = Math.floor(H * k) + "px";
    fig.style.width = Math.floor(W * k) + "px";
    scaleEl.textContent = W + " × " + H + " at " + Math.round(k * 100) + "%";
  }
  new ResizeObserver(fit).observe(stage);
  addEventListener("resize", fit);
  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-scene]"));
  function choose(id) {
    var chip = chips.find(function (c) { return c.dataset.scene === id; });
    if (!chip) return;
    chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
    hint.textContent = HINTS[id] || "";
    load(chip.dataset.q);
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { choose(c.dataset.scene); }); });
  var sizes = Array.prototype.slice.call(document.querySelectorAll("[data-size]"));
  sizes.forEach(function (b) { b.addEventListener("click", function () {
    var p = b.dataset.size.split("x"); W = +p[0]; H = +p[1];
    sizes.forEach(function (s) { s.setAttribute("aria-pressed", String(s === b)); });
    fit(); load(q);
  }); });
  document.querySelector("[data-replay]").addEventListener("click", function () {
    try { frame.contentWindow.postMessage({ gift: 1, type: "replay" }, "*"); } catch (e) {}
  });
  addEventListener("message", function (e) {
    var d = e.data; if (!d || d.gift !== 1 || e.source !== frame.contentWindow) return;
    if (d.type === "moved") { now.classList.remove("err"); now.textContent = "Scene: " + d.scene; }
    else if (d.type === "go") load(d.q);
    else if (d.type === "error") { now.classList.add("err"); now.textContent = "Page error: " + d.message; }
  });
  fit();
  choose("${DEFAULT}");
})();
</script>
</body>
</html>
`;

const out = path.join(HERE, "live.html");
await writeFile(out, html);
console.log(`build-live: wrote ${path.relative(process.cwd(), out)} (${Math.round(html.length / 1024)} KB)`);
