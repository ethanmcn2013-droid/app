// node experience/timeline-demo/build.mjs   makes public/demo/timeline/index.html from the parts here
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const here = path.join(path.dirname(fileURLToPath(import.meta.url)), "parts"), read = (f) => fs.readFileSync(path.join(here, f), "utf8").replace(/\r\n/g, "\n");
const PARTS = ["data.js", "motion.js", "reel.js", "words.js", "line.js", "viewer.js", "sheet.js", "page.js"].filter((f) => fs.existsSync(path.join(here, f)));
for (const f of PARTS) new vm.Script(`(()=>{${read(f)}\n})`, { filename: f });
const js = PARTS.map((f) => `/* --- ${f} --- */\n${read(f)}`).join("\n").replace(/<\/script/g, "<\\/script");
fs.writeFileSync(path.join(here, "../../../public/demo/timeline/index.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Mara &amp; Finn · Timeline</title>
<meta name="robots" content="noindex">
<base href="/demo/timeline/">
<link rel="icon" href="/favicon.ico">
<style>
${read("style.css")}
</style>
</head>
<body>
<div id="root"></div>
<script>
(() => {
"use strict";
${js}
START();
window.__t = { S, Move, View, Way, Demo, get line() { return Line; }, step: (ms) => { for (let t = 0; t < ms; t += 1000 / 60) tick(1 / 60); } };
})();
</script>
</body>
</html>
`);
console.log("made index.html");
