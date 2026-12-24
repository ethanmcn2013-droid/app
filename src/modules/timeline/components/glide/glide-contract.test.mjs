import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The wedding's page as the server sends it: the real validator, the real model,
// the real component. What `m4-contract.test.mjs` holds for every other plan.
const testRequire = createRequire(import.meta.url);
const { build } = createRequire(testRequire.resolve("tsx/package.json"))("esbuild");
const filename = fileURLToPath(new URL("./glide-contract-fixture.cjs", import.meta.url));
const bundled = await build({ stdin: {
  contents: `import React from 'react'; import {renderToStaticMarkup} from 'react-dom/server';
import {validateAudienceTimelineDto} from '../../lib/audience-timeline';
import {M4Timeline} from '../m4/m4-timeline';
export function render(value, props={}) {const {options={viewer:"guest"},...rest}=props;return renderToStaticMarkup(React.createElement(M4Timeline,{dto:validateAudienceTimelineDto(value),options,...rest}));}`,
  resolveDir: dirname(filename), loader: "tsx" }, alias: { "@": resolve(dirname(filename), "../../../../") },
  bundle: true, platform: "node", format: "cjs", write: false,
  jsx: "automatic", external: ["react", "react-dom/server"], plugins: [{ name: "css-module-names", setup(builder) {
    builder.onLoad({ filter: /\.module\.css$/ }, () => ({ contents: "export default new Proxy({}, {get:(_,key)=>key});", loader: "js" }));
  } }] });
const compiled = new Module(filename); compiled.filename = filename; compiled.paths = Module._nodeModulePaths(dirname(filename));
compiled._compile(bundled.outputFiles[0].text, filename);
const { render } = compiled.exports;

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const item = (publicId, date, presentation, state = "later") => ({ publicId, title: `Date ${publicId}`, state, date, ...(presentation ? { presentation } : {}) });
const wedding = (items, changes = {}) => ({ version: 1, audienceKind: "couple", publicationId: "synthetic", label: "Ada & Bo", today: "2026-10-19", lastUpdatedAt: "2026-10-18T00:00:00Z", sections: [{ state: "later", label: "Upcoming", items }], ...changes });
const shot = (id, k = 0) => ({ large: `/photos/${id}-${k}-large`, small: `/photos/${id}-${k}-small`, width: 1600, height: 1200 });
const set = (id, n = 3) => Array.from({ length: n }, (_, k) => shot(id, k));
const between = (html, from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));
const wide = (html) => between(html, 'class="wide"', 'class="down"');
const phone = (html) => between(html, 'class="down"', 'class="under"');

const all = [item("one", "2026-09-01"), item("two", "2026-11-01"), item("three", "2026-12-01"), item("day", "2027-03-20")];
const opening = { onOpenDate: () => undefined, onAddDate: () => undefined, privateIds: new Set(["two"]), offTheLine: { undated: [{ id: "u", title: "Photographer", date: null }], removed: [{ id: "r", title: "Old tasting", date: "2026-10-30" }], onPutBack: () => undefined }, dateCard: "THE-OPEN-CARD" };
const owner = { ...opening, options: { viewer: "owner", photos: { one: set("one"), two: set("two") } } };

test("a wedding has its own view, and every other plan keeps the page it had", () => {
  assert.match(render(wedding(all)), /data-glide=""/);
  for (const audienceKind of ["module", "class"]) assert.doesNotMatch(render(wedding(all, { audienceKind })), /data-glide/);
});

test("the server sends the line as it will stand, and only the small photos", () => {
  const html = render(wedding(all), { options: { viewer: "guest", photos: { one: set("one"), two: set("two", 2) } } });
  assert.match(wide(html), /--g-W:[^;]*100cqw/);
  assert.match(wide(html), /--g-H:[^;]*100vh/);
  // Every date has its place on the line and down the page, in order.
  for (const part of [wide(html), phone(html)]) {
    const at = all.map(({ title }) => part.indexOf(title));
    assert.ok(at.every((place, i) => place >= 0 && (i === 0 || place > at[i - 1])), String(at));
  }
  for (const img of html.match(/<img[^>]*>/g)) { assert.match(img, /width="1600"/); assert.match(img, /height="1200"/); assert.doesNotMatch(img, /-large/); }
});

test("the couple open every date, on the line and on the phone, and its card has something to hang from", () => {
  const html = render(wedding(all), owner);
  for (const { publicId } of all) {
    for (const [name, part] of [["line", wide(html)], ["phone", phone(html)]]) assert.match(part, new RegExp(`<button[^>]*data-m4-opens="${publicId}"`), `${publicId} on the ${name}`);
    assert.match(wide(html), new RegExp(`data-m4-mark="${publicId}"`));
  }
  assert.match(html, /aria-label="[^"]*Date two[^"]*Just for you/);
  assert.doesNotMatch(html, /aria-label="[^"]*Date three[^"]*Just for you/);
  assert.match(html, /Add a date/); assert.match(html, /THE-OPEN-CARD/); assert.match(html, /role="progressbar"/);
  assert.equal(html.split("<h1").length - 1, 1);
});

test("what is the couple's never reaches a guest or the guest preview", () => {
  const guestDto = wedding(all.filter(({ publicId }) => publicId !== "two"));
  const pages = [render(guestDto, { ...owner, options: { viewer: "guest", photos: { one: set("one") } } }), render(wedding(all), { ...owner, guestDto, startInPreview: true })];
  for (const html of pages) {
    assert.doesNotMatch(html, /Date two|photos\/two|Just for you|Add a date|THE-OPEN-CARD|Photographer|Old tasting|Removed dates|aria-label="Edit |class="lock"/i);
    // How far along the plan is belongs to the couple.
    assert.doesNotMatch(html, /progressbar|dates done|of \d+ dates/);
    assert.match(html, /photos\/one-\d-small/);
  }
  // A date without photos has nothing for a guest to open.
  assert.doesNotMatch(render(guestDto), /data-m4-opens|<img|Play all/);
});

test("who gave it is said to both, only when somebody did", () => {
  const given = wedding(all, { giftedBy: "Beech Avenue House" });
  assert.match(render(given), /A gift from <strong>Beech Avenue House/);
  assert.match(render(given, { options: { viewer: "owner" } }), /A gift from <strong>Beech Avenue House/);
  assert.doesNotMatch(render(wedding(all)), /A gift from/);
});

test("a private preview has no way to share, follow or leave", () => {
  const html = render(wedding(all, { giftedBy: "Synthetic venue" }), { privatePreview: true, options: { viewer: "guest", shareUrl: "https://example.test/published" } });
  assert.match(html, /This preview has no signup/);
  assert.doesNotMatch(html, /example\.test\/published|Share this timeline|Add to my calendar|Follow along|Email me updates/);
});

test("before there is a date: the couple are asked once, and a guest is told", () => {
  const props = { firstDate: "ASK-THE-DAY", suggestions: "SUGGESTED-DATES" };
  const asked = render(wedding([]), { ...props, options: { viewer: "owner" } });
  assert.equal(asked.split("ASK-THE-DAY").length - 1, 1);
  assert.equal(asked.split("<h1").length - 1, 1);
  const guest = render(wedding([]), { ...props, renderFollow: () => "THE-SIGNUP" });
  assert.match(guest, /Dates will appear here soon\./);
  // They can still sign up, once, and nowhere is it said twice.
  assert.equal(guest.split("THE-SIGNUP").length - 1, 1);
  assert.doesNotMatch(guest, /ASK-THE-DAY|SUGGESTED-DATES|2099/);
  assert.doesNotMatch(render(wedding(all), { ...props, options: { viewer: "owner" } }), /ASK-THE-DAY/);
});

test("before there is a date the couple can add one at every width, and set the day in the panel", () => {
  const adds = (props) => (render(wedding([]), { ...opening, options: { viewer: "owner" }, ...props }).match(/<(?:button|span)[^>]*(?:data-m4-opens="add"|class="addHead")/g) ?? []).filter((tag) => tag.startsWith("<button")).length;
  // One is in the header, which a narrow page hides, and one is not.
  assert.equal(adds({}), 2);
  assert.equal(adds({ heroAction: "SET-THE-DAY" }), 2);
  assert.equal(adds({ firstDate: "ASK-THE-DAY" }), 0);
  assert.equal(adds({ onAddDate: null }), 0);
  const html = render(wedding([]), { ...opening, heroAction: "SET-THE-DAY", options: { viewer: "owner" } });
  assert.match(between(html, 'class="start"', "</section>"), /SET-THE-DAY/);
  assert.equal(html.split("SET-THE-DAY").length - 1, 1);
});

test("a private date has its lock and its words wherever it is said again", () => {
  const dates = [item("early", "2026-08-01"), item("two", "2026-09-05"), item("three", "2026-12-01", { note: "Bring the shoes" }), all[3]];
  const html = render(wedding(dates), { ...opening, privateIds: new Set(["two", "three"]), options: { viewer: "owner", photos: { two: set("two") } } });
  const coming = between(html, 'id="glide-coming"', "</section>");
  assert.match(coming, /class="lock"/); assert.match(coming, /Just for you/);
  const again = between(html, 'class="again"', "</button>");
  assert.match(again, /class="lock"/); assert.match(again, /Just for you/);
});

test("an archived plan opens its dates and never says they can be edited", () => {
  const said = (props) => render(wedding(all), { ...owner, ...props }).match(/aria-label="Edit [^"]*"/g) ?? [];
  assert.equal(said({ onAddDate: null }).length, 0);
  assert.ok(said({}).length > 0);
  assert.ok(said({}).some((label) => /Date two.*Just for you/.test(label)));
  assert.match(render(wedding(all), { ...owner, onAddDate: null }), /data-m4-opens="one"/);
});

test("a wedding that has been ends on thank you, never on a count of what was done", () => {
  const primaryDate = { label: "The wedding day", date: "2027-03-20" };
  const items = [...all.slice(0, 3), item("day", "2027-03-20", { final: true, place: "Beech Avenue House" })];
  const at = (viewer, photos) => render(wedding(items, { today: "2027-03-30", primaryDate }), { ...(viewer === "owner" ? opening : {}), options: { viewer, photos } });
  for (const viewer of ["owner", "guest"]) {
    const html = at(viewer, { one: set("one"), day: set("day") });
    const ending = between(html, 'class="ending"', "</section>");
    assert.match(ending, /20 March 2027/); assert.match(ending, /Beech Avenue House/); assert.match(ending, /<button/);
    assert.doesNotMatch(html, /\d+ of \d+ (?:dates )?(?:done|complete)|dates? passed|dates? ha(?:s|ve) passed|Ended/);
    // Nothing to play with one date of photos.
    assert.doesNotMatch(between(at(viewer, { one: set("one") }), 'class="ending"', "</section>"), /<button/);
  }
});

test("a date that only went by is never said to be done, and the wedding is counted from once it has been", () => {
  assert.doesNotMatch(render(wedding(all)), /Done: Date one/);
  const after = render(wedding(all, { today: "2027-03-30", primaryDate: { label: "The wedding day", date: "2027-03-20" } }));
  assert.match(after, /10 days married/); assert.doesNotMatch(after, /days until/);
  assert.doesNotMatch(after, /Add to my calendar/);
});

test("a long plan folds, says how much, and has a way to all of it", () => {
  const many = [...Array.from({ length: 29 }, (_, i) => item(`m${i}`, new Date(Date.UTC(2026, 0, 5 + i * 14)).toISOString().slice(0, 10))), item("day", "2027-08-20")];
  const html = render(wedding(many));
  assert.match(html, /See all (?:<!-- -->)?30/);
  assert.match(wide(html), /earlier/); assert.match(wide(html), /more/);
  // A date added a moment ago is never in the fold.
  const fresh = ["2027-02-01|Date m28"];
  assert.doesNotMatch(wide(html), /Date m28/);
  assert.match(wide(render(wedding(many), { ...opening, saidHere: true, fresh, options: { viewer: "owner" } })), /Date m28/);
});

test("notes, times and places are said, and nothing calls a date a milestone", () => {
  const items = [item("one", "2026-11-01", { note: "Keep an eye on your post" }), item("two", "2026-12-01", { time: "19:00", place: "The Long Room" }), all[3]];
  for (const viewer of ["owner", "guest"]) {
    const html = render(wedding(items), { options: { viewer } });
    assert.match(html, /Keep an eye on your post/); assert.match(html, /7pm/); assert.match(html, /The Long Room/);
    assert.doesNotMatch(html, /milestone/i);
  }
});

test("a couple's own words are on their page and on the guests', before, on and after the day", () => {
  const presentation = { eyebrow: "OWN-LINE-ABOVE", panelLabel: "OWN-NAME-FOR-IT", onDayNote: "OWN-NOTE-FOR-THE-DAY", venueNote: "OWN-WAY-THERE", afterNote: "OWN-THANK-YOU", place: "Beech Avenue House", address: "Ballinvale", locationConsent: true };
  const dates = [all[0], item("day", "2027-03-20", { final: true }), item("brunch", "2027-03-21", { note: "OWN-WORDS-ON-BRUNCH" })];
  const primaryDate = { label: "The wedding day", date: "2027-03-20" };
  for (const viewer of ["owner", "guest"]) {
    const on = (today) => render(wedding(dates, { today, primaryDate, presentation }), { options: { viewer } });
    for (const [today, words] of [
      ["2026-10-19", ["OWN-LINE-ABOVE", "OWN-NAME-FOR-IT", "OWN-WORDS-ON-BRUNCH"]],
      ["2027-03-20", ["OWN-LINE-ABOVE", "OWN-NOTE-FOR-THE-DAY", "OWN-WORDS-ON-BRUNCH"]],
      ["2027-03-24", ["OWN-LINE-ABOVE", "OWN-THANK-YOU"]],
    ]) for (const said of words) assert.ok(on(today).includes(said), `${said} for the ${viewer} on ${today}`);
  }
  assert.match(render(wedding(dates, { today: "2027-03-20", primaryDate, presentation })), /OWN-WAY-THERE/);
});

test("Play all is there when two dates have photos", () => {
  const has = (photos) => /Play all/.test(render(wedding(all), { options: { viewer: "guest", photos } }));
  assert.equal(has({ one: set("one") }), false);
  assert.equal(has({ one: set("one", 1), day: set("day", 1) }), true);
});

test("arrival is the couple's alone, and plays once", () => {
  const moving = /drawn|\bland\b|\bpop\b/;
  assert.match(render(wedding([all[3]]), { arrival: true, options: { viewer: "owner" } }), moving);
  assert.doesNotMatch(render(wedding([all[3]]), { arrival: true }), moving);
  assert.doesNotMatch(render(wedding([all[3]]), { saidHere: true, options: { viewer: "owner" } }), moving);
});

test("the view calls no service and keeps nothing, and is still under reduced motion", () => {
  for (const file of ["glide-view.tsx", "glide-large.tsx", "large-engine.ts", "glide-line.tsx", "glide-down.tsx", "glide-shots.tsx", "line-engine.ts", "reel.ts", "motion.ts"]) {
    assert.doesNotMatch(read(`./${file}`), /\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|server\/actions|Calendar added/, file);
  }
  assert.match(read("./motion.ts"), /prefers-reduced-motion: reduce/);
  const css = read("./glide.module.css");
  const still = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  for (const [, name] of css.matchAll(/\.([\w-]+)(?: > \*)? \{[^}]*animation: (?!none)/g)) assert.ok(still.includes(`.${name}`), name);
  // What moves is moved, never laid out again.
  for (const frames of css.match(/@keyframes \w+ \{[^@]*?\} \}/g) ?? []) assert.doesNotMatch(frames, /width|height|left|top|margin/);
});

test("every size of the line is declared a length, so the browser works each sum out once", () => {
  const css = read("./glide.module.css");
  const used = new Set([...`${css}${wide(render(wedding(all), owner))}`.matchAll(/--g-(\w+)/g)].map(([, name]) => name));
  assert.ok(used.size > 5);
  for (const name of used) assert.match(css, new RegExp(`@property --g-${name} \\{ syntax: "<length>"; inherits: true;`), name);
});
