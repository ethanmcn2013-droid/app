#!/usr/bin/env node
/**
 * The photos on the Mara & Finn demo timeline: three on each of the eight
 * dates, a cover and two more.
 *
 * Mara and Finn are invented and the photos are AI-generated. Each one is
 * stored twice in public/demo/mara-finn, as WebP: 1536 wide to open large, and
 * 960 wide for a thumbnail or preview. The app refers to them by path
 * (src/modules/timeline/lib/mara-finn-demo.ts) and never imports them, so they
 * stay out of the client bundle.
 *
 *   node scripts/build-mara-finn-photos.mjs                    check the files
 *   node scripts/build-mara-finn-photos.mjs --check <dir>      check another folder
 *   node scripts/build-mara-finn-photos.mjs <source folder>    rebuild the covers, then check
 *   node scripts/build-mara-finn-photos.mjs --frames <folder>  build the other frames, then check
 *
 * The source folder holds the eight originals named in PHOTOS below; the
 * frames folder holds the masters named in FRAMES (`NN-X.png`). Neither is in
 * the repository. Building one never touches the other's files. Originals are
 * never enlarged. Rebuilding needs sharp; checking needs nothing installed.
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

/**
 * The other photos on a date, after its cover, in this order. Each is a
 * master from the V2 archive, by its key in that archive's `frames.tsv`, and
 * is stored as `${name}-${letter}-${width}.webp`.
 *
 * Every date takes that archive's A and C frames. Three covers are the
 * archive's own B frame; the other five are pictures of the same day that the
 * archive does not hold, so no date shows a picture twice.
 */
const FRAMES = [
  { name: "engaged", letter: "a", source: "01-A.png" },
  { name: "engaged", letter: "c", source: "01-C.png" },
  { name: "venue", letter: "a", source: "02-A.png" },
  { name: "venue", letter: "c", source: "02-C.png" },
  { name: "save-the-dates", letter: "a", source: "03-A.png" },
  { name: "save-the-dates", letter: "c", source: "03-C.png" },
  { name: "dress", letter: "a", source: "04-A.png" },
  { name: "dress", letter: "c", source: "04-C.png" },
  { name: "invitations", letter: "a", source: "05-A.png" },
  { name: "invitations", letter: "c", source: "05-C.png" },
  { name: "cake", letter: "a", source: "06-A.png" },
  { name: "cake", letter: "c", source: "06-C.png" },
  { name: "toast", letter: "a", source: "07-A.png" },
  { name: "toast", letter: "c", source: "07-C.png" },
  { name: "wedding-day", letter: "a", source: "08-A.png" },
  { name: "wedding-day", letter: "c", source: "08-C.png" },
];

const SIZES = [
  { width: 1536, height: 1024, quality: 95 },
  { width: 960, height: 640, quality: 92 },
];

/** Any one file. The largest cover is about 830 KB. */
const MAX_FILE_BYTES = 1024 * 1024;
/** Every file together, room for three photos on each date. */
const MAX_TOTAL_BYTES = 24 * 1024 * 1024;

const repoFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "demo", "mara-finn");
const fileName = (name, width) => `${name}-${width}.webp`;
const frameName = (name, letter, width) => `${name}-${letter}-${width}.webp`;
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

  const expected = new Map([
    ...PHOTOS.flatMap(({ name }) => SIZES.map((size) => [fileName(name, size.width), size])),
    ...FRAMES.flatMap(({ name, letter }) => SIZES.map((size) => [frameName(name, letter, size.width), size])),
  ]);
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
    if (bytes.length > MAX_FILE_BYTES) problems.push(`${file} is ${kb(bytes.length)}, over the ${kb(MAX_FILE_BYTES)} limit for one photo`);
    const image = readWebp(bytes);
    if (!image) {
      problems.push(`${file} is not a readable WebP`);
      continue;
    }
    if (image.width !== size.width || image.height !== size.height) {
      problems.push(`${file} is ${image.width} by ${image.height}, expected ${size.width} by ${size.height}`);
    }
    const metadata = image.chunks.filter((id) => ["EXIF", "XMP ", "ICCP"].includes(id));
    if (metadata.length > 0) problems.push(`${file} carries metadata (${metadata.map((id) => id.trim()).join(", ")})`);
  }
  if (total > MAX_TOTAL_BYTES) problems.push(`The photos total ${kb(total)}, over the ${kb(MAX_TOTAL_BYTES)} limit`);
  return { problems, total };
}

/** Build `photos` from `sourceFolder`, each at every size, as `nameOf` names them. */
async function rebuild(sourceFolder, photos, nameOf) {
  const missing = photos.filter(({ source }) => !existsSync(path.join(sourceFolder, source)));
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
  for (const photo of photos) {
    for (const { width, quality } of SIZES) {
      const bytes = await sharp(path.join(sourceFolder, photo.source))
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality, effort: 6, smartSubsample: true })
        .toBuffer();
      if (bytes.length > MAX_FILE_BYTES) {
        throw new Error(`${nameOf(photo, width)} would be ${kb(bytes.length)}, over the ${kb(MAX_FILE_BYTES)} limit. Nothing was written`);
      }
      built.push({ file: nameOf(photo, width), bytes });
    }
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
  } else if (args[0] === "--frames") {
    if (!args[1]) throw new Error("--frames needs the folder of masters");
    await rebuild(path.resolve(args[1]), FRAMES, ({ name, letter }, width) => frameName(name, letter, width));
  } else if (args[0]) {
    await rebuild(path.resolve(args[0]), PHOTOS, ({ name }, width) => fileName(name, width));
  }
  const { problems, total } = check(folder);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  console.log(`Mara & Finn photos: ${(PHOTOS.length + FRAMES.length) * SIZES.length} files, ${kb(total)}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
