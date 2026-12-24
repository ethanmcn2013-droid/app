/**
 * The letters the wedding tools are set in (wedding-tools/made/document.css).
 * The first answer of the server asks for them already, and a tool isn't drawn
 * without them: it comes up whole, not its lines first and its words later.
 */

import { preload } from "react-dom";

/** The same file as in the style sheet, so it is fetched once. */
const FILE = new URL("../../../../../wedding-tools/fonts/Geist-Variable.woff2", import.meta.url).href;

export function askForLetters() {
  preload(FILE, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
}

/** The second is the same file once more, cut closer above and below for Money's large fields. */
const FACES = ['20px "Wedding Geist"', '20px "Wedding Geist Field"'];
/** Nobody waits longer than this for them. The words come when they can then. */
const AT_MOST = 400;

/** Calls back once they are there, at once where they are already. Returns the way to stop waiting. */
export function whenLettersAreIn(then: () => void): () => void {
  if (FACES.every((face) => document.fonts.check(face))) {
    then();
    return () => {};
  }
  let waits = true;
  const over = () => {
    if (waits) then();
    waits = false;
  };
  const late = window.setTimeout(over, AT_MOST);
  Promise.all(FACES.map((face) => document.fonts.load(face))).then(over, over);
  return () => {
    waits = false;
    window.clearTimeout(late);
  };
}
