import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import sharp from "sharp";
import { LEAVES, openLeaves, TREES } from "./leaves.mjs";

const read = (f) => fs.readFileSync(new URL(`../seating/${f}`, import.meta.url)), PICTURE = read("leaves.webp"), bytes = () => PICTURE.buffer.slice(PICTURE.byteOffset, PICTURE.byteOffset + PICTURE.length);

/* what the reader needs of a browser: an address for a picture, and a picture that can be opened */
const files = new Map(); let opened = 0;
URL.createObjectURL = (blob) => { const url = `blob:${files.size}`; files.set(url, blob); return url; };
globalThis.Image = class { async decode() { assert.ok(files.has(this.src)); opened += 1; } };

test("every tree a table can be named after has its leaf, by night and by day", async () => {
  const js = read("print.js").toString("utf8").replace(/\r\n/g, "\n"), from = js.indexOf("\nconst TREE = {"), trees = [...js.slice(from, js.indexOf("\n};", from)).matchAll(/^ {2}(\w+): \(k\)/gm)].map((m) => m[1]);
  assert.ok(from > 0 && trees.length > 20, `${trees.length} trees`);
  let late = 0; LEAVES.late = () => { late += 1; }; await openLeaves(bytes());
  for (const look of ["dark", "light"]) assert.deepEqual(trees.filter((k) => !LEAVES[look][k]), [], look);
  assert.equal(opened, 2 * TREES.length, "each is opened before anybody draws it");
  assert.equal(late, 1, "a room that was drawn without them is told");
});

test("a leaf is light on the dark, and the same shape in the green of the prints by day", async () => {
  const see = async (url) => { const { data, info } = await sharp(Buffer.from(await files.get(url).arrayBuffer())).raw().toBuffer({ resolveWithObject: true }); assert.deepEqual([info.width, info.height, info.channels], [264, 168, 4]); return data; };
  for (const k of TREES) {
    const [night, day] = [await see(LEAVES.dark[k]), await see(LEAVES.light[k])]; let shown = 0, apart = 0, green = 0, painted = 0;
    for (let i = 0; i < night.length; i += 4) { if (night[i + 3] > 40) { shown += 1; assert.ok(night[i] > 250, k); } if (day[i + 3] > 40) { painted += 1; green += day[i + 1] - day[i]; } apart += night[i + 3] !== day[i + 3]; }
    assert.ok(shown > 2000, `${k} is there`); assert.ok(green / painted > (k === "top" ? 12 : 40), `${k} is green by day, and not grey: ${Math.round(green / painted)}`); assert.equal(apart > 0, k === "top", `${k}: only the flower on the top table has another shape by day`);
  }
});

test("a file that stops half way is refused, and no table gets half a leaf", async () => {
  await assert.rejects(openLeaves(bytes().slice(0, 9000)));
});
