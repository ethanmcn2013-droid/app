// One page without the app: the tools in their shadow root, beside a bar as wide as the app's sidebar and under a bar as high as the app's. For the checks, and to try a change without a server.
//   ?leaves=300  the leaves on Seating's tables come that much later, as on a slow line
//   ?side=56     the sidebar folded     ?late=500   the other tools come that much later, as from the network
//   ?theme=light the light look, in a white frame     ?theme=light&frame=ink   the same in the frame the app has today: its sidebar and the edge round the page are ink in both looks (src/components/shell/shell.module.css)
//   ?home=today#home   Home, which stands alone, with one of the weddings in home/samples.js. Nothing of it is kept: every opening is the first.   &kept: as in the app, so what they did and when they last came is there the next time
//   &slow=800    whatever Home asks of the server takes that long     &refuse     and it says no to all of it.   window.__went: where its links have led// In a window below 900 the bar is a drawer, as the app's is.
// window.__ways, set by a check before the page's own scripts run: where the date, the names and the currency are set, { date, name, money }. Without it the words stand there and no link.
// window.__door, set the same way: the way to a server (src/lib/wedding/tools/door.ts), and the wedding it opens with. Without it the sample opens.
// The demo's own checks run in it as they are: document.querySelector and its like also find what stands in the shadow root, and window.__t, WHOLE and CORE are there.
import fs from "node:fs";

const inline = (s) => s.replace(/^import [^\n]*\n/gm, "").replace(/^export /gm, ""), safe = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1"), js = JSON.stringify;

/* The frame, with the app's own measures (shell.module.css): the brand, the page's rows, the wedding's, Settings at the foot. Each colour has a name: dark, light, and the ink sidebar beside a white page */
const INK = "--sb:#141414;--sb-fg:#ececec;--sb-2:#b8b8b8;--sb-3:#8f8f8f;--sb-on:rgba(255,255,255,.1);--sb-point:rgba(255,255,255,.06);--sb-line:#2c2c2c;--sb-mark:#8b87f8";
const SHELL = `*{box-sizing:border-box}html,body{margin:0;height:100%}body{overflow:hidden;font:400 14px/20px system-ui,sans-serif}
.shell{${INK};--page:#1c1c1c;--page-fg:#ececec;--page-3:#8f8f8f;--page-line:#2c2c2c;display:flex;height:100dvh;background:var(--sb);color:var(--page-fg)}
.shell[data-look="light"]{--sb:#fff;--sb-fg:#1f1850;--sb-2:#4d4584;--sb-3:#7f78b0;--sb-on:#efedff;--sb-point:#f6f4ff;--sb-line:#e9e6fa;--sb-mark:#4f46e5;--page:#fff;--page-fg:#1f1850;--page-3:#7f78b0;--page-line:#e9e6fa}.shell[data-look="light"][data-frame="ink"]{${INK}}
.sb{flex:none;display:flex;flex-direction:column;width:248px;padding:10px 10px 8px;color:var(--sb-2);background:var(--sb);font:500 13.5px/20px "Wedding Geist",system-ui,sans-serif;letter-spacing:-.003em}.shell[data-moving] .sb{transition:width 240ms cubic-bezier(.2,.8,.2,1)}.shell[data-folded] .sb{width:56px}
.brand{display:flex;align-items:center;gap:9px;height:36px;margin-bottom:16px;padding:0 8px;overflow:hidden;color:var(--sb-fg);font-size:14px;font-weight:600;letter-spacing:-.01em;white-space:nowrap}.brand svg{flex:none;width:20px;height:20px;color:var(--sb-mark)}
.sb nav,.sb .more{display:grid;gap:1px}.nv,.nx{display:flex;align-items:center;gap:10px;width:100%;height:30px;padding:0 8px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-align:left;white-space:nowrap;overflow:hidden}.nv svg,.nx svg{flex:none;width:16px;height:16px;color:var(--sb-3)}.nv{cursor:pointer}.nv:hover{background:var(--sb-point);color:var(--sb-fg)}.nv[aria-current]{background:var(--sb-on);color:var(--sb-fg)}.nv[aria-current] svg{color:var(--sb-mark)}.nv:focus-visible{outline:2px solid var(--sb-mark);outline-offset:-2px}
.sb .hub{height:24px;margin-top:16px;padding:0 8px;overflow:hidden;color:var(--sb-3);font-size:12px;font-weight:600;line-height:24px;white-space:nowrap}.sb .more{margin-top:auto;padding-top:8px;border-top:1px solid var(--sb-line)}.shell[data-folded] .hub{visibility:hidden}
.main{flex:1;min-width:0;display:flex;flex-direction:column;margin:8px 8px 8px 0;border:1px solid var(--page-line);border-radius:12px;overflow:hidden;background:var(--page)}.bar{flex:none;height:48px;border-bottom:1px solid var(--page-line);padding:14px 16px;font:500 13px/20px "Wedding Geist",system-ui,sans-serif}.bar::before{content:"Mara and Finn\\00a0\\00a0/\\00a0\\00a0";color:var(--page-3);font-weight:400}
.content{flex:1;min-height:0;position:relative;overflow:clip}#tools{position:absolute;inset:0;overflow:clip;--wt-edge:1px}
@media (max-width:899px){.sb{position:fixed;z-index:80;inset:0 auto 0 0;width:min(300px,86vw);transform:translateX(-102%);transition:transform 220ms}.shell[data-drawer] .sb{transform:none}.main{margin:0;border:0;border-radius:0}.shell:not([data-home]) .bar{display:none}#tools{--wt-edge:0px}}`;/* its signs, as the app draws them (sidebar-icon.tsx and shell-icons.tsx) */
const SIGN = { Home: '<path d="M2.75 6.9 7.3 3.1a1.1 1.1 0 0 1 1.4 0l4.55 3.8v5.35a1.5 1.5 0 0 1-1.5 1.5h-7.5a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M6.5 13.75v-2.5a1.5 1.5 0 0 1 3 0v2.5"/>', Tasks: '<rect x="2.75" y="2.75" width="10.5" height="10.5" rx="2.75"/><path d="M5.6 8.15 7.2 9.75l3.2-3.5"/>', Timeline: '<path d="M3.25 4.25h4.25M6.25 8h6.5M4.75 11.75h3"/>',
  Guests: '<path fill="currentColor" fill-opacity=".14" d="M2.75 13a3.25 3.25 0 0 1 6.5 0Z"/><circle cx="6" cy="5.75" r="2"/><path d="M2.75 13a3.25 3.25 0 0 1 6.5 0"/><circle cx="10.75" cy="5.25" r="1.75"/><path d="M10.4 9.3a3 3 0 0 1 2.85 3.2"/>', Money: '<rect fill="currentColor" fill-opacity=".14" x="2.75" y="4.5" width="10.5" height="8.25" rx="1.5"/><path d="M10 7.75h3.25v2.75H10a1.375 1.375 0 0 1 0-2.75Z"/><path d="M4.75 4.5 10.5 2.75l.6 1.75"/>', Seating: '<circle fill="currentColor" fill-opacity=".14" cx="8" cy="8" r="3"/><path d="M8 2.25v.5M13.75 8h-.5M8 13.75v-.5M2.25 8h.5"/>',
  "Run sheet": '<circle fill="currentColor" fill-opacity=".14" cx="8" cy="8" r="5.25"/><path d="M8 5v3l2 1.4"/>',
  Settings: '<path d="M6.81 3.56 6.96 2.09 9.04 2.09 9.19 3.56 10.3 4.02 11.44 3.09 12.91 4.56 11.98 5.7 12.44 6.81 13.91 6.96 13.91 9.04 12.44 9.19 11.98 10.3 12.91 11.44 11.44 12.91 10.3 11.98 9.19 12.44 9.04 13.91 6.96 13.91 6.81 12.44 5.7 11.98 4.56 12.91 3.09 11.44 4.02 10.3 3.56 9.19 2.09 9.04 2.09 6.96 3.56 6.81 4.02 5.7 3.09 4.56 4.56 3.09 5.7 4.02Z"/><circle cx="8" cy="8" r="1.9"/>' };
const sign = (n) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIGN[n]}</svg>`, row = (n) => `<button class="nv">${sign(n)}${n}</button>`, still = (n) => `<span class="nx">${sign(n)}${n}</span>`; // still: a page that isn't here
const SIDE = (has) => `<aside class="sb"><div class="brand"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="10" r="3.25" fill="currentColor"/></svg>Signal Studio</div><div>${row("Home")}<div aria-hidden="true">${["Tasks", "Timeline"].map(still).join("")}</div></div><div class="hub">Wedding hub</div><nav aria-label="Pages">${["Guests", "Money", "Seating", "Run sheet"].filter((n) => has.includes(n)).map(row).join("")}</nav><div class="more" aria-hidden="true">${still("Settings")}</div></aside>`;
export const page = (o, read, font) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Guests</title>
<link rel="icon" href="data:,">
<style>
${o.document((f) => `data:font/woff2;base64,${font(f)}`)}
${SHELL}
</style>
</head>
<body>
<div class="shell">${SIDE(o.tools.map((t) => t.title))}<div class="main"><header class="bar" id="crumb"></header><div class="content"><div id="tools" data-wedding-tools></div></div></div></div>
<script>
{
"use strict";
${["widths", "window", "address", "store", "print", "leaves", "besides", "open"].map((f) => inline(read(`host/${f}.mjs`))).join("\n")}
const PARTS = {
${o.tools.map((t) => `${t.name}: { name: ${js(t.name)}, title: ${js(t.title)}, pictures: [], css: ${safe(js(t.css))}, make: ((ART, DRAWN) => ${safe(t.make)})(${js(t.art.map((a) => `data:image/webp;base64,${a.toString("base64")}`))}, { ${Object.entries(t.drawn).map(([n, text]) => `${n}: async () => ({ default: ${safe(text)} })`).join(", ")} }) }`).join(",\n")}
};
const made = { frameCss: ${safe(js(o.frameCss))}, makeWhole: ${safe(o.frame)}, makeCore: ${safe(o.core)} };
const Q = new URLSearchParams(location.search), $1 = (q) => document.querySelector(q), late = Q.has("late") ? +Q.get("late") : null, bar = $1(".sb"), host = $1("#tools"), rows = [...document.querySelectorAll(".nv")]; if (["56", "60"].includes(Q.get("side"))) $1(".shell").dataset.folded = ""; $1(".shell").dataset.look = Q.get("theme") || "dark"; $1(".shell").dataset.frame = Q.get("frame") || "";
const lit = (name) => { for (const b of rows) { if (b.textContent === PARTS[name].title) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); } $1("#crumb").textContent = PARTS[name].title; };
const WORD = { "#home": "home", "#money": "money", "#seat": "seating", "#room": "seating", "#print": "seating", "#run": "run" }[location.hash.toLowerCase()] || (!location.hash && localStorage.getItem("signal-wedding-part")) || "guests";
const leaves = Uint8Array.from(atob("${fs.readFileSync(new URL("../seating/leaves.webp", import.meta.url)).toString("base64")}"), (c) => c.charCodeAt(0)).buffer, unfold = () => openLeaves(leaves).catch((e) => console.error(e)); if (Q.has("leaves")) setTimeout(unfold, +Q.get("leaves")); else unfold();
/* Home is alone in its frame, and what the server gives along with the wedding is kept here. A row in the bar loads the page anew, as from one page of the app to another */
const HOME = WORD !== "home" ? null : (() => {
  const SAMPLES = (() => { "use strict";
${safe(read("home/samples.js"))}
return HomeSamples; })(), name = SAMPLES.NAMES.includes(Q.get("home")) ? Q.get("home") : SAMPLES.NAMES[0], mara = ${safe(js(o.sample))}, own = SAMPLES.make?.(name, mara) ?? { W: mara, home: { tasks: [], columns: [{ key: "done", name: "Done", done: true }], people: [], moments: [], can: { tick: true, date: true } } }, wait = (x) => new Promise((ok) => setTimeout(() => ok(!Q.has("refuse") && x), +(Q.get("slow") ?? 80)));
  const home = besides(own.home, { today: () => own.W.day.today, tick: wait.bind(null, true), untick: wait.bind(null, true), date: async (iso) => (await wait(true)) ? (tools.day(iso), true) : "That couldn’t be saved. Try once more." });
  return { name, W: own.W, can: own.can, home: Object.defineProperty(home, "sample", { value: name }), store: Q.has("kept") ? keptUnder("home-" + name + ":") : inMemory() };
})(), went = (to) => { (window.__went ||= []).push(to); $1("#crumb").textContent = "goes to " + to; }; if (HOME) $1(".shell").dataset.home = "";
const tools = openTools({ host, made, ...(HOME && { only: "home", home: HOME.home, sample: HOME.W, can: HOME.can }), parts: HOME ? [PARTS.home] : late === null ? Object.values(PARTS).filter((t) => t.name !== "home") : [PARTS[WORD]], leaves: LEAVES, fetch: (name) => new Promise((ok) => setTimeout(() => ok(PARTS[name]), late || 0)), address: byHash(), store: HOME?.store ?? localStorage, door: window.__door ?? null, side: () => (innerWidth < 900 ? 0 : bar.getBoundingClientRect().width), theme: Q.get("theme") || "dark", changed: lit, ways: { ...(!HOME && { menu: () => $1(".shell").toggleAttribute("data-drawer") }), to: (page) => "/mara-and-finn" + page, go: went, ...window.__ways }, failed: (e) => { console.error(e); location.reload(); } });
lit(tools.up || WORD); bar.addEventListener("click", (e) => { const b = e.target.closest(".nv"); if (!b) return; $1(".shell").removeAttribute("data-drawer"); const to = { Home: "home", Seating: "seat", "Run sheet": "run" }[b.textContent] || b.textContent.toLowerCase(); if ((to === "home") !== !!HOME) { location.hash = to; location.reload(); return; } if (b.hasAttribute("aria-current")) { if (!e.detail) tools.enter(); } else tools.open(b.textContent); });
if (HOME) host.addEventListener("click", (e) => { const a = e.composedPath()[0].closest?.("a[href]"); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); went(a.getAttribute("href")); }); // as the app's router takes them

/* ---------- for the checks ---------- */
const root = tools.root, inner = (q) => q.replace(/(^|[\\s,>+~(])(html|body)(?![\\w-])/g, "$1wt-$2").replace(/:root(?![\\w-])/g, "[data-my-root]"), own = (o, k, d) => Object.defineProperty(o, k, { configurable: true, ...d }), was = {}; for (const k of ["querySelector", "querySelectorAll", "getElementById", "elementFromPoint", "elementsFromPoint", "getAnimations"]) was[k] = document[k].bind(document);
const active = Object.getOwnPropertyDescriptor(Document.prototype, "activeElement").get.bind(document);
own(document, "querySelector", { value: (q) => root.querySelector(inner(q)) || was.querySelector(q) }); own(document, "querySelectorAll", { value: (q) => [...root.querySelectorAll(inner(q)), ...was.querySelectorAll(q)] }); own(document, "getElementById", { value: (id) => root.getElementById(id) || was.getElementById(id) });
own(document, "elementFromPoint", { value: (x, y) => { const e = was.elementFromPoint(x, y); return e === host ? root.elementFromPoint(x, y) : e; } }); own(document, "elementsFromPoint", { value: (x, y) => { const l = was.elementsFromPoint(x, y); return l[0] === host ? root.elementsFromPoint(x, y) : l; } }); own(document, "getAnimations", { value: () => [...new Set([...was.getAnimations(), ...root.getAnimations()])] });
own(document, "activeElement", { get: () => { const e = active(); return e === host ? root.activeElement : e && e !== real.body ? e : tools.D.body; } });
const real = { body: document.body, html: document.documentElement }; own(document, "body", { get: () => tools.D.body }); own(document, "documentElement", { get: () => tools.D.documentElement }); if (root.getSelection) own(window, "getSelection", { value: () => root.getSelection() });
for (const k of ["__t", "__scenes", "__scene", "__plans"]) own(window, k, { get: () => tools.W[k], set: (v) => { tools.W[k] = v; } });
Object.assign(window, { WHOLE: tools.WHOLE, CORE: tools.CORE, TOOLS: tools, fold: (on, moving = false) => { $2(".shell").toggleAttribute("data-moving", moving); $2(".shell").toggleAttribute("data-folded", on); tools.sidebar(); } }); const $2 = was.querySelector;
new ResizeObserver(() => tools.sidebar()).observe(host); // as the app does it (src/components/app/wedding/tools/tools-host.tsx)
}
</script>
</body>
</html>
`;
