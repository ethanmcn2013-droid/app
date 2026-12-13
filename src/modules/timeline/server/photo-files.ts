import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import {
  chooseBackend,
  deleteStorageKeyConfirmed,
  openBlobStream,
  putBytes,
  resolveStorageKeyDeleteTarget,
} from "@/server/storage";
import { PHOTO_SIZES, type PhotoSize } from "../lib/date-photo";

/**
 * The stored files behind a photo. Both keys come from the photo's own id, so
 * `timeline_date_photos` is the only way to find them and no key is stored.
 *
 * Nothing here checks who is asking. Callers must already have done that.
 */

export const PHOTO_CONTENT_TYPE = "image/webp";

const PHOTO_ID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function isPhotoId(value: unknown): value is string {
  return typeof value === "string" && PHOTO_ID_RE.test(value);
}

export function photoFileKey(photoId: string, size: PhotoSize): string {
  if (!isPhotoId(photoId)) throw new TypeError("Invalid photo id");
  return `timeline-photos/${photoId}/${size}.webp`;
}

/** False on a deployment that has nowhere private to put a photo. */
export function photoStorageConfigured(): boolean {
  return chooseBackend() !== "vercel-no-token";
}

export async function putPhotoFile(photoId: string, size: PhotoSize, bytes: Buffer): Promise<void> {
  await putBytes(photoFileKey(photoId, size), bytes, PHOTO_CONTENT_TYPE);
}

export async function openPhotoFile(
  photoId: string,
  size: PhotoSize,
): Promise<{ stream: ReadableStream<Uint8Array>; size: number | null } | null> {
  if (!photoStorageConfigured()) return null;
  // Only resolves where the key lives. Reading and deleting use the same place.
  const target = resolveStorageKeyDeleteTarget(photoFileKey(photoId, size));
  if (target.kind === "blob") return openBlobStream(target.locator);
  try {
    const { size: bytes } = await stat(target.absPath);
    return {
      stream: Readable.toWeb(createReadStream(target.absPath)) as ReadableStream<Uint8Array>,
      size: bytes,
    };
  } catch {
    return null;
  }
}

/** Deletes both files. A file that is already gone counts as deleted; any other failure throws. */
export async function deletePhotoFiles(photoId: string): Promise<void> {
  const results = await Promise.allSettled(
    PHOTO_SIZES.map((size) => deleteStorageKeyConfirmed(photoFileKey(photoId, size))),
  );
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}
