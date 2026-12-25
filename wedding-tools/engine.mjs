// The rules of Guests, Money, Seating and Run sheet without their screens: what follows from a change, what may never be, and what was changed. For the server, and for the tests.
//   node wedding-tools/engine.mjs              writes src/server/wedding/tools/engine.js out of the parts here, when something in them is new. It is in Git, so nothing has to run first on a fresh clone,
//                                              and src/server/wedding/tools/engine.test.ts says so when it is older than they are
//   import { rules } from "./engine.mjs"       the same for a test or a script. rules({ samples: true }): the demo's weddings come along (WEDDINGS), and the app never has those
// Nothing of a page is in it. What the app needs to be different in the parts stands in for-app.mjs, and the screens are built with it as well.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { forApp } from "./for-app.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), to = path.join(here, "../src/server/wedding/tools/engine.js");
export const part = (f) => forApp(f, fs.readFileSync(path.join(here, f), "utf8"));
const join = (dir, l) => l.map((n) => `/* --- ${dir}/${n}.js --- */\n${part(`${dir}/${n}.js`).trimEnd()}`).join("\n");
/* what the core takes from Guests, from Money and from Run sheet. The same as in build/parts.mjs, and what mend.js needs */
const GIVES = {
  guests: "VERSION, CHANGE, faults, facts, houseBy, personBy, cameIn, called, typed, list, shortName, nameOf, find, fold, brief, partnerOf, householdName, clean, isDate",
  money: "CHANGE, faults, facts, priceOf, costOf, paidOut, openPays, payAmount, keptOf, backOf, givesOf, ownName, fmt, duePays, rowOf, renew, toGo",
  run: "CHANGE, clock, spoken, hourOf, spanOf, readLine, personOf, LAST, of, dayOf, nowOf, sheetOf, sheet: sheetOf, textOf, faults, tidied, mended, onDay, usualBy, hang, behind, isAt, isMany, NONE, USUAL, liveOn, said, movedWith, stayed, clash, back, newOwn, lasts",
  core: "PARTS, DAY, PAIR, guestsOf, moneyOf, peopleIn, dayIn, moneyIn, heads, settle, wrong, roomOf, diff, apply, alike, digest, within, asTyped, elsewhere, onto, meeting, ready, listed, nothingLost, knownIn, knownOf, take, mend, G, M, Run, Couple",
};
export const text = ({ samples = false } = {}) => {
  const more = samples ? ["weddings"] : [], all = samples ? ", WEDDINGS" : "", scope = (dir, l, gives) => `(() => {\n${join(dir, [...l, ...more])}\nreturn { ${gives}${all} };\n})()`;
  return `${join("core", ["couple"])}\nconst G = ${scope("guests", ["model", "names", "changes"], GIVES.guests)};\nconst M = ${scope("money", ["model", "plain"], GIVES.money)};\nconst Run = (() => {\n${join("run", ["words", "model", "changes"])}\nreturn { ${GIVES.run} };\n})();\n${join("core", ["wedding", "weddings", "steps", "mend"])}\n`;
};
/** The rules as an object. */
export const rules = (options = {}) => new Function(`"use strict";\n${text(options)}\nreturn { ${GIVES.core}${options.samples ? ", WEDDINGS: ALL" : ""} };`)();
/** The module as the app has it. */
export const made = () => `/* Made by wedding-tools/engine.mjs out of the parts in wedding-tools. Change those, and run it again: node wedding-tools/engine.mjs */\n${text()}export { ${GIVES.core} };\n`;
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const js = made(), old = fs.existsSync(to) ? fs.readFileSync(to, "utf8").replace(/\r\n/g, "\n") : "";
  if (js !== old) fs.writeFileSync(to, js); console.log(`wedding rules: ${Math.round(js.length / 1024)} KB, ${js === old ? "nothing new" : "written"}`);
}
