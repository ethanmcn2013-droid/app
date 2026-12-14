/**
 * A date's photo, the pure half: its words, where each picture comes from, how
 * far off its day is, and the move that lifts it off the page. No clock, no
 * DOM, and safe in the browser.
 */

import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { PHOTO_NOT_SAVED, PHOTO_TOO_LARGE, guestPhotoSet, ownerPhotoUrl, type GuestDatePhoto, type OwnerDatePhoto, type OwnerDatePhotoSet, type PhotoSize } from "@/modules/timeline/lib/date-photo";

/** One picture, ready to draw. `width` and `height` are the large one's, so its space is held before it loads. Review's files carry their own words; any other is named after its date (`photoAlt`). */
export type M4Photo = Readonly<{ large: string; small: string; width: number; height: number; alt?: string }>;
/** The same, with the id its owner removes it by. */
export type M4OwnerPhoto = M4Photo & Readonly<{ id: string }>;

export const PHOTO_COPY = {
  add: "Add a photo",
  adding: "Adding the photo",
  added: "Photo added.",
  remove: "Remove photo",
  cover: "Cover",
  moveEarlier: "Move earlier",
  moveLater: "Move later",
  movedEarlier: "Photo moved earlier.",
  movedLater: "Photo moved later.",
  full: "Three photos is the most a date holds.",
  confirm: "Delete this photo for good?",
  confirmYes: "Delete photo",
  confirmNo: "Keep it",
  removing: "Deleting…",
  removed: "Photo deleted.",
  notRemoved: "That photo was not removed. Try again.",
  close: "Close photo",
  earlier: "Earlier photo",
  later: "Later photo",
  broken: "This photo did not load.",
} as const;

export const photoAlt = (title: string) => `Photo for ${title}`;
/** What a picture says aloud: its own words where it has them, else its date's name. */
export const altOf = (photo: Pick<M4Photo, "alt">, title: string) => photo.alt || photoAlt(title);

/** "3 photos" when a date has more than one, else nothing. Words only, never a glyph. */
export function photoCountWords(count: number): string | null {
  return count > 1 ? `${count} photos` : null;
}

/**
 * The pictures on a guest's page, by the page's own ids: each date's in
 * order, the cover first. A page that knows one photo per date has a set of
 * one. `urlFor` is the one thing that differs between a link and an email.
 */
export function guestPhotos(
  dto: Pick<AudienceTimelineDto, "sections">,
  urlFor: (publicId: string, photo: GuestDatePhoto, size: PhotoSize) => string,
): Readonly<Record<string, readonly M4Photo[]>> {
  return Object.fromEntries(
    dto.sections.flatMap((section) => section.items).flatMap((item) => {
      const set = guestPhotoSet(item);
      return set.length ? [[item.publicId, set.map((photo) => ({ large: urlFor(item.publicId, photo, "large"), small: urlFor(item.publicId, photo, "small"), width: photo.width, height: photo.height }))]] : [];
    }),
  );
}

/** The server's record of a photo, as the page draws it. */
export function drawnPhoto(photo: OwnerDatePhoto): M4OwnerPhoto {
  return { id: photo.id, large: ownerPhotoUrl(photo, "large"), small: ownerPhotoUrl(photo, "small"), width: photo.width, height: photo.height };
}

/** A date's photos as the page draws them, in the server's order. */
export function drawnPhotos(set: OwnerDatePhotoSet): M4OwnerPhoto[] {
  return set.map(drawnPhoto);
}

/** "7 months ago", "In 12 days": how a person would say it, from the days between. */
export function howFar(daysUntil: number): string {
  const n = Math.abs(daysUntil);
  if (n === 0) return "Today";
  if (n === 1) return daysUntil > 0 ? "Tomorrow" : "Yesterday";
  if (daysUntil > 0) return `In ${n} days`;
  if (n < 14) return `${n} days ago`;
  if (n < 60) return `${Math.floor(n / 7)} weeks ago`;
  const months = Math.round(n / 30.44);
  if (months < 24) return `${months} months ago`;
  return `${Math.floor(n / 365.25)} years ago`;
}

/** Small pictures are cropped this far down, because faces are seldom in the middle. The same as `.print` in the stylesheet. */
const FOCUS_Y = 0.22;

type Box = Readonly<{ left: number; top: number; width: number; height: number }>;

/**
 * The first frame of a picture being picked up: the full picture, moved, shrunk
 * and cropped until it covers the small one exactly. Transform and clip only.
 */
export function liftFrom(small: Box & Readonly<{ radius: number }>, full: Box): Readonly<{ transform: string; clipPath: string }> {
  const scale = Math.max(small.width / full.width, small.height / full.height);
  // What the crop leaves out, in the full picture's own pixels.
  const spare = (whole: number, part: number) => Math.max(0, whole - part / scale);
  const side = spare(full.width, small.width) / 2;
  const top = spare(full.height, small.height) * FOCUS_Y;
  const bottom = spare(full.height, small.height) - top;
  const x = small.left + small.width / 2 - (full.left + full.width / 2);
  const y = small.top + small.height / 2 - (full.top + full.height / 2) + ((bottom - top) / 2) * scale;
  const px = (n: number) => `${Math.round(n * 100) / 100}px`;
  return {
    transform: `translate(${px(x)}, ${px(y)}) scale(${Math.round(scale * 10_000) / 10_000})`,
    clipPath: `inset(${px(top)} ${px(side)} ${px(bottom)} ${px(side)} round ${px(small.radius / scale)})`,
  };
}

// ── Review mode ────────────────────────────────────────────────────────────

export type ReviewPhoto = Readonly<{ slow: boolean; fails: string | null }>;

/** Review stores nothing, so `?say=photo-slow`, `photo-failed` and `photo-large` ask for how the next photo goes. */
export function reviewPhotoFor(say: string | null): ReviewPhoto {
  return { slow: say === "photo-slow", fails: say === "photo-failed" ? PHOTO_NOT_SAVED : say === "photo-large" ? PHOTO_TOO_LARGE : null };
}
