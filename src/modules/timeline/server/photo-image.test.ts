import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { MAX_PHOTO_BYTES } from "../lib/date-photo";
import { preparePhoto, sniffPhotoType } from "./photo-image";

const plain = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#c04020" } });

async function prepared(bytes: Buffer) {
  const result = await preparePhoto(bytes);
  assert.ok(result.ok, "photo was refused");
  return result.image;
}

test("a phone photo loses its location and every other hidden detail, and stands the right way up", async () => {
  // Left half red, right half blue, marked "rotate a quarter turn clockwise to view".
  const source = await sharp({ create: { width: 2000, height: 1200, channels: 3, background: "#ff0000" } })
    .composite([{ input: await sharp({ create: { width: 1000, height: 1200, channels: 3, background: "#0000ff" } }).png().toBuffer(), left: 1000, top: 0 }])
    .withExif({
      IFD0: { Make: "Invented Camera", Model: "Synthetic 1", Artist: "Synthetic Person" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "53/1 20/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "6/1 15/1 0/1" },
    })
    .withXmp("<x:xmpmeta xmlns:x='adobe:ns:meta/'><synthetic-place/></x:xmpmeta>")
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  const before = await sharp(source).metadata();
  assert.ok(before.exif?.includes("Invented Camera"), "the fixture carries camera data");
  assert.equal(before.orientation, 6);

  const image = await prepared(source);
  for (const file of [image.large, image.small]) {
    const after = await sharp(file).metadata();
    assert.equal(after.format, "webp");
    for (const hidden of ["exif", "xmp", "iptc", "icc", "orientation"] as const) {
      assert.equal(after[hidden], undefined, hidden);
    }
    for (const marker of ["EXIF", "XMP ", "Invented Camera", "Synthetic Person", "synthetic-place"]) {
      assert.equal(file.includes(marker), false, marker);
    }
  }
  assert.deepEqual([image.width, image.height], [1200, 2000]);
  const small = await sharp(image.small).metadata();
  assert.deepEqual([small.width, small.height], [640, 1067]);
  // Turned clockwise, the left half is at the top.
  const pixel = async (top: number) => [...await sharp(image.large).extract({ left: 600, top, width: 1, height: 1 }).removeAlpha().raw().toBuffer()];
  const [upper, lower] = [await pixel(100), await pixel(1900)];
  assert.ok(upper[0] > 200 && upper[2] < 60, `top is red: ${upper}`);
  assert.ok(lower[2] > 200 && lower[0] < 60, `bottom is blue: ${lower}`);
});

test("GPS written into the fixture is really there before and gone after", async () => {
  const source = await plain(64, 64).withExif({
    IFD3: { GPSLatitudeRef: "N", GPSLatitude: "53/1 20/1 0/1" },
  }).jpeg().toBuffer();
  // 0x8825 is the tag that points at the GPS block, in either byte order.
  const gps = (bytes?: Buffer) => Boolean(bytes && (bytes.includes(Buffer.from([0x88, 0x25])) || bytes.includes(Buffer.from([0x25, 0x88]))));
  assert.equal(gps((await sharp(source).metadata()).exif), true);
  const image = await prepared(source);
  assert.equal((await sharp(image.large).metadata()).exif, undefined);
  assert.equal((await sharp(image.small).metadata()).exif, undefined);
});

test("large photos become 1600 and 640 wide; small ones are never enlarged", async () => {
  for (const [format, from, large, small] of [
    ["jpeg", [2400, 1800], [1600, 1200], [640, 480]],
    ["png", [300, 200], [300, 200], [300, 200]],
    ["webp", [1000, 500], [1000, 500], [640, 320]],
  ] as const) {
    const image = await prepared(await plain(from[0], from[1])[format]().toBuffer());
    const size = async (file: Buffer) => { const m = await sharp(file).metadata(); return [m.width, m.height]; };
    assert.deepEqual(await size(image.large), large, format);
    assert.deepEqual(await size(image.small), small, format);
    assert.deepEqual([image.width, image.height], large, format);
  }
});

test("a very tall picture still fits what WebP allows", async () => {
  const image = await prepared(await plain(400, 20_000).png().toBuffer());
  assert.equal(image.height, 4000);
  assert.ok(image.width >= 1);
});

test("the type is read from the bytes, and only three are taken", async () => {
  const gif = await plain(10, 10).gif().toBuffer();
  const tiff = await plain(10, 10).tiff().toBuffer();
  const png = await plain(10, 10).png().toBuffer();
  const spoofed = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), png]);
  for (const [name, bytes] of Object.entries({
    gif, tiff, spoofed,
    svg: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'/>"),
    html: Buffer.from("<script>0</script>"),
    heic: Buffer.from("\0\0\0\x18ftypheic", "latin1"),
    empty: Buffer.alloc(0),
    cutShort: (await plain(800, 800).jpeg().toBuffer()).subarray(0, 700),
  })) {
    assert.deepEqual(await preparePhoto(bytes), { ok: false, reason: "wrong-type" }, name);
  }
  assert.equal(sniffPhotoType(png), "png");
});

test("too many bytes or too many pixels is too large", async () => {
  const jpeg = await plain(10, 10).jpeg().toBuffer();
  assert.deepEqual(
    await preparePhoto(Buffer.concat([jpeg, Buffer.alloc(MAX_PHOTO_BYTES)])),
    { ok: false, reason: "too-large" },
  );
  // A few kilobytes that would unpack to 49 million pixels.
  const bomb = await plain(7000, 7000).png({ compressionLevel: 9 }).toBuffer();
  assert.ok(bomb.byteLength < MAX_PHOTO_BYTES);
  assert.deepEqual(await preparePhoto(bomb), { ok: false, reason: "too-large" });
});
