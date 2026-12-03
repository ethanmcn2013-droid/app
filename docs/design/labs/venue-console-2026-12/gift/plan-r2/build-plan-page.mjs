// Builds the private plan page: one self-contained index.html from gift/plan-r2/PLAN.md.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const [, , GIFT, OUT] = process.argv;
const md = readFileSync(path.join(GIFT, "plan-r2", "PLAN.md"), "utf8").replace(/\r/g, "");
const font = (n) => `data:font/woff2;base64,${readFileSync(path.join(GIFT, "..", "fonts", n)).toString("base64")}`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const lines = md.split("\n");
let i = 0; const out = []; const toc = [];
const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
let title = "";
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim()) { i++; continue; }
  if (l.startsWith("```")) { const b = []; i++; while (i < lines.length && !lines[i].startsWith("```")) b.push(lines[i++]); i++; out.push(`<pre><code>${esc(b.join("\n"))}</code></pre>`); continue; }
  let m;
  if ((m = l.match(/^(#{1,3}) (.*)$/))) {
    const lv = m[1].length, t = m[2];
    if (lv === 1) { title = t; i++; continue; }
    if (lv === 2) { if (t === "Contents") { i++; while (i < lines.length && !lines[i].startsWith("## ") ) { if (lines[i].startsWith("The six")) break; i++; } continue; }
      const num = (t.match(/^(\d+)\. /) || [])[1]; const name = t.replace(/^\d+\. /, "");
      toc.push([slug(t), num || "", name]);
      out.push(`</section><section id="${slug(t)}"><p class="k">${num ? "Section " + num : "Appendix"}</p><h2>${inline(name)}</h2>`); }
    else out.push(`<h3>${inline(t)}</h3>`);
    i++; continue;
  }
  if (l.startsWith("|")) {
    const rows = []; while (i < lines.length && lines[i].startsWith("|")) rows.push(cells(lines[i++]));
    const head = rows[0], body = rows.slice(2);
    const cls = (r) => r.some((c) => /\*\*(Pack|Panel)/.test(c)) ? ' class="is-stop"' : "";
    out.push(`<div class="tw"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr${cls(r)}>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    continue;
  }
  if (l.startsWith("> ")) { const b = []; while (i < lines.length && lines[i].startsWith("> ")) b.push(lines[i++].slice(2)); out.push(`<p class="note">${inline(b.join(" "))}</p>`); continue; }
  if (/^(- |\d+\. )/.test(l)) {
    const ord = /^\d+\. /.test(l); const items = [];
    while (i < lines.length && (/^(- |\d+\. )/.test(lines[i]) || /^ {2,}\S/.test(lines[i]))) {
      if (/^(- |\d+\. )/.test(lines[i])) items.push(lines[i].replace(/^(- |\d+\. )/, "")); else items[items.length - 1] += " " + lines[i].trim();
      i++;
    }
    out.push(`<${ord ? "ol" : "ul"}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${ord ? "ol" : "ul"}>`); continue;
  }
  const p = []; while (i < lines.length && lines[i].trim() && !/^(#|\||```|> |- |\d+\. )/.test(lines[i])) p.push(lines[i++].trim());
  const t = p.join(" ");
  out.push(/^\*\*[^*]+\*\*$/.test(t) ? `<h4>${inline(t.slice(2, -2))}</h4>` : `<p>${inline(t)}</p>`);
}
let body = out.join("\n");
const firstSec = body.indexOf("</section>");
const intro = body.slice(0, firstSec); body = body.slice(firstSec + 10) + "</section>";

const facts = [["6.5", "the lowest seat after round one, against a gate of a unanimous 9.5"], ["7", "workstreams, each with one owner for every finding"], ["22", "build passes for Opus 5.5, one at a time, each reviewed before it lands"], ["4", "rendered packs for the founder, and two blind panels"]];
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gift hybrid: the plan for round two</title>
<style>
@font-face { font-family: "Geist"; src: url(${font("Geist.woff2")}) format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url(${font("GeistMono.woff2")}) format("woff2"); font-weight: 100 900; font-display: swap; }
:root { --ink: #111111; --ink-2: #0f0f10; --paper: #ffffff; --soft: #d4d4d8; --faint: #a1a1aa; --ghost: #71717a; --line: rgba(255,255,255,0.12); --line-2: rgba(255,255,255,0.06); --indigo: #4f46e5; --indigo-on: #6f68ee; }
* { box-sizing: border-box; }
html { background: var(--ink); color: var(--paper); font-family: "Geist", system-ui, sans-serif; font-size: 16px; line-height: 1.5; -webkit-font-smoothing: antialiased; scroll-behavior: smooth; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
body { margin: 0; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 0 32px; }
.k { font-family: "Geist Mono", ui-monospace, monospace; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--faint); margin: 0; }
h1, h2, h3, h4, p { margin: 0; }
h1 { font-size: 56px; line-height: 1.04; letter-spacing: -0.03em; font-weight: 600; max-width: 18ch; }
h2 { font-size: 34px; line-height: 1.1; letter-spacing: -0.02em; font-weight: 600; margin-top: 14px; }
h3 { font-size: 20px; line-height: 1.25; letter-spacing: -0.01em; font-weight: 600; margin-top: 40px; }
h4 { font-family: "Geist Mono", monospace; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--indigo-on); font-weight: 400; margin-top: 28px; }
p { color: var(--soft); max-width: 72ch; margin-top: 14px; }
strong { color: var(--paper); font-weight: 600; }
code { font-family: "Geist Mono", ui-monospace, monospace; font-size: 0.86em; color: var(--paper); background: rgba(255,255,255,0.07); padding: 1px 5px; border-radius: 4px; overflow-wrap: anywhere; }
pre { margin: 20px 0 0; padding: 20px; background: var(--ink-2); border: 1px solid var(--line); border-radius: 8px; overflow-x: auto; }
pre code { background: none; padding: 0; font-size: 13px; line-height: 1.55; color: var(--soft); white-space: pre; overflow-wrap: normal; }
ul, ol { margin: 14px 0 0; padding-left: 20px; color: var(--soft); max-width: 72ch; }
li { margin-top: 6px; } li::marker { color: var(--ghost); }
header.top { padding: 72px 0 56px; border-bottom: 1px solid var(--line); }
.brand { font-weight: 600; letter-spacing: -0.02em; font-size: 17px; margin-bottom: 56px; }
.brand i { display: inline-block; width: 5px; height: 5px; background: var(--indigo-on); margin-left: 1px; }
.lede { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 56px; align-items: end; margin-top: 20px; }
.lede p { font-size: 19px; line-height: 1.45; max-width: 46ch; margin: 0; }
.lede p + p { margin-top: 14px; font-size: 15px; color: var(--faint); }
.facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-bottom: 1px solid var(--line); }
.fact { padding: 32px 24px 32px 0; } .fact + .fact { padding-left: 24px; border-left: 1px solid var(--line-2); }
.fact b { display: block; font-size: 40px; letter-spacing: -0.03em; line-height: 1; font-weight: 600; font-variant-numeric: tabular-nums; }
.fact span { display: block; margin-top: 10px; font-size: 14px; color: var(--faint); max-width: 26ch; }
nav.toc { padding: 28px 0; border-bottom: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 8px; }
nav.toc a { font-size: 13px; color: var(--soft); text-decoration: none; padding: 6px 10px; border: 1px solid var(--line); border-radius: 999px; }
nav.toc a:hover, nav.toc a:focus-visible { color: var(--paper); border-color: var(--faint); outline: none; }
nav.toc a span { font-family: "Geist Mono", monospace; color: var(--ghost); margin-right: 6px; }
section { padding: 72px 0; border-bottom: 1px solid var(--line); }
.note { border-left: 2px solid var(--indigo-on); padding-left: 16px; color: var(--paper); }
.tw { margin-top: 24px; overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: 14px; }
th { text-align: left; font-family: "Geist Mono", monospace; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ghost); font-weight: 400; padding: 0 16px 10px 0; white-space: nowrap; }
td { vertical-align: top; padding: 13px 16px 13px 0; border-top: 1px solid var(--line-2); color: var(--soft); min-width: 5ch; }
td:first-child { color: var(--paper); font-family: "Geist Mono", monospace; font-size: 13px; white-space: nowrap; }
td:nth-child(2) { color: var(--paper); }
tr.is-stop td { border-top-color: var(--indigo-on); }
tr.is-stop td:last-child strong { color: var(--indigo-on); }
footer { padding: 40px 0 72px; } footer p { font-size: 13px; color: var(--ghost); max-width: 80ch; }
@media (max-width: 860px) {
  .wrap { padding: 0 20px; } h1 { font-size: 38px; } h2 { font-size: 28px; }
  header.top { padding: 40px 0 36px; } .brand { margin-bottom: 32px; }
  .lede { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); } .fact { padding: 20px 12px 20px 0; } .fact + .fact { padding-left: 12px; } .fact:nth-child(3) { border-left: 0; padding-left: 0; } .fact b { font-size: 32px; }
  section { padding: 48px 0; } td { min-width: 16ch; } td:first-child { min-width: 0; }
}
</style>
</head>
<body>
<div class="wrap">
<header class="top">
  <div class="brand">Signal Studio<i></i></div>
  <p class="k">Gift hybrid · round two · plan only, nothing built</p>
  <div class="lede">
    <h1>The technical plan for Opus 5.5</h1>
    <div><p>Seven workstreams that close every finding of the round one review, in an order where nothing lands unreviewed and nothing that is the founder's to pick is built before the founder picks it.</p><p>Builder: Opus 5.5. Orchestrator and reviewer: Fable 5.2. Written 3 December 2026 against baseline 89742348.</p></div>
  </div>
</header>
<div class="facts">${facts.map(([b, s]) => `<div class="fact"><b>${b}</b><span>${s}</span></div>`).join("")}</div>
<nav class="toc" aria-label="Sections">${toc.map(([id, n, t]) => `<a href="#${id}">${n ? `<span>${n}</span>` : ""}${esc(t)}</a>`).join("")}</nav>
${body}
<footer><p>This page is built from gift/plan-r2/PLAN.md on branch design/venue-console-gift. The six workstream specs it governs are in gift/plan-r2/specs/. Private.</p></footer>
</div>
</body>
</html>`;
writeFileSync(OUT, html);
console.log("wrote", OUT, html.length, "bytes;", toc.length, "sections; intro dropped:", intro.length);
