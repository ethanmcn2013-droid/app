/* Every name a finished tool uses is there. The files of a tool hand each other their helpers in a list (`const { VIEW, carersOf } = (() => { … return { VIEW, carersOf }; })()`), and one that is missing
   there breaks the tool only in the browser: when it draws, or later, at one press. Both happened on 25 December 2026, and no other test saw it. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Linter } from "eslint";

const MADE = path.join(path.dirname(fileURLToPath(import.meta.url)), "../made");
/* what the browser brings along. A new one of these is added here */
const BROWSER = "window document navigator location history localStorage sessionStorage indexedDB caches crypto performance console fetch URL URLSearchParams Blob File FileReader FormData Image Path2D Request Response Headers AbortController TextEncoder TextDecoder structuredClone queueMicrotask setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback matchMedia getComputedStyle getSelection innerWidth innerHeight devicePixelRatio scrollX scrollY scrollTo open close print alert confirm addEventListener removeEventListener dispatchEvent postMessage self parent top globalThis screen visualViewport CSS CSSStyleSheet FontFace Element HTMLElement SVGElement SVGGraphicsElement Node NodeFilter Event CustomEvent KeyboardEvent MouseEvent PointerEvent InputEvent Animation KeyframeEffect DocumentTimeline DOMPoint DOMRect DOMMatrix DOMMatrixReadOnly DOMParser XMLSerializer Range Text ShadowRoot MutationObserver ResizeObserver IntersectionObserver BroadcastChannel OffscreenCanvas createImageBitmap ImageData HTMLCanvasElement HTMLImageElement CompressionStream DecompressionStream ReadableStream Worker process atob btoa".split(" ");
/* names that are missing where nobody gets to them, each with its reason. A new one belongs here only after a look at who can press it */
const NEVER_REACHED = {
  "core.js": { thing: "asked for with typeof first" },
  "run.js": { whenEl: "Guests' title row: the run sheet has its own", unfound: "Guests' finds in the other tools: the run sheet shows none", ...Object.fromEntries(["glide", "inOrder", "partsIn"].map((n) => [n, "the demo's own menu, which the app doesn't have"])) },
  "seating.js": { tinyAt: "asked for with typeof first", tinyTo: "only after tinyAt gave something" },
  "reply.js": Object.fromEntries(["Core", "find", "Store", "draw", "field", "focusOn", "saveFile"].map((n) => [n, "the server's half, which only makes the first screen and never presses anything"])),
};

for (const file of fs.readdirSync(MADE).filter((f) => f.endsWith(".js"))) {
  test(`${file}: every name it uses is there`, () => {
    const found = new Linter().verify(fs.readFileSync(path.join(MADE, file), "utf8"), {
      linterOptions: { reportUnusedDisableDirectives: "off" },
      languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: Object.fromEntries(BROWSER.map((n) => [n, "readonly"])) },
      rules: { "no-undef": "error" },
    });
    const missing = found.filter((x) => x.fatal || (x.ruleId === "no-undef" && !(x.message.split("'")[1] in (NEVER_REACHED[file] ?? {}))));
    assert.deepEqual([...new Set(missing.map((x) => `${x.message} (line ${x.line})`))], []);
  });
}
