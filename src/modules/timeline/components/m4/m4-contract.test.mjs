import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Module, { createRequire } from "node:module";
import { test } from "node:test";
const testRequire = createRequire(import.meta.url);
const { build } = createRequire(testRequire.resolve("tsx/package.json"))("esbuild");

// Exercise the real DTO validator -> pure model -> server-rendered Master 4 page.
// Only CSS module names are substituted; no browser effects or service calls run.
// Replaces the Master 3 artifact contract: the same privacy and honesty rules,
// held against the component every timeline surface now renders.
const filename = fileURLToPath(new URL("./m4-contract-fixture.cjs", import.meta.url));
const bundled = await build({ stdin: {
  contents: `import React from 'react'; import {renderToStaticMarkup} from 'react-dom/server';
import {validateAudienceTimelineDto} from '../../lib/audience-timeline';
import {M4Timeline} from './m4-timeline';
export function render(value, props={}) {const {options={viewer:"guest"},...rest}=props;return renderToStaticMarkup(React.createElement(M4Timeline,{dto:validateAudienceTimelineDto(value),options,...rest}));}`,
  resolveDir: dirname(filename), loader: "tsx" }, alias: { "@": resolve(dirname(filename), "../../../../") },
  bundle: true, platform: "node", format: "cjs", write: false,
  jsx: "automatic", external: ["react", "react-dom/server"], plugins: [{ name: "css-module-names", setup(builder) {
    builder.onLoad({ filter: /\.module\.css$/ }, () => ({ contents: "export default new Proxy({}, {get:(_,key)=>key});", loader: "js" }));
  } }] });
const compiled = new Module(filename); compiled.filename = filename; compiled.paths = Module._nodeModulePaths(dirname(filename));
compiled._compile(bundled.outputFiles[0].text, filename);
const render = compiled.exports.render;
const source = readFileSync(new URL("./m4-timeline.tsx", import.meta.url), "utf8");
const model = readFileSync(new URL("./m4-model.ts", import.meta.url), "utf8");
const current = readFileSync(new URL("../../app/audience/current-project-preview-view.tsx", import.meta.url), "utf8");
const phonePreview = readFileSync(new URL("../artifact/timeline-phone-preview.tsx", import.meta.url), "utf8");
const item = (publicId, date, presentation, state = "later") => ({publicId,title:`Public milestone ${publicId}`,state,...(date?{date}:{}),...(presentation?{presentation}:{})});
const dto = (items=[], changes={}) => ({version:1,audienceKind:"module",publicationId:"synthetic-publication",label:"Community project",today:"2026-10-19",lastUpdatedAt:"2026-10-18T00:00:00Z",sections:[{state:"later",label:"Upcoming",items}],...changes});

test("the no-date contract: no sentinel date, no invented wedding, no calendar", () => {
  const html = render(dto());
  assert.match(html, /data-m4=""/); assert.match(html, /Soon/); assert.match(html, /dates to follow|on the line yet/i);
  assert.doesNotMatch(html, /2099|Married|Add to my calendar|Calendar added|Following as/);
  // The Signal Studio lockup: the ring and dot, then the name. No typed mark, and no "Made with".
  assert.match(html, /<footer class="footer">.*<span class="lockup"><svg[^>]*aria-hidden="true"[^>]*><circle[^>]*><\/circle><circle[^>]*><\/circle><\/svg><span>Signal Studio<\/span><\/span>/);
  assert.doesNotMatch(html, /Made with|signal<span>|timeline<span>|A gift from/);
});

test("validated optional presentation reaches the page, never arbitrary private fields", () => {
  const html = render(dto([item("one","2026-10-20",{forYou:true,note:"Bring the public invitation"}),item("end","2026-11-20",{final:true})],
    {presentation:{eyebrow:"A shared opening timeline",panelLabel:"Opening day",unitNoun:"opening day"}}));
  assert.match(html, /A shared opening timeline/); assert.match(html, /Bring the public invitation/);
  assert.match(html, /For you/); assert.match(html, /Public milestone end/);
  assert.throws(() => render({...dto(),workspaceId:"private-workspace"}), /forbidden/);
  assert.throws(() => render(dto([{...item("one","2026-10-20"),description:"Private task body"}])), /forbidden/);
});

test("private current preview cannot expose sharing, follow, calendar, venue referral or tracking", () => {
  const html = render(dto([item("one","2026-11-20")],{presentation:{giftName:"Synthetic venue",giftUrl:"https://venue.example",afterFollow:true}}),
    {privatePreview:true,options:{viewer:"guest",shareUrl:"https://example.test/published"}});
  assert.match(html, /This preview has no signup/);
  assert.doesNotMatch(html, /example\.test\/published|Share this timeline|Add to my calendar|Follow along|Email me updates|Synthetic venue|Planning your own day/);
  assert.match(current, /privatePreview/); assert.doesNotMatch(current, /QualifiedViewTracker|onShare|renderFollow|shareControl/);
});

test("date passage does not render incomplete generic tasks as done", () => {
  const html = render(dto([item("ordinary","2026-10-10"),item("future","2026-11-01")]));
  assert.match(html, /Date passed/);
  assert.doesNotMatch(html, /Done: Public milestone ordinary/);
});

test("school exam window has no complete or Next year assertion", () => {
  const html = render(dto([item("exam","2027-06-09",{final:true})],{today:"2027-06-12",presentation:{market:"school",during:{days:21,word:"Good luck",l1:"Exams",l2:"under way"},next:{label:"Next year",url:"https://school.example/next"}}}));
  assert.match(html, /Good luck/);
  assert.doesNotMatch(html, /timeline is complete|All \d+ .*complete|href="https:\/\/school.example\/next"/);
  const later = render(dto([item("exam","2027-06-09",{final:true})],{today:"2027-07-20",presentation:{market:"school",next:{label:"Sixth Year · Class of 2028",url:"https://school.example/next"}}}));
  assert.match(later, /href="https:\/\/school.example\/next"/);
});

test("Launch and School render as Master 4 draws them", () => {
  const launch = [item("fit","2026-08-14"),item("open","2026-09-12",{time:"10:00",place:"12 Main Street · Ballinvale"})];
  const before = render(dto(launch,{today:"2026-07-16",primaryDate:{label:"Opening day",date:"2026-09-12"},presentation:{market:"launch"}}));
  assert.match(before, /A shared opening timeline/); assert.match(before, /Doors open at 10am/); assert.match(before, /Add to my calendar/);
  const open = render(dto(launch,{today:"2026-09-20",primaryDate:{label:"Opening day",date:"2026-09-12"},presentation:{market:"launch"}}));
  assert.match(open, /Open/); assert.match(open, /now at/); assert.match(open, /Get directions/); assert.doesNotMatch(open, /Add to my calendar/);
  const school = render(dto([item("a","2026-09-01"),item("b","2026-11-01"),item("c","2027-06-09")],{audienceKind:"class",today:"2026-10-12"}));
  assert.match(school, /School year 2026–27/); assert.match(school, /The school year/); assert.match(school, /Add the 2 dates to come/);
  // How far along the plan is belongs to its owner. A guest is never given the count.
  assert.doesNotMatch(school, /\d+ of \d+|dates passed|dates done|already done|role="progressbar"/);
  const schoolOwner = render(dto([item("a","2026-09-01"),item("b","2026-11-01"),item("c","2027-06-09")],{audienceKind:"class",today:"2026-10-12"}),{options:{viewer:"owner"}});
  assert.match(schoolOwner, /1 of 3 dates passed/);
});

const shot = (id) => ({ large: `/photos/${id}-large`, small: `/photos/${id}-small`, width: 1600, height: 1200 });

test("a date with a photo shows it to a guest on the line, in both lists, and opens it; one without does not open", () => {
  const value = dto([item("one","2026-09-01"),item("two","2026-11-01"),item("day","2027-03-20")]);
  const html = render(value, { options: { viewer: "guest", photos: { one: [shot("one")], two: [shot("two")] } } });
  const stage = html.slice(html.indexOf('class="stage"'), html.indexOf('class="stack"')); const stack = html.slice(html.indexOf('class="stack"'));
  for (const part of [stage, stack]) for (const id of ["one", "two"]) {
    assert.match(part, new RegExp(`<button[^>]*data-m4-opens="${id}"`), id); assert.match(part, new RegExp(`<img[^>]*/photos/${id}-small`), id);
  }
  assert.doesNotMatch(html, /data-m4-opens="day"/);
  assert.match(stage, /aria-label="[^"]*Public milestone two[^"]*Open the photo\."/);
  // Its space is known before it loads, only the small one is asked for, and it waits until it is near.
  for (const img of html.match(/<img[^>]*>/g)) { assert.match(img, /width="1600"/); assert.match(img, /height="1200"/); assert.match(img, /loading="lazy"/); assert.doesNotMatch(img, /-large/); }
  // Without photos a guest's page has nothing to open.
  assert.doesNotMatch(render(value), /data-m4-opens|<img/);
});

test("a private date's photo never reaches the guest preview, and the owner's line keeps it", () => {
  const guestDto = dto([item("one","2026-11-01"),item("day","2027-03-20")]);
  const full = dto([item("one","2026-11-01"),item("two","2026-12-01"),item("day","2027-03-20")]);
  const options = { viewer: "owner", photos: { one: [shot("one")], two: [shot("two")] } };
  const props = { options, privateIds: new Set(["two"]), onOpenDate: () => {} };
  assert.match(render(full, props), /\/photos\/two-small/);
  assert.match(render(full, props), /aria-label="[^"]*Public milestone two[^"]*Just for you\. Has a photo\."/);
  const preview = render(full, { ...props, guestDto, startInPreview: true });
  assert.match(preview, /\/photos\/one-small/); assert.doesNotMatch(preview, /\/photos\/two/);
});

test("the picture held up over a mark: two or three photos once through, from the stylesheet alone, and never asked for with the page", () => {
  const value = dto([item("one","2026-11-01"),item("two","2026-12-01"),item("three","2026-12-15"),item("day","2027-03-20")]);
  const photos = { one: [shot("one"), shot("one-b"), shot("one-c")], two: [shot("two")], three: [shot("three"), shot("three-b")] };
  const html = render(value, { options: { viewer: "guest", photos } });
  const peeks = html.match(/<span aria-hidden="true" class="peek".*?<\/span>(?=<button|<span class="peekWords"|<\/li>)/g);
  assert.equal(peeks.length, 3);
  // In date order: a date with three photos, one with one, one with two.
  const [trio, single, pair] = peeks;
  // The page is sent with the cover alone; the others wait for the first time the peek opens.
  for (const peek of peeks) { assert.equal(peek.match(/<img/g).length, 1); assert.doesNotMatch(peek, /-b-small|-c-small|data-live|data-layer|data-back/); }
  assert.doesNotMatch(html, /one-b|one-c|three-b/);
  // One part of the line for each photo, and for one photo the peek as it always was: the picture and nothing else.
  assert.match(trio, /data-count="3"/); assert.equal(trio.match(/<span><span><\/span><\/span>/g).length, 3); assert.match(trio, /<span class="peekFrame"><img[^>]*data-m4-photo="one"/);
  assert.match(pair, /data-count="2"/); assert.equal(pair.match(/<span><span><\/span><\/span>/g).length, 2);
  assert.match(single, /^<span aria-hidden="true" class="peek" data-lifts="" style="[^"]*"><img[^>]*data-m4-photo="two"[^>]*class="print peekPrint"[^>]*\/><\/span>$/);
  // A guest's press opens the photo, so it is picked up from the peek; the owner's opens the card, and the peek gives way.
  for (const peek of peeks) assert.match(peek, /data-lifts=""/);
  assert.doesNotMatch(render(value, { options: { viewer: "owner", photos }, onOpenDate: () => {} }), /data-lifts/);

  const css = readFileSync(new URL("./m4-photo.module.css", import.meta.url), "utf8");
  // Opacity only, each photo over the last, and the whole pass inside five seconds. Never a loop.
  assert.match(css, /@keyframes peekIn \{ from \{ opacity: 0; \} to \{ opacity: 1; \} \}/);
  assert.match(css, /\.peek\[data-live\] \.peekMore \{ animation: peekIn 360ms ease-in-out both; \}/);
  assert.match(css, /\.peekMore \{[^}]*position: absolute;[^}]*opacity: 0;/);
  const delays = [...css.matchAll(/\.peekMore\[data-(?:layer="\d"|back)\] \{ animation-delay: (\d+)ms; \}/g)].map((found) => Number(found[1]));
  assert.deepEqual(delays, [990, 2350, 3710]);
  // Up at 290ms; the cover 700ms; then a 360ms fade and 1000ms for each of the others.
  assert.equal(990, 290 + 700); assert.equal(2350, 990 + 360 + 1000); assert.equal(3710, 2350 + 360 + 1000);
  assert.ok(Math.max(...delays) + 360 < 5000);
  const cycle = css.slice(css.indexOf(".peekFrame {"), css.indexOf("/* ── In a list"));
  assert.doesNotMatch(cycle, /infinite|alternate|animation-iteration-count/);
  // The line: a part fills from when its photo starts to come in until the next one does.
  assert.match(cycle, /span:nth-child\(1\) > span \{ animation: peekFill 700ms linear 290ms both; \}/);
  assert.match(cycle, /\[data-count="3"\] \.peekLine > span:nth-child\(2\) > span \{ animation: peekFill 1360ms linear 990ms both, peekClear 360ms ease-in-out 3710ms both; \}/);
  assert.match(cycle, /\[data-count="3"\] \.peekLine > span:nth-child\(3\) > span \{ animation: peekFill 1360ms linear 2350ms both, peekClear 360ms ease-in-out 3710ms both; \}/);
  assert.match(cycle, /\[data-count="2"\] \.peekLine > span:nth-child\(2\) > span \{ animation: peekFill 1360ms linear 990ms both, peekClear 360ms ease-in-out 2350ms both; \}/);
  // `data-peek` is the same rule as the pointer, and so is behind the same fine-pointer test.
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) \{\s*li:is\(:hover, \[data-peek\]\) > \.peek \{[^}]*\}\s*li:is\(:hover, \[data-peek\]\) > \* > \.dot \{[^}]*\}\s*\}/);
  assert.match(css, /li:has\(> button\[aria-expanded="true"\]\) > \.peek:not\(\[data-lifts\]\) \{ display: none; \}/);
  // Reduced motion: the cover alone.
  assert.match(css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)")), /\.peekMore, \.peekLine \{ display: none !important; \}/);
  // No timer: the page says when the peek opens, waits for the photos to be decoded, and the stylesheet does the rest.
  const peekSource = readFileSync(new URL("./m4-photo.tsx", import.meta.url), "utf8");
  const peek = peekSource.slice(peekSource.indexOf("export function PhotoPeek"), peekSource.indexOf("export function Prints"));
  assert.doesNotMatch(peek, /setTimeout|setInterval|requestAnimationFrame|\.animate\(/);
  assert.match(peek, /img\.decode\(\)/); assert.match(peek, /"transitionrun"/); assert.match(peek, /setAttribute\("data-live", ""\)/);
  assert.match(peek, /li\.matches\(":hover, \[data-peek\]"\)/); assert.match(peek, /button:focus-visible/);
  assert.match(peek, /photos\.slice\(1, MAX_PHOTOS_PER_DATE\)/);
});

const stageOf = (html) => html.slice(html.indexOf('class="stage"'), html.indexOf('class="stack"'));
const stackOf = (html) => html.slice(html.indexOf('class="stack"'));

test("up to three photos a date: the page draws the cover alone and says how many in words", () => {
  const value = dto([item("one","2026-11-01"),item("two","2026-12-01"),item("day","2027-03-20")]);
  const photos = { one: [shot("one"), shot("one-b"), shot("one-c")], two: [shot("two")] };
  const html = render(value, { options: { viewer: "guest", photos } });
  assert.match(html, /\/photos\/one-small/); assert.doesNotMatch(html, /one-b|one-c/);
  for (const part of [stageOf(html), stackOf(html)]) {
    assert.match(part, />(?:[^<]* · )?3 photos</); assert.doesNotMatch(part, /1 photos?|2 photos/);
    assert.match(part, /aria-label="[^"]*Public milestone one[^"]*Open the photos\."/);
    assert.match(part, /aria-label="[^"]*Public milestone two[^"]*Open the photo\."/);
  }
  // No stack glyph and no count on the line itself: its marks are the cover and the words they always had.
  const rail = html.slice(html.indexOf('class="railSection"'), html.indexOf("</section>", html.indexOf('class="railSection"')));
  assert.doesNotMatch(rail, />[^<]*\d photos</);
  const owner = render(value, { options: { viewer: "owner", photos }, onOpenDate: () => {} });
  assert.match(owner, /aria-label="[^"]*Public milestone one[^"]*Has 3 photos\."/);
});

test("Play all: offered from two moments, in a row the page already has, and never with one", () => {
  const value = dto([item("one","2026-11-01"),item("two","2026-12-01"),item("day","2027-03-20")]);
  const two = render(value, { options: { viewer: "guest", photos: { one: [shot("one"), shot("one-b")], two: [shot("two")] } } });
  const playButton = /<button[^>]*aria-haspopup="dialog"[^>]*>(?:<svg.*?<\/svg>)?(?:<span>)?Play all (?:<!-- -->)?2(?:<!-- -->)? moments(?:<\/span>)?<\/button>/g;
  // A guest's has two places and no more: the header for the stage, beside "Dates" on a phone.
  assert.equal(two.match(playButton)?.length, 2);
  assert.equal(stackOf(two).match(playButton)?.length, 1);
  assert.doesNotMatch(two, /private dates? included|Play guest view/);
  // On the stage it is in the header, immediately left of Share, and nowhere in the page under it.
  const withShare = render(value, { options: { viewer: "guest", photos: { one: [shot("one"), shot("one-b")], two: [shot("two")] } }, shareControl: "SHARE-HERE" });
  assert.match(withShare, /<div class="headerRight"><button type="button" class="btnOutline headPlay" aria-haspopup="dialog">.*?Play all[^<]*(?:<!-- -->[^<]*)*<\/span><\/button>SHARE-HERE<\/div><\/header>/);
  assert.doesNotMatch(stageOf(two), /Play all|class="play"/);
  // "Updated" is at the foot of a guest's page, before the mark, and not in the band.
  assert.match(stageOf(two), /<div class="bandHead"><h2[^>]*>Coming up<\/h2><div[^>]*><\/div><\/div>/);
  assert.match(stageOf(two), /<p class="footEnd"><span class="footUpdated">Updated 18 October<\/span><span class="lockup">/);
  // The phone keeps the header for the mark and Share: the header's own is hidden there.
  assert.match(readFileSync(new URL("./m4.module.css", import.meta.url), "utf8"), /@container m4 \(max-width: 960px\) \{[^}]*\}\s*\.m4 \.headPlay \{ display: none; \}/);
  assert.match(stackOf(two), /<div class="vlistHead"><h2[^>]*>Dates<\/h2><span class="play">/);
  assert.match(stackOf(two), /<footer class="footerStack"><p class="footEnd"><span class="lockup">.*?<\/span><span class="footUpdated">Updated 18 October<\/span><\/p>/);
  for (const photos of [{}, { one: [shot("one"), shot("one-b"), shot("one-c")] }]) {
    const html = render(value, { options: { viewer: "guest", photos } });
    assert.doesNotMatch(html, /Play all|class="play"|headPlay/);
    assert.doesNotMatch(stackOf(html), /<footer class="footerStack">.*Updated/);
  }
  // Nothing plays until it is pressed: no dialog is on the page.
  assert.doesNotMatch(two, /<dialog|data-m4-play/);
  assert.doesNotMatch(two, /milestones? included|!<|moments!/);
});

test("Play all, the owner's line: a private date with a photo is counted, and the guests' version is offered", () => {
  const guestDto = dto([item("one","2026-11-01"),item("three","2026-12-15"),item("day","2027-03-20")]);
  const full = dto([item("one","2026-11-01"),item("two","2026-12-01"),item("three","2026-12-15"),item("day","2027-03-20")]);
  const photos = { one: [shot("one")], two: [shot("two"), shot("two-b")], three: [shot("three")] };
  const props = { options: { viewer: "owner", photos }, privateIds: new Set(["two"]), onOpenDate: () => {}, guestDto };
  const owner = render(full, props);
  for (const part of [stageOf(owner), stackOf(owner)]) {
    assert.match(part, /Play all (?:<!-- -->)?3(?:<!-- -->)? moments/);
    assert.match(part, /<span>1 private date included<\/span><button[^>]*aria-haspopup="dialog"[^>]*>Play guest view<\/button>/);
  }
  // On the stage the heading's row holds the heading and the control alone; "Updated" and the owner's line are the row under it.
  assert.match(stageOf(owner), /<div class="bandHead"><h2[^>]*>Coming up<\/h2><div[^>]*><span class="play"><button[^>]*>(?:<svg.*?<\/svg>)?Play all[^<]*(?:<!-- -->[^<]*)*<\/button><\/span><\/div><\/div><div class="bandFoot"><p class="meta">Updated 18 October<\/p><span class="playPrivate[^"]*"><span>1 private date included<\/span>/);
  const pageCss = readFileSync(new URL("./m4.module.css", import.meta.url), "utf8");
  assert.match(pageCss, /\.bandFoot > \* \{ flex: none; \}/); assert.match(pageCss, /\.bandHead > h2 \{[^}]*white-space: nowrap/);
  // A private date with no photo is not played, so there is no line.
  const quiet = render(full, { ...props, options: { viewer: "owner", photos: { one: photos.one, three: photos.three } } });
  assert.match(quiet, /Play all (?:<!-- -->)?2(?:<!-- -->)? moments/); assert.doesNotMatch(quiet, /private dates? included|Play guest view/);
  // Previewing as a guest: the guests' moments, and nothing of the private date.
  const preview = render(full, { ...props, startInPreview: true });
  assert.match(preview, /Play all (?:<!-- -->)?2(?:<!-- -->)? moments/);
  assert.doesNotMatch(preview, /private dates? included|Play guest view|Public milestone two|\/photos\/two/);
  // The shared page is made from the guests' page alone.
  const shared = render(guestDto, { options: { viewer: "guest", photos } });
  assert.match(shared, /Play all (?:<!-- -->)?2(?:<!-- -->)? moments/);
  assert.doesNotMatch(shared, /private dates? included|Play guest view|Public milestone two|\/photos\/two/);
  assert.match(source, /buildM4Model\(guestDto, \{ \.\.\.options, viewer: "guest" \}\)/);
});

test("looking back: a wedding after its day leads with the names and the day's photo; without that photo it is as it was", () => {
  const wedding = (today) => dto([item("one","2026-11-01"),item("day","2027-03-20",{place:"Beech Avenue House · Ballinvale"})], { audienceKind: "couple", label: "Mara & Finn", today, primaryDate: { label: "Wedding day", date: "2027-03-20" } });
  const photos = { one: [shot("one")], day: [shot("day"), shot("day-b")] };
  const html = render(wedding("2027-03-21"), { options: { viewer: "guest", photos } });
  for (const part of [stageOf(html), stackOf(html)]) {
    assert.match(part, /<h1[^>]*>Mara &amp; Finn<\/h1>/);
    assert.match(part, /<span aria-hidden="true">Married at Beech Avenue House<\/span>/);
    assert.match(part, />Saturday 20 March 2027</);
    assert.match(part, /<img[^>]*src="\/photos\/day-large"[^>]*data-m4-photo="day"/);
    assert.match(part, /<button[^>]*aria-label="[^"]*Open the photos\."[^>]*data-m4-opens="day"/);
    assert.match(part, /Play all (?:<!-- -->)?2(?:<!-- -->)? moments/);
    assert.doesNotMatch(part, /class="big |class="bigStack /);
  }
  assert.doesNotMatch(stageOf(html), /class="panel"/);
  // No photo of the day, or the day not yet passed: the count and the panel, as before.
  const plain = render(wedding("2027-03-21"), { options: { viewer: "guest", photos: { one: photos.one } } });
  assert.equal(plain, render(wedding("2027-03-21"), { options: { viewer: "guest", photos: { one: photos.one, gone: photos.day } } }));
  assert.match(stageOf(plain), /class="big bigWord">Married</); assert.match(stageOf(plain), /class="panel"/);
  assert.doesNotMatch(plain, /class="back"|class="backStack"|day-large/);
  const before = render(wedding("2027-03-20"), { options: { viewer: "guest", photos } });
  assert.doesNotMatch(before, /class="back"|class="backStack"|day-large/); assert.match(stageOf(before), /class="panel"/);
});

test("photos: no service calls in the page's own files, and still under reduced motion", () => {
  for (const file of ["m4-photo.tsx", "m4-photo-viewer.tsx", "m4-photo-model.ts", "m4-play-model.ts"]) {
    assert.doesNotMatch(readFileSync(new URL(`./${file}`, import.meta.url), "utf8"), /\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|server\/actions/, file);
  }
  const viewer = readFileSync(new URL("./m4-photo-viewer.tsx", import.meta.url), "utf8");
  assert.match(viewer, /prefers-reduced-motion: reduce/); assert.match(viewer, /showModal\(\)/); assert.match(viewer, /"Escape"/);
  const photoCss = readFileSync(new URL("./m4-photo.module.css", import.meta.url), "utf8");
  const reduced = photoCss.slice(photoCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  for (const moving of [".dot", ".peek", ".print", ".large", ".shot", ".playWords", ".playNote", ".playEnd"]) assert.ok(reduced.includes(moving), moving);
  // Replay is ink on white in every state, and the words and controls are the photo's own column.
  assert.match(photoCss, /\.viewer \.playBtnSolid, \.viewer \.playBtnSolid:hover, \.viewer \.playBtnSolid:focus-visible \{[^}]*color: rgb\(18 17 16\)/);
  assert.match(photoCss, /\.playGroup \{[^}]*width: var\(--col\)/); assert.match(photoCss, /\.playBar \{[^}]*width: var\(--col\)/);
  // The owner's strip: the cover named on the photo, "Make cover" in words under the others, a real button to take one away, and nothing replaced.
  const strip = readFileSync(new URL("./m4-photo.tsx", import.meta.url), "utf8");
  for (const words of ["PHOTO_COPY.cover", "PHOTO_COPY.makeCover", "PHOTO_COPY.confirm", "photo.move(key, -1)", "photo.remove(asked.key)"]) assert.ok(strip.includes(words), words);
  assert.doesNotMatch(strip, /PHOTO_COPY\.replace|Replace/);
  // No bare arrows, which read as "next photo": the one move is said in words, and the cover's name is a chip on the photo.
  assert.doesNotMatch(strip, /MoveIcon|tileMove\b|moveEarlier|moveLater/);
  assert.match(photoCss, /\.tileCover \{[^}]*position: absolute;[^}]*bottom: 6px/);
  assert.match(photoCss.slice(photoCss.indexOf("@media (max-width: 767px)")), /\.tileBar, \.tileMake \{ min-height: 44px; \}/);
  // A press on the photo leaves the keyboard in the dialog, and a slow photo's wait is counted only while it plays in sight.
  assert.equal(viewer.match(/tabIndex=\{-1\}/g)?.length, 2);
  assert.match(viewer, /if \(timer \|\| told\.current \|\| document\.hidden\) return;/); assert.match(viewer, /waiting=\{playing\}/);
  // What plays is fixed as it starts.
  assert.match(viewer, /const \[timeline\] = useState\(given\);/);
  // Only a date's cover lies where the viewer lifts from.
  assert.match(strip, /id=\{index === 0 \? id : undefined\}/);
});

test("going along in the viewer never shows an empty frame: the one before stays beneath, and the photos either side are decoded ahead", () => {
  const viewer = readFileSync(new URL("./m4-photo-viewer.tsx", import.meta.url), "utf8");
  const photoCss = readFileSync(new URL("./m4-photo.module.css", import.meta.url), "utf8");
  // The photo before is kept as the very element it was (keyed by the photo), under the one coming in, and goes only late in the change.
  assert.match(viewer, /<div key=\{under\.id\} ref=\{underRef\} data-under=""/);
  assert.match(viewer, /<div key=\{shown\.id\} ref=\{frameRef\} data-viewer-keep=""/);
  assert.match(viewer, /underRef\.current\?\.animate\(\[\{ opacity: 1 \}, \{ opacity: 1, offset: 0\.55 \}, \{ opacity: 0 \}\]/);
  assert.match(photoCss, /\.frame\[data-under\] \{ position: absolute; left: 50%; top: 50%; translate: -50% -50%; pointer-events: none; \}/);
  // Nothing is kept beneath where less motion is asked for: the change is a cut, with no fade to leave a gap.
  assert.match(viewer, /if \(!still\(\)\) setBefore\(shown \?\? null\);/);
  // Both sizes of the photo before and the photo after are fetched and decoded while this one is looked at.
  assert.match(viewer, /for \(const photo of \[earlierPhoto, laterPhoto\]\) \{\s*for \(const src of photo \? \[photo\.small, photo\.large\] : \[\]\)/);
  assert.match(viewer, /void image\.decode\?\.\(\)\.catch\(\(\) => undefined\);/);
  // A photo's place on the page is given back even if the page was drawn again while it was held.
  assert.match(viewer, /for \(const el of \[\.\.\.places, \.\.\.lying\(shownId\)\]\) delete el\.dataset\.lifted;/);
  // Play all opens dark first, and the photo only once the page behind is covered.
  assert.match(viewer, /darkRef\.current\?\.animate\(\[\{ opacity: 0 \}, \{ opacity: 1 \}\], \{ duration: PLAY_DARK_MS/);
  assert.match(viewer, /roomRef\.current\?\.animate\(\[\{ opacity: 0 \}, \{ opacity: 1 \}\], \{ duration: 220, delay: PLAY_DARK_MS, easing: "ease-out", fill: "backwards" \}\)/);
});

test("the phone preview is the same page and never counts a view or calls storage", () => {
  assert.match(phonePreview, /<M4Timeline dto=\{timeline\}/);
  assert.doesNotMatch(phonePreview, /\bfetch\s*\(|sendBeacon|\/api\//);
  assert.doesNotMatch(source, /sendBeacon|QualifiedViewTracker|\bfetch\s*\(/);
});

test("calendar and share copy says what happened, never saved or delivered", () => {
  assert.match(model, /Google Calendar opened in a new tab\. Press Save there/);
  assert.match(model, /The calendar file is downloading\. Open it to add the date/);
  for (const text of [source, model]) assert.doesNotMatch(text, /Calendar added|Successfully followed|Email delivered/);
  assert.doesNotMatch(render(dto()), /Add to my calendar/);
});

const css = readFileSync(new URL("./m4.module.css", import.meta.url), "utf8");
const said = dto([item("day", "2027-03-20")]);

test("guest no-date copy unchanged, and the owner's question never reaches a guest", () => {
  const first = { firstDate: "ASK-THE-DAY", heroAction: "SET-THE-DAY", suggestions: "SUGGESTED-DATES" };
  const guest = render(dto(), first);
  assert.match(guest, /Soon/); assert.match(guest, /nothing/); assert.match(guest, /on the line yet/);
  assert.match(guest, /Dates will appear here soon\./);
  assert.doesNotMatch(guest, /ASK-THE-DAY|SET-THE-DAY|SUGGESTED-DATES|railBare/);
  const owner = render(dto(), { ...first, heroAction: undefined, options: { viewer: "owner" } });
  assert.match(owner, /ASK-THE-DAY/); assert.match(owner, /railBare/); assert.match(owner, /No date yet/);
  assert.doesNotMatch(owner, /on the line yet|No dated milestones yet|Dates will appear here soon/);
  // One copy of the question, whatever the width, and one name above it.
  assert.equal(owner.split("ASK-THE-DAY").length - 1, 1);
  assert.equal(owner.split("<h1").length - 1, 1);
  assert.doesNotMatch(owner, /data-m4-count/);
  // "Not sure yet": the count stays, with the way back beside it.
  const unsure = render(dto(), { heroAction: "SET-THE-DAY", options: { viewer: "owner" } });
  assert.match(unsure, /Soon/); assert.match(unsure, /to follow/); assert.match(unsure, /SET-THE-DAY/);
  // Once a date is on the line the question has no place, whoever passes it.
  assert.doesNotMatch(render(said, { ...first, options: { viewer: "owner" } }), /ASK-THE-DAY|SET-THE-DAY/);
});

test("the page says dates, never milestones, to the owner and to guests", () => {
  const plan = [{ publicId: "a", title: "Tasting", state: "later", date: "2026-10-01" }, { publicId: "b", title: "Invitations", state: "later", date: "2026-11-01" }, { publicId: "c", title: "The big day", state: "later", date: "2027-03-20" }, { publicId: "d", title: "Photographer", state: "later" }];
  for (const items of [[], [plan[2]], plan]) for (const viewer of ["owner", "guest"]) for (const audienceKind of ["module", "couple", "class"]) {
    const html = render(dto(items, { audienceKind }), { options: { viewer, hiddenCount: 1 } });
    assert.doesNotMatch(html, /milestone/i, `${viewer} ${audienceKind} ${items.length}`);
  }
  const owner = render(dto([plan[2]]), { options: { viewer: "owner" } });
  assert.match(owner, /0 of 1 date done/); assert.match(owner, /The big day is the only date\./);
  assert.match(owner, /Guests see only the dates you choose\. Your tasks and notes stay private\./); assert.match(owner, /aria-label="Dates done"/);
});

test("the focused field draws one ring: the pill's, never the input's as well", () => {
  assert.match(css, /\.m4 \.field > input:focus-visible \{ outline: none; \}/);
  assert.match(css, /\.field:has\(> input:focus\) \{[^}]*box-shadow/);
  assert.doesNotMatch(css, /\.field:focus-within/);
  // High contrast drops shadows, so the ring is an outline there.
  assert.match(css.slice(css.indexOf("@media (forced-colors: active)")), /\.field:has\(> input:focus\) \{ outline: 2px solid Highlight/);
});

test("reduced-motion block lists the new classes", () => {
  const block = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"), css.indexOf("@media (forced-colors: active)"));
  for (const name of ["railDraw", "markIn", "markAdd", "vrowIn", "vrowAdd", "sugIn"]) {
    assert.match(css, new RegExp(`\\.${name} \\{[^}]*animation:`), `${name} moves`);
    assert.match(block, new RegExp(`\\.${name}\\b[^{]*\\{ animation: none; \\}`), `${name} is still under reduced motion`);
  }
  // Arrival moves transform and opacity only.
  for (const frames of css.match(/@keyframes m4(mark|rise|grow) \{[^@]*?\}\s*\}/g) ?? []) assert.doesNotMatch(frames, /width|height|left|top|margin/);
  // The count-in is script: it reads the same preference and shows the value at once.
  assert.match(readFileSync(new URL("./use-count-in.ts", import.meta.url), "utf8"), /prefers-reduced-motion: reduce/);
});

test("no arrival motion for guests", () => {
  const moving = /railDraw|markIn|markAdd|vrowIn|vrowAdd|countIn/;
  assert.match(render(said, { arrival: true, options: { viewer: "owner" } }), /railDraw/);
  assert.match(render(said, { arrival: true, options: { viewer: "owner" } }), /markIn/);
  assert.doesNotMatch(render(said, { arrival: true }), moving);
  assert.doesNotMatch(render(said, { options: { viewer: "owner" } }), moving);
  // The owner's own guest preview is a guest view too.
  assert.doesNotMatch(render(said, { arrival: true, startInPreview: true, options: { viewer: "owner" } }), moving);
  // The spoken count holds the real value from the first frame.
  assert.match(render(said, { arrival: true, options: { viewer: "owner" } }), /152 days until/);
});

test("a script may play a guest's page arriving (the showcase), and only a script: it holds the count, the line draws, each mark lands in turn", () => {
  const moving = /railDraw|markLand|vrowLand|countIn/;
  // Left out, or null, a guest's page is simply there, as before.
  assert.doesNotMatch(render(said), moving);
  assert.doesNotMatch(render(said, { entrance: null }), moving);
  // Held part-way: the number is wherever the script's clock is, the real one keeps its width, and the spoken count is whole from the first frame.
  const several = dto([item("one", "2026-11-01"), item("two", "2026-12-01"), item("day", "2027-03-20")]);
  assert.doesNotMatch(render(several), moving);
  const half = render(several, { entrance: 0.5 });
  assert.match(half, /class="countIn"><span class="countInGhost">152<\/span><span class="countInLive">\d+<\/span>/);
  assert.match(half, /152 days until/);
  assert.match(render(said, { entrance: 0 }), /class="countInLive">0</);
  assert.doesNotMatch(render(said, { entrance: 1 }), /countIn/);
  assert.match(half, /class="rail railDraw"/);
  const stage = stageOf(half);
  const lands = [...stage.matchAll(/<li class="node markLand" style="[^"]*--land:(\d+)"/g)].map((match) => Number(match[1]));
  assert.ok(lands.length > 0 && lands.every((n, i) => n === i), "every mark lands, in the line's order");
  assert.doesNotMatch(stage, /markIn|markAdd/);
  assert.match(half.slice(half.indexOf('class="stack"')), /class="vrow vrowLand[^"]*"/);
  // It is the script's clock, not the page's: nothing here starts a timer.
  const hook = readFileSync(new URL("./use-count-in.ts", import.meta.url), "utf8");
  assert.match(hook, /if \(typeof held === "number"\) return;\n\s+if \(!play \|\| landed\.current \|\| reducedMotion\(\)\) return;/);
  // The owner's page has its own arrival and takes no part in this one.
  assert.doesNotMatch(render(said, { entrance: 0.5, options: { viewer: "owner" } }), moving);
  // Words fade and only the dot grows; where less motion is asked for, neither.
  const css = readFileSync(new URL("./m4.module.css", import.meta.url), "utf8");
  assert.match(css, /\.markLand > \* \{ animation: m4fade /);
  assert.match(css, /\.markLand > \.dotBox \{ animation: m4mark /);
  assert.match(css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)")), /\.markLand > \*, \.vrowLand \{ animation: none; \}/);
  // What a script's pointer rests on shows it as a real one would (`data-hover`), by the same rule.
  assert.match(css, /\.btnOutline:is\(:hover, \[data-hover\]\) \{/);
  assert.match(css, /\.nodeOpens:is\(:hover, \[data-hover\]\) \.nodeTitle/);
  assert.match(readFileSync(new URL("./m4-photo.module.css", import.meta.url), "utf8"), /\.round:is\(:hover, \[data-hover\]\) \{/);
});

test("the arrival plays once: nothing is left on the page that could play it again", () => {
  const moving = /railDraw|markIn|markAdd|vrowIn|vrowAdd|countIn/;
  const two = dto([item("first", "2027-01-10"), item("day", "2027-03-20")]);
  // After the arrival the day is still "said here": marks keep their keys, and no moving class remains.
  assert.doesNotMatch(render(two, { saidHere: true, options: { viewer: "owner" } }), moving);
  // A lone mark keeps its line once the arrival is over, without the drawing class.
  const settled = render(said, { saidHere: true, options: { viewer: "owner" } });
  assert.doesNotMatch(settled, moving);
  assert.ok(settled.split('class="rail ').length > render(said, { options: { viewer: "owner" } }).split('class="rail ').length);
  // Only a date added a moment ago pops in, and never for a guest.
  const fresh = ["2027-01-10|Public milestone first"];
  const added = render(two, { saidHere: true, fresh, options: { viewer: "owner" } });
  assert.equal(added.split("markAdd").length - 1, 1);
  assert.equal(added.split("vrowAdd").length - 1, 1);
  assert.doesNotMatch(render(two, { saidHere: true, fresh, startInPreview: true, options: { viewer: "owner" } }), moving);
  // The count-in refuses to start again once it has landed.
  assert.match(readFileSync(new URL("./use-count-in.ts", import.meta.url), "utf8"), /if \(!play \|\| landed\.current \|\| reducedMotion\(\)\) return;/);
  // The owner view turns the arrival off for good, and the chips only fade up while it plays.
  const view = readFileSync(new URL("../../app/plan/[projectSlug]/_components/m4-owner-view.tsx", import.meta.url), "utf8");
  assert.match(view, /arrival=\{entering\}/);
  assert.match(view, /setTimeout\(\(\) => setEntering\(false\), ARRIVAL_MS\)/);
  assert.match(readFileSync(new URL("./m4-first-date.tsx", import.meta.url), "utf8"), /className=\{entering \? styles\.sugIn : undefined\}/);
});

test("the first-date form keeps the keyboard: one stop for the calendar, and focus held while a past date saves", () => {
  const form = readFileSync(new URL("./m4-first-date.tsx", import.meta.url), "utf8");
  // The unseen date input is out of the tab order; a real button opens its picker.
  const hidden = form.slice(form.indexOf('type="date"'), form.indexOf('type="date"') + 120);
  assert.match(hidden, /tabIndex=\{-1\}/);
  assert.match(hidden, /aria-hidden="true"/);
  assert.match(form, /className=\{styles\.fdPickBtn\}\s+aria-label=\{FIRST_DATE_COPY\.pick\}/);
  assert.match(form, /pickerRef\.current\?\.showPicker\?\.\(\)/);
  // "Use it" stays mounted while saving, so focus is not dropped to the page.
  assert.match(form, /say\.phase === "past" \|\| say\.phase === "saving-past"/);
  assert.match(form, /ref=\{confirmRef\}[^>]*aria-busy=\{using \|\| undefined\}/);
});

const tied = dto([item("one", "2026-11-01"), item("two", "2026-12-01"), item("day", "2027-03-20")]);
const opening = { onOpenDate: () => undefined, onAddDate: () => undefined, privateIds: new Set(["two"]), offTheLine: { undated: [{ id: "u", title: "Photographer", date: null }], removed: [{ id: "r", title: "Old tasting", date: "2026-10-30" }], onPutBack: () => undefined }, dateCard: "THE-OPEN-CARD" };

test("every date opens for the owner, from the line, the list and the phone", () => {
  const owner = render(tied, { ...opening, options: { viewer: "owner" } });
  const stage = owner.slice(owner.indexOf('class="stage"'), owner.indexOf('class="stack"'));
  const stack = owner.slice(owner.indexOf('class="stack"'));
  for (const id of ["one", "two", "day"]) {
    assert.match(stage, new RegExp(`<button[^>]*data-m4-opens="${id}"`), `${id} on the line`);
    assert.match(stack, new RegExp(`<button[^>]*data-m4-opens="${id}"`), `${id} on the phone`);
  }
  // The line is one stop for Tab; the arrows do the rest.
  const rail = stage.slice(stage.indexOf("<ol"), stage.indexOf("</ol>"));
  assert.equal(rail.split('tabindex="0"').length - 1, 1);
  assert.equal(rail.split('tabindex="-1"').length - 1, 2);
  // Each button says its date, and whose it is.
  assert.match(rail, /aria-label="[^"]*Public milestone two[^"]*Just for you\."/);
  assert.doesNotMatch(rail, /aria-label="[^"]*Public milestone one[^"]*Just for you/);
  assert.match(owner, /Add a date/); assert.match(owner, /THE-OPEN-CARD/); assert.doesNotMatch(owner, />Edit</);
  // Nothing opens without the owner's say so.
  assert.doesNotMatch(render(tied, { options: { viewer: "owner" } }), /data-m4-opens/);
});

test("the owner's controls, private marks and removed dates never reach a guest or the guest preview", () => {
  const guestDto = dto([item("one", "2026-11-01"), item("day", "2027-03-20")]);
  for (const html of [render(guestDto, opening), render(tied, { ...opening, guestDto, startInPreview: true, options: { viewer: "owner" } })]) {
    assert.doesNotMatch(html, /data-m4-opens|Add a date|THE-OPEN-CARD|Just for you|Public milestone two|Photographer|Old tasting|Removed dates|class="lock"/i);
    assert.match(html, /Public milestone one/);
  }
});

test("the open card: transform and opacity only, still under reduced motion, and no storage of its own", () => {
  const card = readFileSync(new URL("./m4-date-card.module.css", import.meta.url), "utf8");
  const frames = /@keyframes cardIn \{.*\}/.exec(card)?.[0] ?? "";
  assert.match(frames, /opacity: 0; transform: scale\(0\.97\)/); assert.doesNotMatch(frames, /width|height|left|top|margin/);
  assert.match(card, /\.cardIn \{ animation: cardIn 0\.16s/);
  const still = card.slice(card.indexOf("@media (prefers-reduced-motion: reduce)"), card.indexOf("@media (forced-colors: active)"));
  assert.match(still, /\.cardIn \{ animation: none; \}/);
  // A row's unseen button covers its own row and no other.
  for (const row of ["row", "allRow", "offRow", "vrow"]) assert.match(css, new RegExp(`\\.${row} \\{ position: relative;`), row);
  for (const file of ["m4-date-card.tsx", "m4-add-date.tsx", "m4-rail.tsx"]) {
    const text = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /\bfetch\s*\(|sendBeacon|localStorage|sessionStorage|server\/actions/, file);
  }
});

test("folded photos: one row with no gap, and past four a tile that opens the rest", () => {
  const shot = (id) => ({ small: `/api/${id}/small`, large: `/api/${id}/large`, width: 3, height: 2 });
  for (let size = 2; size <= 6; size += 1) {
    const ids = Array.from({ length: size }, (_, i) => `past${i}`);
    const value = dto([], { sections: [
      { state: "covered", label: "Done", items: ids.map((id, i) => item(id, `2026-0${i + 1}-10`, undefined, "covered")) },
      { state: "later", label: "Upcoming", items: [item("day", "2027-03-20")] },
    ] });
    const html = render(value, { options: { viewer: "guest", photos: Object.fromEntries(ids.map((id) => [id, [shot(id)]])) } });
    const grid = /<ul class="prints" data-count="(\d)"[^>]*>(.*?)<\/ul>/.exec(html);
    assert.ok(grid, `${size} photos`);
    assert.equal(Number(grid[1]), Math.min(4, size));
    // As many places as the row has columns, so none is left empty.
    assert.equal(grid[2].match(/<li>/g).length, Math.min(4, size));
    const tile = /aria-label="Show (\d+) more photos?"[^>]*>\+(?:<!-- -->)?(\d+)</.exec(grid[2]);
    if (size <= 4) assert.equal(tile, null); else assert.deepEqual([Number(tile[1]), Number(tile[2])], [size - 3, size - 3]);
  }
  const photoCss = readFileSync(new URL("./m4-photo.module.css", import.meta.url), "utf8");
  for (const across of [2, 3, 4]) assert.match(photoCss, new RegExp(`\\.prints\\[data-count="${across}"\\] \\{ --across: ${across};`));
});

test("the line is sent from the server as it will stand: no width is guessed", () => {
  const html = render(dto([item("one", "2026-11-01"), item("two", "2026-12-01"), item("day", "2027-03-20")]));
  const rail = html.slice(html.indexOf('class="railSection"'), html.indexOf("</section>", html.indexOf('class="railSection"')));
  assert.equal(rail.match(/<li [^>]*style="left:calc\([^"]*100cqw[^"]*"/g)?.length, 3);
  assert.doesNotMatch(rail, /left:\d{3,}/);
});

test("the card's date: the calendar only fills the field in, and the day is kept when the field is left", () => {
  const card = readFileSync(new URL("./m4-date-card.tsx", import.meta.url), "utf8");
  assert.match(card, /onPick=\{\(iso\) => open\.type\("date", fDMY\(parseDay\(iso\)\)\)\}/);
  const picker = card.slice(card.indexOf('type="date"'), card.indexOf("</span>", card.indexOf('type="date"')));
  assert.match(picker, /onBlur=\{onLeave\}/); assert.doesNotMatch(picker, /commit/);
  // The page never scrolls itself to fit the card, and nothing is hung under it.
  const shell = card.slice(card.indexOf("export function CardShell"), card.indexOf("// ── Its pieces"));
  assert.doesNotMatch(shell, /scrollIntoView/);
  assert.match(shell, /maxHeight: room/);
  // In the sheet the latest message and its Undo are in the foot, not behind it.
  assert.match(shell, /footer=\{[^\n]*<SaidLine said=\{said\} \/>/);
});

test("the gift line: only a gifted timeline says who gave it, far left of the foot, and a phone stacks it over the mark", () => {
  const value = dto([item("one","2026-11-01"),item("day","2027-03-20")], { giftedBy: "Beech Avenue House" });
  const guest = render(value, { footerHref: "https://example.test/timeline" });
  assert.match(stageOf(guest), /<footer class="footer"><p><span class="gift">A gift from <span>Beech Avenue House<\/span><\/span><\/p><p class="footEnd">.*?<a href="https:\/\/example\.test\/timeline"[^>]*aria-label="Signal Studio" class="lockup">/);
  assert.match(stackOf(guest), /<footer class="footerStack"><p><span class="gift">A gift from <span>Beech Avenue House<\/span><\/span><\/p><p class="footEnd"><a [^>]*class="lockup">/);
  // The owner's own note stays, after it.
  const owner = render(value, { options: { viewer: "owner" } });
  assert.match(stageOf(owner), /<footer class="footer"><p><span class="gift">A gift from <span>Beech Avenue House<\/span><\/span><span aria-hidden="true">·<\/span><span>Guests see only the dates you choose\. Your tasks and notes stay private\.<\/span><\/p>/);
  // Not gifted: no line, and no empty words.
  assert.doesNotMatch(render(dto([item("one","2026-11-01")])), /A gift from|class="gift"/);
  // The name is a name: nothing to write to, nothing to follow, nothing hidden in it.
  for (const bad of ["", "  Beech Avenue House", "hello@beech.example", "https://beech.example", "www.beech.example", "<b>Beech</b>", "Beech\nHouse", "B".repeat(81), 7, null]) {
    assert.throws(() => render(dto([], { giftedBy: bad })), /giftedBy/, `refused: ${JSON.stringify(bad)}`);
  }
  for (const key of ["sponsor", "venue", "giftedByEmail"]) assert.throws(() => render(dto([], { [key]: "Beech Avenue House" })), /forbidden|not allowlisted/);
});

test("the header of a guest's page: the Signal Studio mark, then Timeline, read as one name", async () => {
  const brand = readFileSync(new URL("./m4-brand.tsx", import.meta.url), "utf8");
  assert.match(brand, /import \{ SIGNAL_INDIGO, suiteMarkMetrics \} from "@\/lib\/brand\/suite-mark";/);
  assert.match(brand, /const MARK = suiteMarkMetrics\(24\);/);
  assert.match(brand, /<span className=\{styles\.sr\}>Signal Studio <\/span>Timeline/);
  assert.match(brand, /<span>Signal Studio<\/span>/);
  for (const file of ["./m4-timeline.tsx", "./m4-brand.tsx", "./m4-skeleton.tsx", "./m4-action-page.tsx", "../../app/audience/shared-timeline-artifact.tsx", "../artifact/timeline-follow.tsx", "../../../../app/s/[token]/opengraph-image.tsx"]) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Made with|signal<span|timeline<span|from Signal\.|via Signal ·/, file);
  }
});
