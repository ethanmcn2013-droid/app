// One page without the app: the tools in their shadow root, beside a bar as wide as the app's sidebar and under a bar as high as the app's. For the checks, and to try a change without a server.
//   ?leaves=300  the leaves on Seating's tables come that much later, as on a slow line
//   ?side=56     the sidebar folded     ?late=500   the two other tools come that much later, as from the network     ?theme=light
// In a window below 900 the bar is a drawer, as the app's is.
// window.__ways, set by a check before the page's own scripts run: where the date, the names and the currency are set, { date, name, money }. Without it the words stand there and no link.
// window.__door, set the same way: the way to a server (src/lib/wedding/tools/door.ts), and the wedding it opens with. Without it the sample opens.
// The demo's own checks run in it as they are: document.querySelector and its like also find what stands in the shadow root, and window.__t, WHOLE and CORE are there.
import fs from "node:fs";

const inline = (s) => s.replace(/^import [^\n]*\n/gm, "").replace(/^export /gm, ""), safe = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1"), js = JSON.stringify;

const SHELL = `*{box-sizing:border-box}html,body{margin:0;height:100%}body{overflow:hidden;font:400 14px/20px system-ui,sans-serif}
.shell{display:flex;height:100dvh;background:#141414;color:#ececec}.sb{flex:none;width:248px;padding:12px 10px 10px}.shell[data-moving] .sb{transition:width 240ms cubic-bezier(.2,.8,.2,1)}.shell[data-folded] .sb{width:56px}
.sb nav{display:grid;gap:1px}.nv{height:30px;padding:0 8px;border:0;border-radius:6px;background:none;color:rgba(255,255,255,.62);font:inherit;text-align:left;overflow:hidden}.nv[aria-current]{background:rgba(255,255,255,.1);color:#ececec}.nv:focus-visible{outline:2px solid #fff;outline-offset:-2px}
.main{flex:1;min-width:0;display:flex;flex-direction:column;margin:8px 8px 8px 0;border:1px solid #2c2c2c;border-radius:12px;overflow:hidden;background:#1c1c1c}.bar{flex:none;height:48px;border-bottom:1px solid #2c2c2c;padding:13px 16px}
.content{flex:1;min-height:0;position:relative;overflow:clip}#tools{position:absolute;inset:0;overflow:clip;--wt-edge:1px}
@media (max-width:899px){.sb{position:fixed;z-index:80;inset:0 auto 0 0;width:min(300px,86vw);background:#141414;transform:translateX(-102%);transition:transform 220ms}.shell[data-drawer] .sb{transform:none}.main{margin:0;border:0;border-radius:0}.bar{display:none}#tools{--wt-edge:0px}}`;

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
<div class="shell"><aside class="sb"><nav aria-label="Pages"><button class="nv">Guests</button><button class="nv">Money</button><button class="nv">Seating</button><button class="nv">Run sheet</button></nav></aside><div class="main"><header class="bar" id="crumb"></header><div class="content"><div id="tools" data-wedding-tools></div></div></div></div>
<script>
{
"use strict";
${["widths", "window", "address", "store", "print", "leaves", "open"].map((f) => inline(read(`host/${f}.mjs`))).join("\n")}
const PARTS = {
${o.tools.map((t) => `${t.name}: { name: ${js(t.name)}, title: ${js(t.title)}, pictures: [], css: ${safe(js(t.css))}, make: ((ART) => ${safe(t.make)})(${js(t.art.map((a) => `data:image/webp;base64,${a.toString("base64")}`))}) }`).join(",\n")}
};
const made = { frameCss: ${safe(js(o.frameCss))}, makeWhole: ${safe(o.frame)}, makeCore: ${safe(o.core)} };
const Q = new URLSearchParams(location.search), $1 = (q) => document.querySelector(q), late = Q.has("late") ? +Q.get("late") : null, bar = $1(".sb"), host = $1("#tools"), rows = [...document.querySelectorAll(".nv")]; if (["56", "60"].includes(Q.get("side"))) $1(".shell").dataset.folded = "";
const lit = (name) => { for (const b of rows) { if (b.textContent === PARTS[name].title) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); } $1("#crumb").textContent = PARTS[name].title; };
const WORD = { "#money": "money", "#seat": "seating", "#room": "seating", "#print": "seating", "#run": "run" }[location.hash.toLowerCase()] || (!location.hash && localStorage.getItem("signal-wedding-part")) || "guests";
const leaves = Uint8Array.from(atob("${fs.readFileSync(new URL("../seating/leaves.webp", import.meta.url)).toString("base64")}"), (c) => c.charCodeAt(0)).buffer, unfold = () => openLeaves(leaves).catch((e) => console.error(e)); if (Q.has("leaves")) setTimeout(unfold, +Q.get("leaves")); else unfold();
const tools = openTools({ host, made, parts: late === null ? Object.values(PARTS) : [PARTS[WORD]], leaves: LEAVES, fetch: (name) => new Promise((ok) => setTimeout(() => ok(PARTS[name]), late || 0)), address: byHash(), store: localStorage, door: window.__door ?? null, side: () => (innerWidth < 900 ? 0 : bar.getBoundingClientRect().width), theme: Q.get("theme") || "dark", changed: lit, ways: { menu: () => $1(".shell").toggleAttribute("data-drawer"), ...window.__ways }, failed: (e) => { console.error(e); location.reload(); } });
lit(tools.up || WORD); bar.addEventListener("click", (e) => { const b = e.target.closest(".nv"); if (!b) return; $1(".shell").removeAttribute("data-drawer"); if (b.hasAttribute("aria-current")) { if (!e.detail) tools.enter(); } else tools.open(b.textContent); });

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
