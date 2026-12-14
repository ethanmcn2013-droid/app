import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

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
  MARA_FINN_DEMO_VENUE,
  MARA_FINN_SPARSE_LENGTHS,
  maraFinnDemoDto,
  maraFinnDemoGuestPhotos,
  maraFinnDemoOwnerPhotos,
  reviewDayOf,
} from "@/modules/timeline/lib/mara-finn-demo";
import { validateAudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import {
  demoEffectiveNodes,
  demoProjectPresentation,
  demoProjects,
  getDemoProjectFixture,
  weddingDemoWorkspace,
} from "@/modules/timeline/lib/roadmap/demo-data";

// The Timeline client opens its connection when it is first imported, which
// the server tests below do only after this: a temporary local file.
process.env.TIMELINE_DATABASE_URL = pathToFileURL(
  path.join(mkdtempSync(path.join(os.tmpdir(), "mara-finn-demo-")), "timeline.db"),
).href;
delete process.env.TIMELINE_AUTH_TOKEN;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

/** Runs as one access mode. `deployment` is what the build was stamped with. */
async function inMode<T>(mode: string, deployment: string | undefined, work: () => Promise<T>): Promise<T> {
  const names = [
    "NEXT_PUBLIC_SIGNAL_ACCESS_MODE", "SIGNAL_ACCESS_MODE", "NEXT_PUBLIC_DEMO_MODE", "DEMO_MODE",
    "NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV",
  ];
  const before = names.map((name) => [name, process.env[name]] as const);
  for (const name of names) delete process.env[name];
  process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = mode;
  if (deployment) process.env.NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV = deployment;
  try {
    return await work();
  } finally {
    for (const [name, value] of before) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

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

test("the guest page says who gave the timeline, and nothing else is new", () => {
  // On the pinned day and on every review day.
  for (const dto of [MARA_FINN_DEMO_DTO, ...["day-planning", "day-wedding", "day-after", "day-year-later", "photos-sparse"].map((say) => maraFinnDemoDto(reviewDayOf(say)))]) {
    assert.equal(dto.giftedBy, MARA_FINN_DEMO_VENUE);
    assert.deepEqual(validateAudienceTimelineDto(dto), dto, "it passes the production validator as it stands");
    assert.deepEqual(
      Object.keys(dto).sort(),
      ["audienceKind", "giftedBy", "label", "lastUpdatedAt", "ownerDisplayLabel", "presentation", "primaryDate", "publicationId", "sections", "today", "version"],
    );
  }
  assert.equal(MARA_FINN_DEMO_VENUE, "Beech Avenue House");
  // The venue's name is all a guest gets of the gift: no code, no slug, no contact, no private date.
  const sent = JSON.stringify(MARA_FINN_DEMO_DTO);
  assert.doesNotMatch(sent, /sponsor|comp:|venue_edition|@|\bdress\b|2026-10-24/i);
});

test("photos follow the dates each reader can see", () => {
  assert.deepEqual(Object.keys(MARA_FINN_DEMO_OWNER_PHOTOS), ownerNodes().map((node) => node.id));
  assert.deepEqual(Object.keys(MARA_FINN_DEMO_GUEST_PHOTOS).sort(), guestItems().map((item) => item.publicId).sort());
  assert.deepEqual(
    ownerNodes().filter((node) => !MARA_FINN_DEMO_GUEST_NODE_IDS.has(node.id)).map((node) => node.title),
    ["The dress"],
  );
  // Seven pictures on the guest's line, each date's own.
  const marks = buildM4Model(MARA_FINN_DEMO_DTO, { viewer: "guest", photos: maraFinnDemoGuestPhotos() }).marks;
  assert.deepEqual(
    marks.map((mark) => [mark.title, mark.photo?.large]),
    MARA_FINN_DEMO_DATES.filter((date) => date.guestsCanSee).map((date) => [date.title, date.photos[0].large]),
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

test("the guest link and the owner's shared page agree in demo and review mode", async () => {
  const { DEMO_AUDIENCE_DTO, DEMO_AUDIENCE_TOKEN, getOwnerAudiencePublications, resolveAudienceTimeline } =
    await import("@/modules/timeline/server/audience-timeline");
  const { readSharedPage } = await import("@/modules/timeline/server/shared-page-request");

  for (const mode of ["demo", "review"]) {
    await inMode(mode, undefined, async () => {
      assert.deepEqual(await resolveAudienceTimeline(MARA_FINN_DEMO_TOKEN), { kind: "ok", dto: MARA_FINN_DEMO_DTO });
      // The first demo link still opens its own page, and nothing else opens.
      assert.deepEqual(await resolveAudienceTimeline(DEMO_AUDIENCE_TOKEN), { kind: "ok", dto: DEMO_AUDIENCE_DTO });
      assert.deepEqual(await resolveAudienceTimeline(`${MARA_FINN_DEMO_TOKEN.slice(0, -1)}1`), { kind: "invalid" });

      const [page, ...others] = await getOwnerAudiencePublications(weddingDemoWorkspace.slug);
      assert.equal(others.length, 0);
      assert.equal(page.projectSlug, MARA_FINN_DEMO_SLUG);
      assert.equal(page.state, "published");
      assert.deepEqual(
        page.items.map((item) => [item.sourceRelation, item.publicId, item.title, item.calendarDate]),
        MARA_FINN_DEMO_DATES.filter((date) => date.guestsCanSee)
          .map((date) => [date.nodeId, date.publicId, date.title, date.date]),
      );

      const shared = await readSharedPage(weddingDemoWorkspace.slug, MARA_FINN_DEMO_SLUG);
      assert.equal(shared?.hasWorkingLink, true);
      assert.deepEqual(shared?.visibleNodeIds, [...MARA_FINN_DEMO_GUEST_NODE_IDS]);
      // A neighbouring plan in the same workspace has no page of its own.
      const neighbour = demoEffectiveNodes(weddingDemoWorkspace.slug)
        .find((node) => node.projectSlug !== MARA_FINN_DEMO_SLUG);
      assert.ok(neighbour);
      assert.equal((await readSharedPage(weddingDemoWorkspace.slug, neighbour.projectSlug))?.state, "none");
    });
  }
});

test("the demo link opens nothing outside demo mode, even on a production build with the flag left on", async () => {
  const { getOwnerAudiencePublications, resolveAudienceTimeline } =
    await import("@/modules/timeline/server/audience-timeline");
  const { db } = await import("@/modules/timeline/server/db/timeline-client");
  const { sql } = await import("drizzle-orm");
  const baseline = readFileSync(path.join(root, "drizzle-timeline", "0000_timeline_baseline.sql"), "utf8");
  for (const statement of baseline.split("--> statement-breakpoint")) {
    if (statement.trim()) await db.run(sql.raw(statement));
  }

  for (const [mode, deployment] of [["development", undefined], ["production", undefined], ["demo", "production"], ["review", "production"]] as const) {
    await inMode(mode, deployment, async () => {
      assert.deepEqual(await resolveAudienceTimeline(MARA_FINN_DEMO_TOKEN), { kind: "invalid" }, `${mode} on ${deployment}`);
      assert.deepEqual(await getOwnerAudiencePublications(weddingDemoWorkspace.slug), [], `${mode} on ${deployment}`);
    });
  }
});

test("the owner can open the page's details", async () => {
  const { requireUser, resolveTimelineContext } = await import("@/modules/timeline/server/auth");
  await inMode("review", undefined, async () => {
    const userId = await requireUser();
    const context = await resolveTimelineContext(userId, weddingDemoWorkspace.slug);
    assert.equal(context?.workspace.ownerUserId, userId);
  });
});

test("the photo files pass their check, and a bad set does not", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [photoScript, ...args], { encoding: "utf8" });
  const good = run();
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /48 files/);

  const folder = mkdtempSync(path.join(os.tmpdir(), "mara-finn-photos-"));
  try {
    cpSync(photoFolder, folder, { recursive: true });
    rmSync(path.join(folder, "cake-960.webp"));
    cpSync(path.join(photoFolder, "toast-960.webp"), path.join(folder, "toast-1536.webp"));
    writeFileSync(path.join(folder, "venue-960.webp"), "not a photo");
    writeFileSync(path.join(folder, "extra.webp"), "x");
    // A readable photo followed by a chunk that takes it, and the set, over their limits.
    const padding = Buffer.alloc(8 + 25 * 1024 * 1024);
    padding.write("EXIF", 0, "latin1");
    padding.writeUInt32LE(padding.length - 8, 4);
    writeFileSync(path.join(folder, "dress-960.webp"), padding, { flag: "a" });

    const bad = run("--check", folder);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /cake-960\.webp is missing/);
    assert.match(bad.stderr, /toast-1536\.webp is 960 by 640, expected 1536 by 1024/);
    assert.match(bad.stderr, /venue-960\.webp is not a readable WebP/);
    assert.match(bad.stderr, /extra\.webp is not one of the demo photos/);
    assert.match(bad.stderr, /dress-960\.webp carries metadata \(EXIF\)/);
    assert.match(bad.stderr, /dress-960\.webp is \d+ KB, over the 1024 KB limit for one photo/);
    assert.match(bad.stderr, /over the 24576 KB limit/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("every date has three photos, cover first; the eight covers are the files they always were", () => {
  assert.deepEqual(
    MARA_FINN_DEMO_DATES.map((date) => [date.title, date.photos[0].large]),
    [
      ["We got engaged", "/demo/mara-finn/engaged-1536.webp"],
      ["Venue booked", "/demo/mara-finn/venue-1536.webp"],
      ["Save the dates posted", "/demo/mara-finn/save-the-dates-1536.webp"],
      ["The dress", "/demo/mara-finn/dress-1536.webp"],
      ["Invitations sent", "/demo/mara-finn/invitations-1536.webp"],
      ["Cake tasting", "/demo/mara-finn/cake-1536.webp"],
      ["Rehearsal dinner", "/demo/mara-finn/toast-1536.webp"],
      ["The wedding day", "/demo/mara-finn/wedding-day-1536.webp"],
    ],
  );
  assert.deepEqual(MARA_FINN_DEMO_DATES.map((date) => date.photos.length), [3, 3, 3, 3, 3, 3, 3, 3]);
  // After each cover, the A and C frames of its own date.
  for (const date of MARA_FINN_DEMO_DATES) {
    const name = date.photos[0].large.replace(/^\/demo\/mara-finn\/(.+)-1536\.webp$/, "$1");
    assert.deepEqual(date.photos.map((photo) => photo.large), ["", "-a", "-c"].map((letter) => `/demo/mara-finn/${name}${letter}-1536.webp`), date.title);
  }
  assert.deepEqual(
    MARA_FINN_DEMO_DATES.find((date) => date.title === "The wedding day")!.photos.map((photo) => photo.small),
    ["/demo/mara-finn/wedding-day-960.webp", "/demo/mara-finn/wedding-day-a-960.webp", "/demo/mara-finn/wedding-day-c-960.webp"],
  );
  const every = MARA_FINN_DEMO_DATES.flatMap((date) => date.photos);
  for (const photo of every) {
    assert.ok(photo.alt.trim().length > 0 && !/[!]/.test(photo.alt), photo.large);
    assert.ok(existsSync(path.join(root, "public", photo.large)), photo.large);
    assert.ok(existsSync(path.join(root, "public", photo.small)), photo.small);
  }
  assert.equal(new Set(every.map((photo) => photo.large)).size, every.length, "no photo twice");
  assert.deepEqual(maraFinnDemoOwnerPhotos(), Object.fromEntries(MARA_FINN_DEMO_DATES.map((date) => [date.nodeId, date.photos])));
});

test("the guest page's photos leave out every frame of the dress", () => {
  const dress = MARA_FINN_DEMO_DATES.find((date) => date.title === "The dress")!;
  assert.equal(dress.guestsCanSee, false);
  assert.deepEqual(dress.photos.map((photo) => photo.small), ["/demo/mara-finn/dress-960.webp", "/demo/mara-finn/dress-a-960.webp", "/demo/mara-finn/dress-c-960.webp"]);
  for (const review of [null, reviewDayOf("photos-sparse"), reviewDayOf("day-after")]) {
    const sent = JSON.stringify([maraFinnDemoDto(review), maraFinnDemoGuestPhotos(review)]);
    for (const photo of dress.photos) {
      assert.ok(!sent.includes(photo.large) && !sent.includes(photo.small) && !sent.includes(photo.alt), photo.large);
    }
    assert.doesNotMatch(sent, /\/dress-/, "no file of the dress, whatever its frame");
    // Seven dates, and every photo there belongs to one of them.
    const guestSet = Object.values(maraFinnDemoGuestPhotos(review)).flat();
    const shared = MARA_FINN_DEMO_DATES.filter((date) => date.guestsCanSee).flatMap((date) => date.photos);
    assert.ok(guestSet.every((photo) => shared.includes(photo)));
    if (!review?.sparse) assert.equal(guestSet.length, 21);
    assert.doesNotMatch(sent, /\bdress\b|2026-10-24/i);
    assert.ok(!(dress.publicId in maraFinnDemoGuestPhotos(review)));
  }
});

test("review can read the plan on another day, and with every count of photos from none to three", () => {
  assert.equal(reviewDayOf(null), null);
  assert.equal(reviewDayOf(""), null);
  assert.equal(reviewDayOf("photo-slow"), null, "other review switches are not days");
  assert.deepEqual(reviewDayOf("day-planning"), { today: "2026-07-16", sparse: false });
  assert.deepEqual(reviewDayOf("day-wedding"), { today: "2027-09-18", sparse: false });
  assert.deepEqual(reviewDayOf("day-after"), { today: "2027-09-19", sparse: false });
  assert.deepEqual(reviewDayOf("day-year-later"), { today: "2028-09-18", sparse: false });
  assert.deepEqual(reviewDayOf("photos-sparse"), { today: "2026-07-16", sparse: true });
  assert.deepEqual(reviewDayOf("day-after,photos-sparse"), { today: "2027-09-19", sparse: true });

  assert.deepEqual(MARA_FINN_SPARSE_LENGTHS, [3, 1, 0, 3, 2, 1, 2, 3]);
  const sparse = maraFinnDemoOwnerPhotos(reviewDayOf("photos-sparse"));
  // Every date has three to give, so each keeps exactly the sparse count.
  assert.deepEqual(MARA_FINN_DEMO_DATES.map((date) => sparse[date.nodeId]?.length ?? 0), [3, 1, 0, 3, 2, 1, 2, 3]);
  const sparseGuests = maraFinnDemoGuestPhotos(reviewDayOf("photos-sparse"));
  assert.deepEqual(MARA_FINN_DEMO_DATES.filter((date) => date.guestsCanSee).map((date) => sparseGuests[date.publicId]?.length ?? 0), [3, 1, 0, 2, 1, 2, 3]);
  assert.ok(Object.values(sparse).every((set) => set.length > 0), "a date with none is left out");
  assert.ok(new Set(MARA_FINN_DEMO_DATES.map((date) => sparse[date.nodeId]?.length ?? 0)).has(0));

  // The guest page on each day is a valid page, with the dates behind it covered.
  for (const [say, covered] of [["day-planning", 3], ["day-wedding", 6], ["day-after", 7], ["day-year-later", 7]] as const) {
    const dto = maraFinnDemoDto(reviewDayOf(say));
    assert.deepEqual(validateAudienceTimelineDto(JSON.parse(JSON.stringify(dto))), dto, say);
    assert.equal(dto.today, reviewDayOf(say)!.today);
    assert.equal(dto.sections.find((section) => section.state === "covered")?.items.length ?? 0, covered, say);
  }
  assert.deepEqual(maraFinnDemoDto(), MARA_FINN_DEMO_DTO);
  assert.deepEqual(maraFinnDemoDto(reviewDayOf("day-planning")), MARA_FINN_DEMO_DTO, "the planning day is the pinned day");
});
