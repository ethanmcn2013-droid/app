import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

/**
 * What is printed is set in letters the app has nowhere else. A cut that isn't
 * loaded is drawn all the same, in one the browser makes up or in another
 * typeface, and the paper out of the printer is wrong. So this holds what the
 * papers ask for against what `print-letters.ts` loads.
 */

const TOOLS = new URL("../../../../../wedding-tools/", import.meta.url);
const read = (file: string, from: URL | string = import.meta.url) => fs.readFileSync(new URL(file, from), "utf8");
const filesOf = (tool: string) => fs.readdirSync(new URL(`${tool}/`, TOOLS)).filter((f) => /\.(js|css)$/.test(f)).map((f) => [`${tool}/${f}`, read(`${tool}/${f}`, TOOLS)] as const);
const found = (text: string, what: RegExp, where: string) => { const hit = what.exec(text)?.[1]; assert.ok(hit, `${where} still says it where this looks: ${what}`); return hit; };

/** What the app loads: "500", "italic 500". */
const loaded = (family: string) => [...read("print-letters.ts").matchAll(new RegExp(`= ${family}\\(\\{ weight: ([^\\]"]*\\[?"[^\\]]*?)(?:\\])?, (?:style: "(\\w+)", )?subsets`, "g"))].flatMap(([, weights, style]) => [...weights!.matchAll(/"(\d+)"/g)].map(([, w]) => (style === "italic" ? `italic ${w}` : w!))).sort();

test("the papers are drawn with the cuts that are loaded, and all of these are used", () => {
  const print = read("seating/print.js", TOOLS), face = Object.fromEntries([...found(print, /const FACE = \{([^}]*)\}/, "seating/print.js").matchAll(/(\w): "([^"]+)"/g)].map(([, k, cut]) => [k, cut!]));
  const { p: pen, ...words } = face;
  assert.deepEqual(Object.values(words).sort(), loaded("Cormorant_Garamond"), "Cormorant Garamond");
  assert.deepEqual([pen], loaded("Pinyon_Script"), "Pinyon Script, for the couple's names");
  // The ones it waits for before it measures a word are the same.
  assert.deepEqual([...found(print, /const FACES = \[\.\.\.\[([^\]]*)\]/, "seating/print.js").matchAll(/"([^"]+)"/g)].map(([, cut]) => cut!).sort(), loaded("Cormorant_Garamond"));
  // Nobody writes a cut of their own past that table: every other paper takes its letters from it.
  for (const file of ["seating/print.js", "seating/venue.js", "seating/daysheet.js", "seating/pdf.js"]) for (const [line] of read(file, TOOLS).matchAll(/^.*(?:\.font\s*=|\bfont:|Cormorant|Pinyon).*$/gm)) assert.match(line, /fontAt\(|const fontAt = |const FACES = /, `${file} sets a font by itself: ${line.trim().slice(0, 160)}`);
  for (const [, cls, says] of read("seating/print.css", TOOLS).matchAll(/\.f-(\w) \{([^}]*)\}/g)) for (const [, weight] of says!.matchAll(/font-weight: (\d+)/g)) assert.ok(face[cls!]?.endsWith(weight!) || cls === "b" || cls === "s", `.f-${cls} is as heavy on the screen as in the PDF`);
});

test("every tool that shows a paper brings its letters along, whichever way it is opened", () => {
  const code = read("tools-code.ts");
  for (const tool of ["guests", "money", "seating", "run"]) {
    const uses = filesOf(tool).filter(([, text]) => /Cormorant Garamond|Pinyon Script/.test(text)).map(([file]) => file), page = read(`${tool}-tool.tsx`), ahead = found(code, new RegExp(`^  ${tool}: ([\\s\\S]*?)\\n(?:  \\w+: |\\};)`, "m"), "tools-code.ts");
    assert.equal(/"\.\/print-letters"/.test(page), uses.length > 0, `${tool}-tool.tsx: ${uses.join(", ") || "nothing in it is on paper"}`);
    assert.equal(/"\.\/print-letters"/.test(ahead), uses.length > 0, `tools-code.ts, ${tool}: ${uses.join(", ") || "nothing in it is on paper"}`);
  }
});
