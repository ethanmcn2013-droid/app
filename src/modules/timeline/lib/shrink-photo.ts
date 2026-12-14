/**
 * Make a photo small enough to send, in the owner's browser. A phone's photo
 * is far over what one request may carry, and drawing it again also drops
 * where it was taken. The server checks and cleans whatever arrives.
 */

import { MAX_PHOTO_BYTES, PHOTO_ACCEPT, PHOTO_BROWSER_MAX_EDGE, PHOTO_TOO_LARGE, PHOTO_WRONG_TYPE } from "./date-photo";

export type ShrunkPhoto = Readonly<{ ok: true; blob: Blob; width: number; height: number }> | Readonly<{ ok: false; message: string }>;

/** The size to draw at: never larger than it is, and never longer than `edge`. */
export function shrunkSize(width: number, height: number, edge: number): Readonly<{ width: number; height: number }> {
  const scale = Math.min(1, edge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The best that fits in a request: each try gives up a little more than the last. */
const TRIES = [[PHOTO_BROWSER_MAX_EDGE, 0.95], [PHOTO_BROWSER_MAX_EDGE, 0.9], [2560, 0.92], [2560, 0.85], [1920, 0.85]] as const;

export async function shrinkPhoto(file: Blob): Promise<ShrunkPhoto> {
  // Some phones give no type at all; those are judged by whether they open.
  if (file.type && !PHOTO_ACCEPT.split(",").includes(file.type)) return { ok: false, message: PHOTO_WRONG_TYPE };
  let picture: ImageBitmap;
  try {
    // Upright, whichever way the phone was held.
    picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, message: PHOTO_WRONG_TYPE };
  }
  try {
    for (const [edge, quality] of TRIES) {
      const size = shrunkSize(picture.width, picture.height, edge);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const pen = canvas.getContext("2d");
      if (!pen) break;
      // A JPEG has no see-through, and would turn it black.
      pen.fillStyle = "white";
      pen.fillRect(0, 0, size.width, size.height);
      pen.imageSmoothingQuality = "high";
      pen.drawImage(picture, 0, 0, size.width, size.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_PHOTO_BYTES) return { ok: true, blob, ...size };
    }
    return { ok: false, message: PHOTO_TOO_LARGE };
  } finally {
    picture.close();
  }
}
