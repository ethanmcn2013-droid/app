/**
 * A date's photos on the guest page: the set a newer server sends beside the
 * single cover older readers know, and the URL that picks one of them.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { AUDIENCE_TIMELINE_DTO_VERSION, validateAudienceTimelineDto } from "./audience-timeline";
import { followerPhotoUrl, guestPhotoSet, guestPhotoUrl, MAX_PHOTOS_PER_DATE } from "./date-photo";

const cover = { width: 1536, height: 1024, version: "0123456789abcdef" };
const second = { width: 1024, height: 1536, version: "fedcba9876543210" };
const third = { width: 1200, height: 1200, version: "00112233aabbccdd" };

/** A guest page with one date carrying `extra`. */
function page(extra: Record<string, unknown>) {
  return {
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "couple",
    publicationId: "page",
    label: "Ada & Rowan",
    lastUpdatedAt: "2026-12-01T00:00:00.000Z",
    today: "2026-12-14",
    sections: [{ state: "next", label: "Next", items: [{ publicId: "item", title: "Venue booked", date: "2027-02-01", state: "next", ...extra }] }],
  };
}
const itemOf = (extra: Record<string, unknown>) => validateAudienceTimelineDto(page(extra)).sections[0].items[0];

test("a date's photos come in order, the first the same as the cover", () => {
  const item = itemOf({ photo: cover, photos: [cover, second, third] });
  assert.deepEqual(item.photo, cover);
  assert.deepEqual(item.photos, [cover, second, third]);
  assert.deepEqual(itemOf({ photo: cover, photos: [cover] }).photos, [cover]);
});

test("an older server's single photo is still a valid page, and reads as a set of one", () => {
  const item = itemOf({ photo: cover });
  assert.equal("photos" in item, false);
  assert.deepEqual(guestPhotoSet(item), [cover]);
  assert.deepEqual(guestPhotoSet(itemOf({})), []);
  assert.deepEqual(guestPhotoSet(itemOf({ photo: cover, photos: [cover, second] })), [cover, second]);
});

test("a set that breaks any rule is refused, so the page never opens with it", () => {
  const refused: Record<string, Record<string, unknown>> = {
    "a set with no cover": { photos: [cover] },
    "an empty set": { photo: cover, photos: [] },
    "four photos": { photo: cover, photos: [cover, second, third, { ...third, version: "aaaaaaaaaaaaaaaa" }] },
    "not a list": { photo: cover, photos: cover },
    "the same photo twice": { photo: cover, photos: [cover, cover] },
    "a first photo that is not the cover": { photo: cover, photos: [second, cover] },
    "a cover of another size": { photo: cover, photos: [{ ...cover, width: 10 }] },
    "an id in a photo": { photo: cover, photos: [cover, { ...second, id: "a8f4" }] },
    "alt words in a photo": { photo: cover, photos: [cover, { ...second, alt: "The dress" }] },
    "a bad version": { photo: cover, photos: [cover, { ...second, version: "nope" }] },
    "a photo with no size": { photo: cover, photos: [cover, { version: second.version }] },
    "a count beside them": { photo: cover, photos: [cover], photoCount: 3 },
  };
  for (const [name, extra] of Object.entries(refused)) {
    assert.throws(() => validateAudienceTimelineDto(page(extra)), TypeError, name);
  }
  assert.equal(MAX_PHOTOS_PER_DATE, 3);
});

test("guest and follower URLs name their frame, and keep the old shape before it", () => {
  assert.equal(
    guestPhotoUrl("A".repeat(43), "item one", second, "large"),
    `/api/timeline/share/${"A".repeat(43)}/photos/item%20one/large?v=${second.version}&frame=${second.version}`,
  );
  const follower = new URL(followerPhotoUrl("proof+/=", "item", third, "small"), "https://example.invalid");
  assert.equal(follower.pathname, "/api/timeline/share/subscriber/photos/item/small");
  assert.deepEqual([...follower.searchParams], [["proof", "proof+/="], ["v", third.version], ["frame", third.version]]);
});
