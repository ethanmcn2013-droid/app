import "server-only";
import { MAX_PHOTO_BYTES } from "../lib/date-photo";

/**
 * Turns an uploaded photo into the only two files that are ever stored.
 *
 * The original is never kept. Both outputs are re-encoded from pixels, so a
 * camera's location, its serial number and anything else hidden in the file
 * does not survive: sharp writes no metadata unless asked to.
 */

const MAX_PIXELS = 40_000_000;
const LARGE_WIDTH = 2560;
const SMALL_WIDTH = 960;
/** High enough that a photo looks like the photo. The lower steps are only for a file that will not fit. */
const LARGE_QUALITIES = [92, 86, 80] as const;
const SMALL_QUALITY = 88;
/** WebP cannot be taller than 16383px. Two and a half times the width covers any phone photo. */
const MAX_HEIGHT_RATIO = 2.5;

export type PhotoImage = Readonly<{
  width: number;
  height: number;
  large: Buffer;
  small: Buffer;
}>;
export type PhotoImageResult =
  | Readonly<{ ok: true; image: PhotoImage }>
  | Readonly<{ ok: false; reason: "too-large" | "wrong-type" }>;

/** The type a file really is, from its first bytes. Its name and claimed type prove nothing. */
export function sniffPhotoType(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  const starts = (signature: readonly number[], at = 0) =>
    bytes.length >= at + signature.length &&
    signature.every((byte, index) => bytes[at + index] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

export async function preparePhoto(bytes: Uint8Array): Promise<PhotoImageResult> {
  if (bytes.byteLength > MAX_PHOTO_BYTES) return { ok: false, reason: "too-large" };
  const type = sniffPhotoType(bytes);
  if (!type) return { ok: false, reason: "wrong-type" };

  const { default: sharp } = await import("sharp");
  const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    // The header only: nothing is decoded until the pixel count is known.
    const header = await sharp(input, { limitInputPixels: false }).metadata();
    if (header.format !== type) return { ok: false, reason: "wrong-type" };
    if (header.width * header.height > MAX_PIXELS) return { ok: false, reason: "too-large" };

    const version = (width: number, quality: number) =>
      sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
        .autoOrient()
        .resize({
          width,
          height: Math.round(width * MAX_HEIGHT_RATIO),
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality, smartSubsample: true })
        .toBuffer({ resolveWithObject: true });
    let large = await version(LARGE_WIDTH, LARGE_QUALITIES[0]);
    for (const quality of LARGE_QUALITIES.slice(1)) {
      if (large.data.byteLength <= MAX_PHOTO_BYTES) break;
      large = await version(LARGE_WIDTH, quality);
    }
    const small = await version(SMALL_WIDTH, SMALL_QUALITY);
    return {
      ok: true,
      image: {
        width: large.info.width,
        height: large.info.height,
        large: large.data,
        small: small.data,
      },
    };
  } catch {
    // Right signature, but not a photo that can be read.
    return { ok: false, reason: "wrong-type" };
  }
}
