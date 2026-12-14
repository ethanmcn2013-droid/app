import {
  SERVER_ACTION_BODY_LIMIT_BYTES,
  formatUploadLimit,
} from "@/lib/upload-limit";

/**
 * What the browser and the server both need to know about a date's photo.
 * Safe to import from a client component.
 */

export const PHOTO_SIZES = ["large", "small"] as const;
export type PhotoSize = (typeof PHOTO_SIZES)[number];

/** A photo as a guest sees it. No id: `version` only says when it changed. */
export type GuestDatePhoto = Readonly<{
  /** Pixel size of the large version, for holding the space before it loads. */
  width: number;
  height: number;
  version: string;
}>;

/** A photo as its owner sees it. */
export type OwnerDatePhoto = GuestDatePhoto & Readonly<{ id: string }>;

export const PHOTO_VERSION_RE = /^[a-f0-9]{16}$/;

/** The largest photo the server takes. It crosses a function, so it shares that cap. */
export const MAX_PHOTO_BYTES = SERVER_ACTION_BODY_LIMIT_BYTES;

/** Shrink to this on the longest side, as a JPEG, before uploading. */
export const PHOTO_BROWSER_MAX_EDGE = 2400;

/** For the file input's `accept`. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

export const PHOTO_TOO_LARGE = `That photo is too large. Try one under ${formatUploadLimit(MAX_PHOTO_BYTES)}.`;
export const PHOTO_WRONG_TYPE = "Use a JPEG, PNG or WebP photo.";
export const PHOTO_NOT_SAVED = "That photo did not save. Try again.";
export const PHOTO_BUSY = "Other photos are still saving. Try again in a moment.";
export const PHOTO_NO_ROOM = "This timeline has all the photos it can hold. Remove one to add another.";
export const PHOTO_NOT_PROVED = "Guests can see this date, and your access to its project could not be confirmed. Try again in a moment.";

/** POST a form here to add or replace a photo. DELETE `{ photoId }` to remove it. */
export const OWNER_PHOTOS_ENDPOINT = "/api/timeline/photos";

export type PhotoUploadResponse =
  | Readonly<{ ok: true; photo: OwnerDatePhoto }>
  | Readonly<{ ok: false; code: string; message: string }>;
export type PhotoRemoveResponse =
  | Readonly<{ ok: true }>
  | Readonly<{ ok: false; code: string; message: string }>;

export function ownerPhotoUrl(photo: OwnerDatePhoto, size: PhotoSize): string {
  return `${OWNER_PHOTOS_ENDPOINT}/${encodeURIComponent(photo.id)}/${size}?v=${photo.version}`;
}

/** For the page at `/s/[token]`. */
export function guestPhotoUrl(
  shareToken: string,
  publicId: string,
  photo: GuestDatePhoto,
  size: PhotoSize,
): string {
  return `/api/timeline/share/${encodeURIComponent(shareToken)}/photos/${encodeURIComponent(publicId)}/${size}?v=${photo.version}`;
}

/** For the page a follower opens from an email, which has a signed proof and no token. */
export function followerPhotoUrl(
  proof: string,
  publicId: string,
  photo: GuestDatePhoto,
  size: PhotoSize,
): string {
  return `/api/timeline/share/subscriber/photos/${encodeURIComponent(publicId)}/${size}?proof=${encodeURIComponent(proof)}&v=${photo.version}`;
}

export function isPhotoSize(value: string): value is PhotoSize {
  return (PHOTO_SIZES as readonly string[]).includes(value);
}

/** Part of the guest boundary: exactly three fields, and nothing that names a row. */
export function validateGuestDatePhoto(value: unknown, path: string): GuestDatePhoto {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object`);
  }
  const input = value as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (!["width", "height", "version"].includes(key)) {
      throw new TypeError(`${path}.${key} is not allowlisted`);
    }
  }
  const { width, height, version } = input;
  for (const side of [width, height]) {
    if (!Number.isSafeInteger(side) || (side as number) < 1) {
      throw new TypeError(`${path} must have a pixel size`);
    }
  }
  if (typeof version !== "string" || !PHOTO_VERSION_RE.test(version)) {
    throw new TypeError(`${path}.version is not a photo version`);
  }
  return { width: width as number, height: height as number, version };
}
