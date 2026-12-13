import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { buildM4Model } from "@/modules/timeline/components/m4/m4-model";
import { isAudienceTokenShape } from "@/modules/timeline/lib/audience-timeline";
import { validateMaster3ProjectSettings } from "@/modules/timeline/lib/master3-presentation";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import {
  MARA_FINN_DEMO_DATES,
  MARA_FINN_DEMO_DTO,
  MARA_FINN_DEMO_GUEST_NODE_IDS,
  MARA_FINN_DEMO_GUEST_PHOTOS,
  MARA_FINN_DEMO_OWNER_PHOTOS,
  MARA_FINN_DEMO_SETTINGS,
  MARA_FINN_DEMO_SLUG,
  MARA_FINN_DEMO_TOKEN,
} from "@/modules/timeline/lib/mara-finn-demo";
import {
  demoEffectiveNodes,
  demoProjectPresentation,
  demoProjects,
  getDemoProjectFixture,
  weddingDemoWorkspace,
} from "@/modules/timeline/lib/roadmap/demo-data";

const root = process.cwd();
const photoFolder = path.join(root, "public", "demo", "mara-finn");
const photoScript = path.join(root, "scripts", "build-mara-finn-photos.mjs");

const ownerNodes = () =>
  demoEffectiveNodes(weddingDemoWorkspace.slug).filter((node) => node.projectSlug === MARA_FINN_DEMO_SLUG);

const guestItems = () => MARA_FINN_DEMO_DTO.sections.flatMap((section) => section.items);

test("the plan holds the eight agreed dates", () => {
  assert.deepEqual(
    MARA_FINN_DEMO_DATES.map((date) => [date.date, date.title]),
    [
      ["2025-12-20", "We got engaged"],
      ["2026-03-14", "Venue booked"],
      ["2026-07-04", "Save the dates posted"],
      ["2026-10-24", "The dress"],
      ["2027-05-01", "Invitations sent"],
      ["2027-06-12", "Cake tasting"],
      ["2027-09-17", "Rehearsal dinner"],
      ["2027-09-18", "The wedding day"],
    ],
  );
});

test("the owner's page shows eight dates, three done, and counts to the wedding", () => {
  const project = getDemoProjectFixture(weddingDemoWorkspace.slug, MARA_FINN_DEMO_SLUG);
  assert.ok(project);
  const model = buildM4Model(
    ownerProjectToTimelineDto({
      project,
      workspace: weddingDemoWorkspace,
      nodes: ownerNodes(),
      now: new Date(PINNED_REVIEW_CALENDAR_FRAME.nowIso),
      presentationSettings: demoProjectPresentation(MARA_FINN_DEMO_SLUG),
    }),
    { viewer: "owner" },
  );
  assert.equal(model.variant, "wedding");
  assert.equal(model.hero.big, "429");
  assert.equal(model.hero.unit2, "the wedding day");
  assert.equal(model.counts.total, 8);
  assert.equal(model.counts.done, 3);
  assert.equal(model.counts.toCome, 5);
  assert.equal(model.marks.find((mark) => mark.isNext)?.title, "The dress");
});

test("guests get seven dates and nothing about the dress", () => {
  assert.deepEqual(
    guestItems().map((item) => item.title),
    MARA_FINN_DEMO_DATES.filter((date) => date.title !== "The dress").map((date) => date.title),
  );

  const sent = JSON.stringify([MARA_FINN_DEMO_DTO, MARA_FINN_DEMO_GUEST_PHOTOS]);
  assert.doesNotMatch(sent, /\bdress\b|2026-10-24/i);
  for (const date of MARA_FINN_DEMO_DATES) {
    assert.ok(!sent.includes(date.nodeId), `${date.nodeId} must stay with the owner`);
    assert.ok(!sent.includes(date.description), `the note on ${date.title} must stay with the owner`);
  }
  assert.ok(!sent.includes(weddingDemoWorkspace.slug));

  const model = buildM4Model(MARA_FINN_DEMO_DTO, { viewer: "guest" });
  assert.equal(model.hero.big, "429");
  assert.equal(model.marks.find((mark) => mark.isNext)?.title, "Invitations sent");
});

test("photos follow the dates each reader can see", () => {
  assert.deepEqual(Object.keys(MARA_FINN_DEMO_OWNER_PHOTOS), ownerNodes().map((node) => node.id));
  assert.deepEqual(Object.keys(MARA_FINN_DEMO_GUEST_PHOTOS).sort(), guestItems().map((item) => item.publicId).sort());
  assert.deepEqual(
    ownerNodes().filter((node) => !MARA_FINN_DEMO_GUEST_NODE_IDS.has(node.id)).map((node) => node.title),
    ["The dress"],
  );
  for (const photo of Object.values(MARA_FINN_DEMO_OWNER_PHOTOS)) {
    assert.ok(existsSync(path.join(root, "public", photo.large)), photo.large);
    assert.ok(existsSync(path.join(root, "public", photo.small)), photo.small);
  }
  assert.equal(new Set(Object.values(MARA_FINN_DEMO_OWNER_PHOTOS).map((photo) => photo.large)).size, 8);
});

test("the plan stays apart from the pinned review story", () => {
  assert.equal(demoProjects.length, 3);
  assert.ok(!demoProjects.some((project) => project.slug === MARA_FINN_DEMO_SLUG));
  assert.ok(!MARA_FINN_DEMO_DATES.some((date) => date.date === "2026-09-12"), "retired wedding date");
  assert.ok(isAudienceTokenShape(MARA_FINN_DEMO_TOKEN));
  assert.deepEqual(validateMaster3ProjectSettings(MARA_FINN_DEMO_SETTINGS), MARA_FINN_DEMO_SETTINGS);
});

test("the photo files pass their check, and a bad set does not", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [photoScript, ...args], { encoding: "utf8" });
  const good = run();
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /16 files/);

  const folder = mkdtempSync(path.join(os.tmpdir(), "mara-finn-photos-"));
  try {
    cpSync(photoFolder, folder, { recursive: true });
    rmSync(path.join(folder, "cake-640.webp"));
    cpSync(path.join(photoFolder, "toast-640.webp"), path.join(folder, "toast-1536.webp"));
    writeFileSync(path.join(folder, "venue-640.webp"), "not a photo");
    writeFileSync(path.join(folder, "extra.webp"), "x");
    // A readable photo followed by a chunk that takes the set over the limit.
    const padding = Buffer.alloc(8 + 2 * 1024 * 1024);
    padding.write("EXIF", 0, "latin1");
    padding.writeUInt32LE(padding.length - 8, 4);
    writeFileSync(path.join(folder, "dress-640.webp"), padding, { flag: "a" });

    const bad = run("--check", folder);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /cake-640\.webp is missing/);
    assert.match(bad.stderr, /toast-1536\.webp is 640 by 427, expected 1536 by 1024/);
    assert.match(bad.stderr, /venue-640\.webp is not a readable WebP/);
    assert.match(bad.stderr, /extra\.webp is not one of the demo photos/);
    assert.match(bad.stderr, /dress-640\.webp carries metadata \(EXIF\)/);
    assert.match(bad.stderr, /over the 1536 KB limit/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
