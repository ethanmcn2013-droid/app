// Build the comparison surface: compare/index.html plus compare/frames/*.webp.
//
//   node build-compare.mjs            pack every frame in shots/, then write the page
//   node build-compare.mjs --no-pack  rewrite the page only (frames already packed)
//
// The skill's pack-shots.mjs packs one variant into data URIs for a single
// self-contained file. Three directions at ten states and four sizes is 120
// frames, which is too heavy to inline, so this packs each frame to its own
// WebP beside the page instead. The published artifact is the page and its
// frames; nothing loads from another host except the two Geist stylesheets.
//
// compare/frames/ is derived from shots/ and is not committed. shots/ is the
// evidence and lives in Git LFS.
import { chromium } from "@playwright/test";
import { mkdir, readFile, readdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const config = JSON.parse(await readFile(path.join(HERE, "elevate.config.json"), "utf8"));
/* The explore record (three directions, ten states) has its own block, so the
   lock can retarget the top-level states and variants at the master. */
const EXPLORE = config.explore ?? config;
const SHOTS = path.join(HERE, "shots");
const OUT = path.join(HERE, "compare");
const FRAMES = path.join(OUT, "frames");
await mkdir(FRAMES, { recursive: true });

/* Phones are packed at twice their logical width so the frame stays sharp
   when it is shown at its real size; the wide frames are packed at 1x. */
const packedWidth = (viewport) => (viewport.width <= 400 ? viewport.width * 2 : viewport.width <= 800 ? Math.round(viewport.width * 1.5) : viewport.width);

const expected = [];
for (const v of EXPLORE.variants) for (const state of EXPLORE.states) for (const viewport of config.viewports) {
  expected.push({ name: `${v}-${state}--${viewport.name}`, width: packedWidth(viewport) });
}

const present = new Set((await readdir(SHOTS)).filter((f) => f.endsWith(".png")).map((f) => f.replace(/\.png$/, "")));
const missing = expected.filter((frame) => !present.has(frame.name));
if (missing.length) {
  console.error(`${missing.length} frame(s) missing from shots/:\n` + missing.map((m) => "  " + m.name).join("\n"));
  process.exit(1);
}

if (!args.has("--no-pack")) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("about:blank");
  let bytes = 0;
  for (const frame of expected) {
    const png = await readFile(path.join(SHOTS, `${frame.name}.png`));
    const dataUrl = await page.evaluate(async ([source, target]) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const scale = Math.min(1, target / image.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", 0.86);
    }, [`data:image/png;base64,${png.toString("base64")}`, frame.width]);
    const webp = Buffer.from(dataUrl.split(",")[1], "base64");
    await writeFile(path.join(FRAMES, `${frame.name}.webp`), webp);
    bytes += webp.length;
  }
  await browser.close();
  console.log(`${expected.length} frames packed, ${(bytes / 1048576).toFixed(1)} MB in compare/frames`);
}

const template = await readFile(path.join(HERE, "compare.template.html"), "utf8");
const manifest = {
  variants: EXPLORE.variants,
  states: EXPLORE.states,
  viewports: config.viewports.map((v) => ({ name: v.name, width: v.width, height: v.height })),
};
/* The words for each direction live in compare.notes.json so the argument can
   be edited without touching the page. A slot with no words fails the build:
   an empty "what it gives up" would read as a direction with no costs. */
const notes = JSON.parse(await readFile(path.join(HERE, "compare.notes.json"), "utf8"));
const slots = [...template.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]);
const empty = slots.filter((slot) => !notes[slot] || notes[slot].length === 0);
if (empty.length) {
  console.error(`compare.notes.json has no words for: ${empty.join(", ")}`);
  process.exit(1);
}
for (const slot of ["__MANIFEST__", "__NOTES__"]) {
  if (!template.includes(slot)) {
    console.error(`compare.template.html has no ${slot} slot`);
    process.exit(1);
  }
}
/* A closing script tag inside the JSON would end the page's script early. */
const safe = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
await writeFile(
  path.join(OUT, "index.html"),
  template.replace("__MANIFEST__", () => safe(manifest)).replace("__NOTES__", () => safe(notes)),
  "utf8",
);
const size = (await stat(path.join(OUT, "index.html"))).size;
console.log(`compare/index.html written, ${(size / 1024).toFixed(0)} KB`);
