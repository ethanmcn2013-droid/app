// The leaves of Seating's tables, painted with Seating's own brush (seating/print.js) and put into one picture, a frame for each tree: seating/leaves.webp. How it is read: host/leaves.mjs
//   node wedding-tools/build/leaves.mjs     after a change to a leaf. It needs a browser (Playwright's, or Chrome with CHANNEL=chrome)
// Each is the painted leaf turned inside out, as light on the dark: ink is white and bare paper is nothing. The colour is the same in all of them, so a frame is a shape and that colour.
import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test"; import sharp from "sharp";
import { all } from "../build.mjs"; import { TREES } from "../host/leaves.mjs"; import { page } from "./page.mjs";

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url)), W = 264, H = 168;
const STEP = 5; // of 255: nobody sees it, and it saves a third

/** In the page. Every tree's shape, and the top table's by day. */
const paint = ({ TREES, W, H }) => {
  const { PRINT } = window.__t, shape = (k, day) => {
    const art = PRINT.leafArt(k, true), [a, b, c, d] = art.box, w = c - a, h = d - b, z = Math.min(1.1 * Math.min(W / w, H / h), .8 * Math.sqrt(W * H / (w * h)), W / w, H / h);
    const x = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true }); x.translate((W - w * z) / 2, H - h * z); x.scale(z, z); PRINT.paintLeaf(x, art);
    // the top table has a white flower: turned over it would be a hole between two leaves, so its petals stay light and their edges dark
    const q = x.getImageData(0, 0, W, H).data, light = (l) => !day && k === "top" && l > .8 ? .35 + (l - .8) * 3 : (1 - l) * 1.3;
    return Array.from({ length: W * H }, (_, i) => Math.min(255, q[i * 4 + 3] * light((q[i * 4] * .3 + q[i * 4 + 1] * .59 + q[i * 4 + 2] * .11) / 255)));
  };
  return [...TREES.map((k) => shape(k, false)), shape("top", true)];
};

const long = (b, i) => { const n = b.readUInt32LE(i + 4); return 8 + n + (n & 1); }, chunk = (name, body) => { const head = Buffer.alloc(8); head.write(name, "latin1"); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body, Buffer.alloc(body.length & 1)]); };
/** A shape in one colour, as the two parts of a WebP that say so. */
const parts = async (shape, grey) => {
  const px = Buffer.alloc(W * H * 4, grey); shape.forEach((v, i) => { px[i * 4 + 3] = Math.min(255, Math.round(v / STEP) * STEP); });
  const b = await sharp(px, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 60, alphaQuality: 100, effort: 6 }).toBuffer(), out = {};
  for (let i = 12; i < b.length; i += long(b, i)) out[b.toString("latin1", i, i + 4)] = b.subarray(i, i + long(b, i)); return [out.ALPH, out["VP8 "]];
};

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "leaves-")), file = path.join(folder, "index.html"), hook = "window.__t = { S: Object", html = page(all({ hooks: true }), (f) => fs.readFileSync(at(f), "utf8"), () => "");
assert.equal(html.split(hook).length, 2, "Seating's door for the checks"); fs.writeFileSync(file, html.replace(hook, () => hook.replace("{", "{ PRINT,")));
const b = await chromium.launch({ channel: process.env.CHANNEL || undefined });
try {
  const p = await b.newPage(); await p.goto(`${pathToFileURL(file).href}#seat`); const shapes = await p.evaluate(paint, { TREES, W, H }), made = await Promise.all(shapes.map((s, i) => parts(s, i < TREES.length ? 255 : 20)));
  assert.ok(made.slice(0, -1).every(([, colour]) => colour.equals(made[0][1])), "one white for all of them");
  const u24 = (n) => [n & 255, n >> 8 & 255, n >> 16], size = [...u24(W - 1), ...u24(H - 1)], frame = Buffer.from([0, 0, 0, 0, 0, 0, ...size, ...u24(600), 3]); // each stands for .6 seconds by itself, for whoever opens the file
  const body = Buffer.concat([Buffer.from("WEBP"), chunk("VP8X", Buffer.from([18, 0, 0, 0, ...size])), chunk("ANIM", Buffer.alloc(6)), ...made.map((l) => chunk("ANMF", Buffer.concat([frame, ...l])))]), head = Buffer.alloc(8); head.write("RIFF"); head.writeUInt32LE(body.length, 4);
  fs.writeFileSync(at("seating/leaves.webp"), Buffer.concat([head, body])); console.log(`${made.length} leaves, ${Math.round((body.length + 8) / 1024)} KB`);
} finally { await b.close(); fs.rmSync(file); fs.rmdirSync(folder); }
