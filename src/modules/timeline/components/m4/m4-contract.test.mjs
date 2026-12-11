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
  assert.match(html, /timeline<span>\.<\/span>|signal<span>\.<\/span>/);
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
  const before = render(dto(launch,{today:"2026-07-16",presentation:{market:"launch"}}));
  assert.match(before, /A shared opening timeline/); assert.match(before, /Doors open at 10am/); assert.match(before, /Add to my calendar/);
  const open = render(dto(launch,{today:"2026-09-20",presentation:{market:"launch"}}));
  assert.match(open, /Open/); assert.match(open, /now at/); assert.match(open, /Get directions/); assert.doesNotMatch(open, /Add to my calendar/);
  const school = render(dto([item("a","2026-09-01"),item("b","2026-11-01"),item("c","2027-06-09")],{audienceKind:"class",today:"2026-10-12"}));
  assert.match(school, /School year 2026–27/); assert.match(school, /The school year/); assert.match(school, /Add the 2 dates to come/);
  assert.match(school, /1 of 3 dates passed/);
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
