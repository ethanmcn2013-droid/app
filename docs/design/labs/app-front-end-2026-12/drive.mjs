// Drive an artboard (or today's app) in a real browser, one browser at a time.
//
//   node drive.mjs <script.mjs> [anything else is passed through as argv]
//
// The script's default export receives { browser, lab, artboardUrl, argv } and
// returns anything JSON-serialisable; drive.mjs prints it. Use it to check that
// a control really works (keys, focus, menus, the peek, editing in place) rather
// than trusting a frame. Write throwaway scripts under the session scratchpad,
// not in the lab.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { LAB, withBrowser, artboardUrl } from "./browser.mjs";

const [script, ...argv] = process.argv.slice(2);
if (!script) { console.error("usage: node drive.mjs <script.mjs> [args]"); process.exit(2); }
const mod = await import(pathToFileURL(path.resolve(script)).href);
const result = await withBrowser(`drive ${path.basename(script)}`, (browser) => mod.default({ browser, lab: LAB, artboardUrl, argv }));
console.log(JSON.stringify(result ?? null, null, 2));
