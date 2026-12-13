import "server-only";
import type { PhotoSize } from "../lib/date-photo";
import { PHOTO_CONTENT_TYPE, openPhotoFile } from "./photo-files";

/**
 * Streams one photo, or null when its file is gone. The caller has already
 * checked access for this request. `no-cache` makes the browser ask again
 * every time, so a photo stops showing as soon as its access ends.
 */
export async function photoFileResponse(
  request: Request,
  photo: Readonly<{ id: string; version: string }>,
  size: PhotoSize,
): Promise<Response | null> {
  const etag = `"${photo.version}-${size}"`;
  const headers: Record<string, string> = {
    "Cache-Control": "private, no-cache",
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'none'; sandbox; frame-ancestors 'none'",
  };
  const known = (request.headers.get("if-none-match") ?? "")
    .split(",")
    .map((tag) => tag.trim().replace(/^W\//, ""));
  if (known.includes(etag)) return new Response(null, { status: 304, headers });
  const file = await openPhotoFile(photo.id, size);
  if (!file) return null;
  return new Response(file.stream, {
    headers: {
      ...headers,
      "Content-Type": PHOTO_CONTENT_TYPE,
      "Content-Disposition": "inline",
      ...(file.size === null ? {} : { "Content-Length": String(file.size) }),
    },
  });
}
