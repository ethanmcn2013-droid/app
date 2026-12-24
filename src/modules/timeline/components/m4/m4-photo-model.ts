/**
 * A date's photo, the pure half: its words, where each picture comes from, how
 * far off its day is, and the move that lifts it off the page. No clock, no
 * DOM, and safe in the browser.
 */

import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { PHOTO_NOT_SAVED, PHOTO_TOO_LARGE, guestPhotoSet, ownerPhotoUrl, type GuestDatePhoto, type OwnerDatePhoto, type PhotoSize } from "@/modules/timeline/lib/date-photo";

/** One picture, ready to draw. `width` and `height` are the large one's, so its space is held before it loads. */
export type M4Photo = Readonly<{ large: string; small: string; width: number; height: number }>;
/** Pictures by date: a cover alone, or the whole set in order with the cover first. */
export type M4PhotosById = Readonly<Record<string, M4Photo | readonly M4Photo[]>>;

const NO_PHOTOS: readonly M4Photo[] = [];
export function photoSetOf(photos: M4PhotosById | undefined, id: string): readonly M4Photo[] {
  const own = photos?.[id];
  return own ? ("large" in own ? [own] : own) : NO_PHOTOS;
}

/** The same, with the id its owner removes it by. */
export type M4OwnerPhoto = M4Photo & Readonly<{ id: string }>;

export const PHOTO_COPY = {
  add: "Add a photo",
  another: "Add another",
  adding: "Adding the photo",
  added: "Photo added.",
  replace: "Replace",
  moveEarlier: "Move earlier",
  moveLater: "Move later",
  remove: "Remove photo",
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

/** The pictures on a guest's page, by the page's own ids. `urlFor` is the one thing that differs between a link and an email. */
export function guestPhotos(
  dto: Pick<AudienceTimelineDto, "sections">,
  urlFor: (publicId: string, photo: GuestDatePhoto, size: PhotoSize) => string,
): Readonly<Record<string, M4Photo>> {
  return Object.fromEntries(
    dto.sections.flatMap((section) => section.items).flatMap(({ publicId, photo }) =>
      photo ? [[publicId, { large: urlFor(publicId, photo, "large"), small: urlFor(publicId, photo, "small"), width: photo.width, height: photo.height }]] : []),
  );
}

/** Every picture on a guest's page, each date's in order, the cover first. */
export function guestPhotoSets(
  dto: Pick<AudienceTimelineDto, "sections">,
  urlFor: (publicId: string, photo: GuestDatePhoto, size: PhotoSize) => string,
): Readonly<Record<string, readonly M4Photo[]>> {
  return Object.fromEntries(
    dto.sections.flatMap((section) => section.items).flatMap((item) => {
      const set = guestPhotoSet(item);
      return set.length > 0 ? [[item.publicId, set.map((photo) => ({ large: urlFor(item.publicId, photo, "large"), small: urlFor(item.publicId, photo, "small"), width: photo.width, height: photo.height }))]] : [];
    }),
  );
}

/** The server's record of a photo, as the page draws it. */
export function drawnPhoto(photo: OwnerDatePhoto): M4OwnerPhoto {
  return { id: photo.id, large: ownerPhotoUrl(photo, "large"), small: ownerPhotoUrl(photo, "small"), width: photo.width, height: photo.height };
}

/** Every photo of every date, in order, for a page that draws them. A date without any is left out. */
export function drawnSets(sets: ReadonlyMap<string, readonly OwnerDatePhoto[]>): Readonly<Record<string, readonly M4OwnerPhoto[]>> {
  return Object.fromEntries([...sets].flatMap(([id, set]) => set.length > 0 ? [[id, set.map(drawnPhoto)]] : []));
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

/** Where a whole picture has to go to lie exactly on a small, cropped one: from its middle to that one's, scaled, and cut on each side in its own pixels. */
export type Lift = Readonly<{ x: number; y: number; scale: number; top: number; right: number; bottom: number; left: number }>;

/** `small`: the box the picture fills there. `seen`: the part of that box that shows, where something narrower stands round it. */
export function liftOf(small: Box, full: Box, seen: Box = small): Lift {
  const scale = Math.max(small.width / full.width, small.height / full.height);
  const width = full.width * scale;
  const height = full.height * scale;
  const left = small.left + (small.width - width) / 2;
  const top = small.top + (small.height - height) * FOCUS_Y;
  const cut = (px: number) => Math.max(0, px / scale);
  return {
    x: left + width / 2 - (full.left + full.width / 2),
    y: top + height / 2 - (full.top + full.height / 2),
    scale,
    top: cut(seen.top - top),
    left: cut(seen.left - left),
    right: cut(left + width - seen.left - seen.width),
    bottom: cut(top + height - seen.top - seen.height),
  };
}

/**
 * The first frame of a picture being picked up: the full picture, moved, shrunk
 * and cropped until it covers the small one exactly. Transform and clip only.
 */
export function liftFrom(small: Box & Readonly<{ radius: number }>, full: Box): Readonly<{ transform: string; clipPath: string }> {
  const lift = liftOf(small, full);
  const px = (n: number) => `${Math.round(n * 100) / 100}px`;
  return {
    transform: `translate(${px(lift.x)}, ${px(lift.y)}) scale(${Math.round(lift.scale * 10_000) / 10_000})`,
    clipPath: `inset(${px(lift.top)} ${px(lift.right)} ${px(lift.bottom)} ${px(lift.left)} round ${px(small.radius / lift.scale)})`,
  };
}

// ── Review mode ────────────────────────────────────────────────────────────

export type ReviewPhoto = Readonly<{ slow: boolean; fails: string | null }>;

/** Review stores nothing, so `?say=photo-slow`, `photo-failed` and `photo-large` ask for how the next photo goes. */
export function reviewPhotoFor(say: string | null): ReviewPhoto {
  return { slow: say === "photo-slow", fails: say === "photo-failed" ? PHOTO_NOT_SAVED : say === "photo-large" ? PHOTO_TOO_LARGE : null };
}
