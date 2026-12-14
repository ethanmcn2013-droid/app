import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PHOTO_NOT_SAVED, PHOTO_TOO_LARGE } from "@/modules/timeline/lib/date-photo";
import { shrunkSize } from "@/modules/timeline/lib/shrink-photo";
import { PHOTO_COPY, altOf, drawnPhoto, drawnPhotos, guestPhotos, howFar, liftFrom, photoAlt, photoCountWords, reviewPhotoFor } from "./m4-photo-model";

test("how far off a day is, as a person would say it", () => {
  const said: [number, string][] = [[0, "Today"], [1, "Tomorrow"], [-1, "Yesterday"], [12, "In 12 days"], [-13, "13 days ago"], [-14, "2 weeks ago"], [-59, "8 weeks ago"], [-60, "2 months ago"], [-208, "7 months ago"], [-800, "2 years ago"]];
  for (const [days, words] of said) assert.equal(howFar(days), words);
});

test("a guest's photos are keyed by the page's own ids, only where there is one", () => {
  const photo = { width: 1600, height: 1200, version: "0123456789abcdef" };
  const sections = [{ state: "later" as const, label: "Upcoming", items: [
    { publicId: "a", title: "A", state: "later" as const, photo }, { publicId: "b", title: "B", state: "later" as const },
  ] }];
  const asked: string[] = [];
  const photos = guestPhotos({ sections }, (id, given, size) => { asked.push(`${id}/${size}/${given.version}`); return `/x/${id}/${size}`; });
  // A page that knows one photo per date has a set of one.
  assert.deepEqual(photos, { a: [{ large: "/x/a/large", small: "/x/a/small", width: 1600, height: 1200 }] });
  assert.deepEqual(asked, [`a/large/${photo.version}`, `a/small/${photo.version}`]);
});

test("a guest's date with three photos keeps them in order, the cover first", () => {
  const set = ["1111111111111111", "2222222222222222", "3333333333333333"].map((version, n) => ({ width: 1600 - n, height: 1200, version }));
  const sections = [{ state: "later" as const, label: "Upcoming", items: [{ publicId: "a", title: "A", state: "later" as const, photo: set[0], photos: set }] }];
  const photos = guestPhotos({ sections }, (id, given, size) => `/x/${id}/${size}?frame=${given.version}`);
  assert.deepEqual(photos.a.map((photo) => [photo.large, photo.width]), set.map((photo) => [`/x/a/large?frame=${photo.version}`, photo.width]));
});

test("more than one photo is said in words, and one is not counted", () => {
  assert.deepEqual([0, 1, 2, 3].map(photoCountWords), [null, null, "2 photos", "3 photos"]);
  assert.equal(altOf({ alt: "Mara laughing at the bar" }, "We got engaged"), "Mara laughing at the bar");
  assert.equal(altOf({}, "We got engaged"), "Photo for We got engaged");
  for (const words of Object.values(PHOTO_COPY)) assert.doesNotMatch(words, /!|milestone|Replace/i, words);
  assert.deepEqual([PHOTO_COPY.cover, PHOTO_COPY.makeCover, PHOTO_COPY.madeCover, PHOTO_COPY.confirm], ["Cover", "Make cover", "That photo is now the cover.", "Delete this photo for good?"]);
  const drawn = drawnPhotos([{ id: "11111111-1111-4111-8111-111111111111", width: 1200, height: 1600, version: "0123456789abcdef" }, { id: "22222222-2222-4222-8222-222222222222", width: 800, height: 600, version: "fedcba9876543210" }]);
  assert.deepEqual(drawn.map((photo) => photo.id), ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"]);
});

test("the owner's record keeps its id, its size and two addresses", () => {
  const drawn = drawnPhoto({ id: "11111111-1111-4111-8111-111111111111", width: 1200, height: 1600, version: "0123456789abcdef" });
  assert.equal(drawn.id, "11111111-1111-4111-8111-111111111111");
  assert.deepEqual([drawn.width, drawn.height], [1200, 1600]);
  assert.notEqual(drawn.large, drawn.small);
});

/** Where a clipped, moved, scaled picture is seen. */
function seen(full: { left: number; top: number; width: number; height: number }, frame: { transform: string; clipPath: string }) {
  const [x, y, scale] = (frame.transform.match(/-?[\d.]+/g) ?? []).map(Number) as [number, number, number];
  const [top, right, bottom, left] = (frame.clipPath.match(/-?[\d.]+/g) ?? []).map(Number) as [number, number, number, number];
  const cx = full.left + full.width / 2 + x; const cy = full.top + full.height / 2 + y;
  return { left: cx + (left - full.width / 2) * scale, top: cy + (top - full.height / 2) * scale, width: (full.width - left - right) * scale, height: (full.height - top - bottom) * scale };
}

test("a photo is picked up from exactly where it lay, whatever the crop", () => {
  const full = { left: 186, top: 56, width: 1068, height: 712 };
  const places = [{ left: 47, top: 410, width: 28, height: 28, radius: 14 }, { left: 900, top: 349, width: 336, height: 149, radius: 14 }, { left: 20, top: 20, width: 60, height: 120, radius: 0 }];
  for (const small of places) {
    const at = seen(full, liftFrom(small, full));
    for (const side of ["left", "top", "width", "height"] as const) assert.ok(Math.abs(at[side] - small[side]) < 0.2, `${side}: ${at[side]} for ${small[side]}`);
  }
});

test("the crop the lift starts from is the crop the stylesheet draws", () => {
  const css = readFileSync(new URL("./m4-photo.module.css", import.meta.url), "utf8");
  const model = readFileSync(new URL("./m4-photo-model.ts", import.meta.url), "utf8");
  assert.equal(Number(/object-position: 50% (\d+)%/.exec(css)?.[1]) / 100, Number(/FOCUS_Y = ([\d.]+)/.exec(model)?.[1]));
});

test("a photo is made smaller, never larger, and keeps its shape", () => {
  assert.deepEqual(shrunkSize(4800, 3600, 2400), { width: 2400, height: 1800 });
  assert.deepEqual(shrunkSize(3000, 6000, 2400), { width: 1200, height: 2400 });
  assert.deepEqual(shrunkSize(800, 600, 2400), { width: 800, height: 600 });
});

test("words, and what review can ask for", () => {
  assert.equal(photoAlt("The dress"), "Photo for The dress");
  assert.deepEqual(reviewPhotoFor(null), { slow: false, fails: null });
  assert.deepEqual(reviewPhotoFor("photo-slow"), { slow: true, fails: null });
  assert.equal(reviewPhotoFor("photo-failed").fails, PHOTO_NOT_SAVED);
  assert.equal(reviewPhotoFor("photo-large").fails, PHOTO_TOO_LARGE);
});
