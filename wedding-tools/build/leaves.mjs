// Makes seating/leaves.webp, the leaves of Seating's tables, a frame for each tree. How each is made: leaves-make.mjs. How it is read: host/leaves.mjs
//   node wedding-tools/build/leaves.mjs     after a change to a leaf. It needs a browser (Playwright's, or Chrome with CHANNEL=chrome)
import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test"; import sharp from "sharp";
import { all } from "../build.mjs"; import { TREES } from "../host/leaves.mjs"; import { make } from "./leaves-make.mjs"; import { page } from "./page.mjs";

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "leaves-")), file = path.join(folder, "index.html"), hook = "window.__t = { S: Object", html = page(all({ hooks: true }), (f) => fs.readFileSync(at(f), "utf8"), () => "");
assert.equal(html.split(hook).length, 2, "Seating's door for the checks"); fs.writeFileSync(file, html.replace(hook, () => hook.replace("{", "{ PRINT,")));
const b = await chromium.launch({ channel: process.env.CHANNEL || undefined });
try {
  const p = await b.newPage(); await p.goto(`${pathToFileURL(file).href}#seat`); const bytes = await make(p, sharp);
  fs.writeFileSync(at("seating/leaves.webp"), bytes); console.log(`${TREES.length} leaves, ${Math.round(bytes.length / 1024)} KB`);
} finally { await b.close(); fs.rmSync(file); fs.rmdirSync(folder); }
