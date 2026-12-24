/* node experience/venue-console/build.mjs [outfile]   One self-contained page from src/. */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
// A task checkout may have no node_modules of its own: use the main checkout's.
const mods = [resolve(here, "../../node_modules"), resolve(here, "../../../../../app/node_modules")].find((p) => existsSync(join(p, "react")));
if (!mods) throw new Error("Install dependencies first: corepack pnpm install --frozen-lockfile");
const pnpm = join(mods, ".pnpm");
const newest = readdirSync(pnpm).filter((n) => /^esbuild@\d/.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
const require = createRequire(pathToFileURL(join(pnpm, newest, "node_modules/esbuild/package.json")));
const esbuild = require("esbuild");
const js = await esbuild.build({ entryPoints: [join(here, "src/app.tsx")], bundle: true, write: false, format: "iife", target: "es2022", jsx: "automatic", minify: true, legalComments: "none", nodePaths: [mods], define: { "process.env.NODE_ENV": '"production"' }, charset: "utf8" });
const font = readFileSync(join(here, "fonts/Geist-Variable.woff2")).toString("base64");
const css = readFileSync(join(here, "src/style.css"), "utf8").replace("FONT_DATA", `data:font/woff2;base64,${font}`).replace("SEAL_FONT", `data:font/woff2;base64,${readFileSync(join(here, "fonts/Cormorant-Seal.woff2")).toString("base64")}`);
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Venue console</title>
<meta name="claude:search" content="A working demo of the Signal Studio venue console, where a wedding venue sees how many couples are planning on an activity heat map, builds room layouts and publishes them to couples, makes its own seal, and manages its team. Dark interface with white tables and an indigo seal. All names and figures are invented.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${css}
</style>
</head>
<body>
<div id="root"></div>
<script>
${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}
</script>
</body>
</html>
`;
const out = process.argv[2] ? resolve(process.argv[2]) : join(here, "dist/index.html");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, Math.round(html.length / 1024) + " KB");
