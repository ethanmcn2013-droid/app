import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PHOTO_NOT_SAVED, PHOTO_TOO_LARGE } from "@/modules/timeline/lib/date-photo";
import { shrunkSize } from "@/modules/timeline/lib/shrink-photo";
import { drawnPhoto, drawnSets, guestPhotos, howFar, liftFrom, photoAlt, reviewPhotoFor } from "./m4-photo-model";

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
  assert.deepEqual(photos, { a: { large: "/x/a/large", small: "/x/a/small", width: 1600, height: 1200 } });
  assert.deepEqual(asked, [`a/large/${photo.version}`, `a/small/${photo.version}`]);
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

test("the couple's preview of what guests see has every photo of a date, not only its cover", () => {
  const photo = (id: string) => ({ id, width: 1200, height: 1600, version: "0123456789abcdef" });
  const sets = drawnSets(new Map([["a", [photo("one"), photo("two"), photo("three")]], ["b", []]]));
  assert.deepEqual(Object.keys(sets), ["a"]);
  assert.deepEqual(sets.a.map((each) => each.id), ["one", "two", "three"]);
  // The page that draws the preview sends the sets as they are.
  const page = readFileSync(new URL("../../app/audience/[publicationId]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /drawnSets\(await ownerPhotosForPublication/);
  assert.match(page, /maraFinnDemoGuestPhotos\(\)/);
});
