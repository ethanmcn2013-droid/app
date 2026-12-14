#!/usr/bin/env node
/**
 * The eight photos on the Mara & Finn demo timeline.
 *
 * Mara and Finn are invented and the photos are AI-generated. Each one is
 * stored twice in public/demo/mara-finn, as WebP: 1536 wide to open large, and
 * 640 wide for a thumbnail or preview. The app refers to them by path
 * (src/modules/timeline/lib/mara-finn-demo.ts) and never imports them, so they
 * stay out of the client bundle.
 *
 *   node scripts/build-mara-finn-photos.mjs                  check the files
 *   node scripts/build-mara-finn-photos.mjs --check <dir>    check another folder
 *   node scripts/build-mara-finn-photos.mjs <source folder>  rebuild, then check
 *
 * The source folder holds the eight originals named in PHOTOS below. It is not
 * in the repository. Originals are never enlarged. Rebuilding needs sharp;
 * checking needs nothing installed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** File name in the repo, and the original it is built from. */
const PHOTOS = [
  { name: "engaged", source: "01-mara-and-finn.png" },
  { name: "venue", source: "02-beech-avenue.png" },
  { name: "save-the-dates", source: "03-the-post-box.png" },
  { name: "dress", source: "04-the-dress-fitting.png" },
  { name: "invitations", source: "05-wedding-invitations-v2.png" },
  { name: "cake", source: "06-cake-tasting.png" },
  { name: "toast", source: "07-the-toast.png" },
  { name: "wedding-day", source: "08-just-married.png" },
];

const SIZES = [
  { width: 1536, height: 1024, quality: 74 },
  { width: 640, height: 427, quality: 72 },
];

/** All sixteen files together. */
const MAX_TOTAL_BYTES = 1.5 * 1024 * 1024;
/** One file: the repo_images ceiling in scripts/check-performance-budgets.mjs. */
const MAX_FILE_BYTES = 200 * 1024;

const repoFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "demo", "mara-finn");
const fileName = (name, width) => `${name}-${width}.webp`;
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

/** Pixel size and chunk names, read from the WebP container itself. */
function readWebp(bytes) {
  if (bytes.length < 30 || bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WEBP") {
    return null;
  }
  const chunks = [];
  let size = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const id = bytes.toString("latin1", at, at + 4);
    const length = bytes.readUInt32LE(at + 4);
    const data = at + 8;
    if (data + length > bytes.length) return null;
    chunks.push(id);
    if (id === "VP8 " && length >= 10) {
      size = { width: bytes.readUInt16LE(data + 6) & 0x3fff, height: bytes.readUInt16LE(data + 8) & 0x3fff };
    } else if (id === "VP8L" && length >= 5) {
      const bits = bytes.readUInt32LE(data + 1);
      size = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    at = data + length + (length % 2);
  }
  return size ? { ...size, chunks } : null;
}

function check(folder) {
  const problems = [];
  if (!existsSync(folder)) return { problems: [`No folder at ${folder}`], total: 0 };

  const expected = new Map(
    PHOTOS.flatMap(({ name }) => SIZES.map((size) => [fileName(name, size.width), size])),
  );
  for (const found of readdirSync(folder)) {
    if (!expected.has(found)) problems.push(`${found} is not one of the demo photos`);
  }

  let total = 0;
  for (const [file, size] of expected) {
    const full = path.join(folder, file);
    if (!existsSync(full)) {
      problems.push(`${file} is missing`);
      continue;
    }
    const bytes = readFileSync(full);
    total += bytes.length;
    const image = readWebp(bytes);
    if (!image) {
      problems.push(`${file} is not a readable WebP`);
      continue;
    }
    if (image.width !== size.width || image.height !== size.height) {
      problems.push(`${file} is ${image.width} by ${image.height}, expected ${size.width} by ${size.height}`);
    }
    if (bytes.length > MAX_FILE_BYTES) problems.push(`${file} is over the ${kb(MAX_FILE_BYTES)} limit for one photo`);
    const metadata = image.chunks.filter((id) => ["EXIF", "XMP ", "ICCP"].includes(id));
    if (metadata.length > 0) problems.push(`${file} carries metadata (${metadata.map((id) => id.trim()).join(", ")})`);
  }
  if (total > MAX_TOTAL_BYTES) problems.push(`The photos total ${kb(total)}, over the ${kb(MAX_TOTAL_BYTES)} limit`);
  return { problems, total };
}

async function rebuild(sourceFolder) {
  const missing = PHOTOS.filter(({ source }) => !existsSync(path.join(sourceFolder, source)));
  if (missing.length > 0) {
    throw new Error(`Missing from ${sourceFolder}: ${missing.map(({ source }) => source).join(", ")}`);
  }
  let sharp;
  try {
    ({ default: sharp } = await import("sharp"));
  } catch {
    throw new Error("Rebuilding the photos needs sharp. Run pnpm install, then try again");
  }

  // Build everything in memory first, so a failure part way leaves the old set whole.
  const built = [];
  for (const { name, source } of PHOTOS) {
    for (const { width, quality } of SIZES) {
      const encode = (at) =>
        sharp(path.join(sourceFolder, source)).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: at, effort: 6 }).toBuffer();
      // Leaves and gravel need more bytes than a face does: step down until the file fits.
      let at = quality;
      let bytes = await encode(at);
      while (bytes.length > MAX_FILE_BYTES && at > 30) bytes = await encode((at -= 4));
      built.push({ file: fileName(name, width), bytes });
    }
  }
  const total = built.reduce((sum, { bytes }) => sum + bytes.length, 0);
  if (total > MAX_TOTAL_BYTES) {
    throw new Error(`The photos would total ${kb(total)}, over the ${kb(MAX_TOTAL_BYTES)} limit. Nothing was written`);
  }
  mkdirSync(repoFolder, { recursive: true });
  for (const { file, bytes } of built) writeFileSync(path.join(repoFolder, file), bytes);
}

const args = process.argv.slice(2);
try {
  let folder = repoFolder;
  if (args[0] === "--check") {
    if (!args[1]) throw new Error("--check needs a folder");
    folder = path.resolve(args[1]);
  } else if (args[0]) {
    await rebuild(path.resolve(args[0]));
  }
  const { problems, total } = check(folder);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  console.log(`Mara & Finn photos: ${PHOTOS.length * SIZES.length} files, ${kb(total)}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
