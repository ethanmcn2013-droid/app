import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { all } from "../build.mjs";
import { rules } from "../engine.mjs";
import { forApp } from "../for-app.mjs";
import { DRAWER_BELOW, lookAt, OPEN_FROM, saysTheSame, turnsAt, withSide } from "../host/widths.mjs";
import { selector, turned } from "./css.mjs";
import { CORE } from "./parts.mjs";

const read = (f) => forApp(f, fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));

// It reads every script once, and stops at the first that can't be read.
const APP = all(), CHECKS = all({ hooks: true });

test("the parts fit together, for the app and for the page of the checks", () => {
  for (const [made, hooks] of [[APP, false], [CHECKS, true]]) {
    assert.deepEqual(made.tools.map((t) => t.name), ["guests", "money", "run", "seating", "home"]);
    for (const t of made.tools) assert.equal(/window\.__t\b/.test(t.make), hooks, `${t.name}: the door for the checks`);
    assert.equal(made.tools.some((t) => /UklGR[\w+/]{200}/.test(t.make)), false, "a picture is a file, and not text in a script");
  }
});

test("a script that is only read ahead of time runs nothing", () => {
  const read = (make) => vm.runInNewContext(`(${make})`, { ART: [] })(null);
  for (const { name, make } of APP.tools) assert.equal(read(make)(), undefined, name);
  assert.equal(read(APP.core), null);
});

test("what Guests, Money and Run sheet take from the wedding under them asks for nothing of a page", () => {
  const page = new Set(["document", "window", "location", "localStorage", "navigator", "WHOLE", "CORE", "innerWidth", "innerHeight", "setTimeout", "clearTimeout", "addEventListener", "removeEventListener", "getSelection", "requestAnimationFrame", "matchMedia", "getComputedStyle"]);
  for (const [tool, { lends, stays }] of Object.entries(CORE).filter(([, part]) => part.lends)) for (const part of lends) {
    const file = ts.createSourceFile(`${part}.js`, read(`${tool}/${part}.js`).replace(stays?.[part] ?? "", ""), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), asks = [];
    const look = (n) => {
      const { parent } = n, named = ts.isPropertyAccessExpression(parent ?? n) && parent.name === n || ts.isPropertyAssignment(parent ?? n) && parent.name === n;
      if (ts.isIdentifier(n) && page.has(n.text) && !named) asks.push(`${n.text}, line ${file.getLineAndCharacterOfPosition(n.pos).line + 1}`);
      ts.forEachChild(n, look);
    };
    look(file);
    assert.deepEqual(asks, [], `${tool}/${part}.js`);
  }
});

test("the demo's weddings are in the page of the checks, and none is in the app's scripts", () => {
  const bare = (js) => js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/ .*$/gm, ""); // a comment may name one of them, and never reaches the app
  const [app, page] = [APP, CHECKS].map((made) => bare([made.core, ...made.tools.map((t) => t.make)].join("\n")));
  assert.ok(APP.sample.people.households.length > 30, "the sample wedding, for the app's demo");
  // Whole sentences somebody in a sample has written. A name alone is also an example in a field.
  const said = new Set(); JSON.stringify(Object.values(rules({ samples: true }).WEDDINGS).map((make) => make()), (_, v) => { if (typeof v === "string" && / .* .* /.test(v)) said.add(v); return v; });
  const found = (js) => [...said].filter((words) => js.includes(words));
  assert.ok(found(page).length > 10, `only ${found(page).length} of ${said.size}`);
  assert.deepEqual(found(app), []);
});

test("a rule by width is on in the app exactly when it is on in the demo's window with as much room", () => {
  const menu = (w) => (w > 1400 ? 248 : w > 1279 ? 208 : w > 1095 ? 56 : 48);
  for (const side of [248, 56]) {
    const at = Object.fromEntries([900, 1095, 1279, 1400, 1771].flatMap((n) => [[`u${n}`, +withSide(`§u${n}§`, side)], [`f${n + 1}`, +withSide(`§f${n + 1}§`, side)]]));
    for (let w = 853 + side; w < 2600; w += 1) {
      const look = lookAt(w, side);
      assert.equal(look - menu(look), w - side, `the room beside ${side} at ${w}`);
      for (const n of [900, 1095, 1279, 1400, 1771]) { assert.equal(w <= at[`u${n}`], look <= n); assert.equal(w >= at[`f${n + 1}`], look > n); }
    }
    for (let w = DRAWER_BELOW; w < 853 + side; w += 1) { assert.equal(lookAt(w, side), 901, `never the look for phones beside ${side}, at ${w}`); assert.equal(w <= at.u900 || w < at.f901 || w > at.u1095, false); }
  }
  assert.equal(OPEN_FROM, 853 + 248, "from here on there is room beside an open sidebar, and the app folds it before");
  assert.equal(withSide("(max-width:§u900§px)", 0), "(max-width:900px)", "beside a drawer a width is the window's own");
});

test("while the sidebar folds, a sheet is written anew exactly when a rule in it turns on or off", () => {
  const css = "@media (max-width:§u900§px){a}@media (max-width:§u1400§px){b}@media (min-width:§f1401§px) and (max-width:§u1771§px){c}", turns = turnsAt(css);
  const on = (side, w) => withSide(css, side).split("{").map((s) => [...s.matchAll(/(min|max)-width:([\d.]+)px/g)].every(([, way, n]) => (way === "min" ? w >= +n : w <= +n))).join();
  let same = 0, other = 0;
  for (const w of [1101, 1280, 1366, 1448, 1700, 1920, 2560]) for (let was = 56; was <= 248; was += 8) for (let now = 56; now <= 248; now += 1) {
    if (now >= was ? was + 853 > w : now + 853 > w) continue; // no room for this look
    assert.equal(saysTheSame(turns, was, now, w), on(was, w) === on(now, w), `${was} to ${now} in ${w}`); if (saysTheSame(turns, was, now, w)) same += 1; else other += 1;
  }
  assert.ok(same > other && other > 100, `${same} the same, ${other} not`);
  assert.equal(saysTheSame(turns, 56, 0, 890), false, "beside a drawer every width is the window's own");
});

test("a sheet is turned for the shadow root, and no rule weighs more or less than before", () => {
  assert.equal(selector(':root[data-theme="light"] body > .x'), '[data-my-root][data-theme="light"] wt-body > .x');
  assert.equal(selector("html.printing .body, main.html"), "wt-html.printing .body, main.html");
  assert.equal(selector('[aria-label="body"] .a:hover'), '[aria-label="body"] .a:hover:not(:where([data-my-cool]))');
  const apart = [];
  assert.equal(turned('@font-face { font-family: "X"; } @media (max-width: 1400px) { :root { --w: calc(100vw - 8px); } } .a { width: 31vw }', { apart }), "@media (max-width:§u1400§px){[data-my-root]{--w: calc(var(--wt-window) - 8px)}}\n.a{width: calc(var(--wt-window) * 0.31)}");
  assert.equal(apart.length, 1, "letters belong to the document");
  assert.throws(() => turned("@media (width > 40em) { .a { top: 0 } }"), /can't read/);
});
