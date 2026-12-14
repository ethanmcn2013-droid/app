import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MARA_FINN_DEMO_DATES } from "@/modules/timeline/lib/mara-finn-demo";
import { timelineShowcaseData } from "./showcase-data";
import { DESKTOP_SCRIPT, SHOWCASE_DAYS } from "./showcase-script";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

/** Everything the server hands the page: it becomes the page's HTML and its props, and nothing else does. */
const sent = JSON.stringify(timelineShowcaseData());

test("the showcase is never given the private date: not its name, its id, its note or its photos", () => {
  const hidden = MARA_FINN_DEMO_DATES.filter((date) => !date.guestsCanSee);
  assert.deepEqual(hidden.map((date) => date.title), ["The dress"], "the fixture still has one date that is the owner's alone");
  for (const date of hidden) {
    assert.ok(!sent.includes(date.title), "its name");
    assert.ok(!sent.includes(date.nodeId), "the owner's id for it");
    assert.ok(!sent.includes(date.publicId), "the guest id it would have");
    assert.ok(!sent.includes(date.description), "the owner's note");
    assert.ok(!sent.includes(date.date), "its day");
    for (const photo of date.photos) {
      assert.ok(!sent.includes(photo.small) && !sent.includes(photo.large), "its photos");
      assert.ok(!sent.includes(photo.alt), "what its photos show");
    }
  }
  assert.doesNotMatch(sent, /\bdress|fitting|tissues/i);
  // No owner's words or ids for any date at all.
  for (const date of MARA_FINN_DEMO_DATES) {
    assert.ok(!sent.includes(date.nodeId));
    assert.ok(!sent.includes(date.description));
  }
});

test("it is the guest page on three days: seven dates, each with its three photos", () => {
  const data = timelineShowcaseData();
  assert.deepEqual(Object.keys(data.days), ["planning", "wedding", "after"]);
  for (const [day, dto] of Object.entries(data.days)) {
    assert.equal(dto.today, SHOWCASE_DAYS[day as keyof typeof SHOWCASE_DAYS]);
    assert.equal(dto.label, "Mara & Finn");
    const items = dto.sections.flatMap((section) => section.items);
    assert.equal(items.length, 7);
    assert.deepEqual(items.map((item) => item.publicId).sort(), Object.keys(data.photos).sort());
  }
  // The same dates, in the same order, on every day: only what is behind them changes, so the line never moves.
  const order = (day: keyof typeof data.days) => data.days[day].sections.flatMap((section) => section.items).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")).map((item) => `${item.date}|${item.title}`);
  assert.deepEqual(order("wedding"), order("planning"));
  assert.deepEqual(order("after"), order("planning"));
  for (const set of Object.values(data.photos)) {
    assert.equal(set.length, 3);
    for (const photo of set) assert.match(photo.small, /^\/demo\/mara-finn\/[a-z-]+-960\.webp$/);
  }
});

test("the route reads nothing but the fixture, is public, and is not for indexing", () => {
  const page = read("../../../app/showcase/timeline/page.tsx");
  const layout = read("../../../app/showcase/layout.tsx");
  // No account, link, database or cookie can reach it: the only data it imports is the showcase's own.
  assert.doesNotMatch(page, /from "@\/(server|lib\/auth)|\/server\/|cookies\(|headers\(|resolveAudienceTimeline|getTimelineGuestServices|@clerk/);
  assert.match(page, /timelineShowcaseData\(\)/);
  assert.match(page, /momentOf\(one\(asked\.t\), DESKTOP_SCRIPT\.durationMs\)/);
  assert.match(layout, /robots: \{ index: false, follow: false, noarchive: true, nosnippet: true \}/);
  assert.match(layout, /canonical: null/);
  const data = read("./showcase-data.ts");
  assert.deepEqual([...data.matchAll(/from "([^"]+)"/g)].map((match) => match[1]).sort(), ["./showcase-script", "@/modules/timeline/lib/audience-timeline", "@/modules/timeline/lib/mara-finn-demo"]);
  assert.doesNotMatch(data, /OwnerPhotos|MARA_FINN_DEMO_DATES|MARA_FINN_DEMO_SETTINGS/);
  assert.ok(DESKTOP_SCRIPT.durationMs > 0);
});

test("the showcase may be framed by the marketing site and by nothing else, and carries no analytics", () => {
  const config = read("../../../../next.config.ts");
  // It gets no X-Frame-Options at all (AD-012's way), and an enforced frame-ancestors that names the marketing origin.
  assert.match(config, /source: "\/\(\(\?!embed\/\|showcase\/\)\.\*\)"/);
  assert.match(config, /source: "\/showcase\/:path\*"/);
  assert.match(config, /showcaseFrameHeaders[\s\S]*?filter[\s\S]*?X-Frame-Options/);
  assert.match(config, /const showcaseFrameAncestors = \[\s*"https:\/\/signalstudio\.ie"/);
  assert.match(config, /noThirdPartyAnalyticsCsp\(showcaseFrameAncestors\)/);
  assert.doesNotMatch(config.slice(config.indexOf("const showcaseFrameAncestors"), config.indexOf("const showcaseFrameHeaders")), /frame-ancestors \*|vercel\.app/);
  const analytics = read("../../../lib/public-analytics-boundary.ts");
  assert.match(analytics, /ANALYTICS_EXCLUDED_ROOTS = \[[^\]]*"\/showcase"/);
});

test("the script's press on Share shows what a copy shows, and sends nothing: no clipboard, no share sheet", () => {
  const share = read("../app/audience/shared-timeline-artifact.tsx");
  // The one place either is called is behind the check that a script is not the one pressing.
  assert.match(share, /const outcome = scripted\?\.\(\) \? "copied" : await shareCurrentUrl\(label, url\);/);
  assert.equal(share.match(/shareCurrentUrl\(/g)?.length, 2);
  const page = read("./timeline-showcase.tsx");
  assert.match(page, /<GuestShare [^>]*scripted=\{pressedByScript\}/);
  assert.doesNotMatch(page, /navigator\.(share|clipboard)|execCommand/);
  assert.doesNotMatch(read("./showcase-script.ts"), /navigator\.|clipboard/);
});
