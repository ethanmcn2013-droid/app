/**
 * The letters the wedding tools are set in (wedding-tools/made/document.css).
 * The first answer of the server asks for them already, and a tool isn't drawn
 * without them: it comes up whole, not its lines first and its words later.
 */

import { preload } from "react-dom";
import type { ToolName } from "@wedding-tools/host/open.mjs";

/** The same files as in the style sheet, so each is fetched once. */
const FILE = new URL("../../../../../wedding-tools/fonts/Geist-Variable.woff2", import.meta.url).href;
const MONO = new URL("../../../../../wedding-tools/fonts/GeistMono-Variable.woff2", import.meta.url).href;
/** Seating's first button names its key, in Geist Mono. A phone has no keys to name. */
const HAS_KEYS = "(min-width: 900px)";

export function askForLetters(tool: ToolName) {
  preload(FILE, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  if (tool === "seating") preload(MONO, { as: "font", type: "font/woff2", crossOrigin: "anonymous", media: HAS_KEYS });
}

/** The second is the same file once more, cut closer above and below for Money's large fields. */
const FACES = ['20px "Wedding Geist"', '20px "Wedding Geist Field"'], KEYS = '12px "Wedding Geist Mono"';
/** Nobody waits longer than this for them. The words come when they can then. */
const AT_MOST = 400;

/** Calls back once they are there, at once where they are already. Returns the way to stop waiting. */
export function whenLettersAreIn(then: () => void, tool: ToolName = "guests"): () => void {
  const faces = tool === "seating" && window.matchMedia(HAS_KEYS).matches ? [...FACES, KEYS] : FACES;
  if (faces.every((face) => document.fonts.check(face))) {
    then();
    return () => {};
  }
  let waits = true;
  const over = () => {
    if (waits) then();
    waits = false;
  };
  const late = window.setTimeout(over, AT_MOST);
  Promise.all(faces.map((face) => document.fonts.load(face))).then(over, over);
  return () => {
    waits = false;
    window.clearTimeout(late);
  };
}
