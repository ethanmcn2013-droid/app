// Her page, made ready for the app out of what stands beside this file.
//   node wedding-tools/hers/build.mjs   makes wedding-tools/made/hers.js. `pnpm wedding-tools` calls it, as it does for the page a guest gets (reply/build.mjs)
//   import { makeHers } from "../made/hers.js"      makeHers() gives { screen(sheet, head, { rev, zone, worker }), sorry(why, head), css, draw, worker }: see server.js
// It holds the drawing twice: for the server, which makes the first screen with it, and as one small script for the phone, which takes over from there. Run sheet takes draw.js and hers.css as they are, as two more of its own parts.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), app = process.env.WEDDING_APP || path.join(here, "../.."), at = (...p) => path.join(here, "..", ...p), need = createRequire(path.join(app, "package.json")), esbuild = createRequire(need.resolve("tsx"))("esbuild"); // WEDDING_APP: where the app is, for a copy of the tools that doesn't lie in it
const read = (f) => fs.readFileSync(path.join(here, f), "utf8").replace(/\r\n/g, "\n");
/** What runs on the phone, as it is read. */
export const phone = () => ["draw.js", "gone.js", "way.js", "start.js"].map(read).join("\n");
/** What runs on the server, as it is read. */
export const server = () => ["draw.js", "gone.js", "server.js"].map(read).join("\n");
/* A phone from 2022 knows all of it. An older one gets the same page without the sizes that go by the box (hers.css has others for it) */
const FOR = { target: ["safari14", "chrome90", "firefox90"], supported: { destructuring: true } }, inPage = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--").trim();
const small = async (js, o = {}) => { const r = await esbuild.transform(js, { minify: true, treeShaking: true, format: "iife", legalComments: "none", charset: "utf8", ...FOR, ...o }); if (r.warnings.length) throw new Error(r.warnings.map((w) => `${w.text} (${w.location?.lineText?.slice(0, 80)})`).join("\n")); return inPage(r.code); };
const styles = async (l, o = (t) => t) => (await esbuild.transform(o(l.map(read).join("\n")), { loader: "css", minify: true, ...FOR })).code.trim(), byPhone = (t) => t.replace(/^\.hers\[data-look="dark"\] \{[^}]*\}/m, ""); // on her own page the look is the phone's, so what is only for the drawn phone in the tool stays at home
/* Geist in the pieces that next/font makes of it: the same list as in reply/build.mjs */
const PIECES = [
  ["latin", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"],
  ["latin-ext", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF"],
  ["vietnamese", "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB"],
  ["cyrillic", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"], ["cyrillic-ext", "U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F"],
];
const letters = () => PIECES.map(([name, range]) => ({ name, range, from: range.split(",").map((r) => r.slice(2).split("-").map((x) => parseInt(x, 16))).map(([a, b = a]) => [a, b]), data: fs.readFileSync(path.join(app, "public", "fonts", `geist-${name}.woff2`)).toString("base64") }));
const hash = (js) => `sha256-${createHash("sha256").update(js).digest("base64")}`;
/** Everything there is, and `text`: the file made/hers.js. */
export const all = async () => {
  const first = await small(read("first.js"), { format: undefined, target: "es2015" }), script = await small(phone()), css = await styles(["hers.css", "page.css"], byPhone), look = await styles(["hers.css"]), worker = await small(read("worker.js")), js = JSON.stringify;
  const text = `/* made by wedding-tools/hers/build.mjs out of the parts beside it. Change those */\nconst CSS = ${js(css)}, LOOK = ${js(look)}, FIRST = ${js(first)}, SCRIPT = ${js(script)}, WORKER = ${js(worker)}, HASHES = ${js([hash(first), hash(script)])}, LETTERS = ${js(letters())};\n/** The page of whoever has the sheet */\nexport const makeHers = () => {\n"use strict";\n${server()}\n};\n`;
  return { first, script, css, worker, text };
};
/** made/hers.js, written in one go, and not at all when nothing is new. */
export const make = async (to = at("made", "hers.js")) => { const o = await all(); if (!fs.existsSync(to) || fs.readFileSync(to, "utf8") !== o.text) { fs.mkdirSync(path.dirname(to), { recursive: true }); const half = `${to}.${process.pid}.half`; fs.writeFileSync(half, o.text); try { fs.renameSync(half, to); } catch (e) { fs.rmSync(half, { force: true }); if (!fs.existsSync(to) || fs.readFileSync(to, "utf8") !== o.text) throw e; } } return o; };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const t0 = performance.now(); make().then((o) => console.log(`her page: script ${Math.round(o.script.length / 1024)}, styles ${Math.round(o.css.length / 1024)} KB, ${Math.round(performance.now() - t0)} ms`)); }
