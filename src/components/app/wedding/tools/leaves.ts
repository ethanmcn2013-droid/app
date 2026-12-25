/**
 * The leaves on Seating's tables, all in one file beside the tool
 * (wedding-tools/host/leaves.mjs). The server's first answer asks for it
 * already, and a room isn't drawn without them: no table stands there first and
 * gets its leaf later.
 */

import { preload } from "react-dom";
import { openLeaves } from "@wedding-tools/host/leaves.mjs";

export { LEAVES } from "@wedding-tools/host/leaves.mjs";

const FILE = new URL("../../../../../wedding-tools/seating/leaves.webp", import.meta.url).href;
/** Nobody waits longer than this for them. They come when they can then, all of them in one frame. */
const AT_MOST = 100;

export function askForLeaves() {
  preload(FILE, { as: "fetch", crossOrigin: "anonymous" });
}

let here = false;
let coming: Promise<void> | null = null;

/** Fetched once. When that fails, as without a connection, whoever needs them next asks again. */
export function fetchLeaves(): Promise<void> {
  coming ??= fetch(FILE)
    .then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error(`leaves: ${answer.status}`))))
    .then(openLeaves)
    .then(() => { here = true; }, () => { coming = null; });
  return coming;
}

/** Calls back once they are there, at once where they are already. Returns the way to stop waiting. */
export function whenLeavesAreIn(then: () => void): () => void {
  if (here) {
    then();
    return () => {};
  }
  let waits = true;
  const over = () => {
    if (waits) then();
    waits = false;
  };
  const late = window.setTimeout(over, AT_MOST);
  void fetchLeaves().then(over);
  return () => {
    waits = false;
    window.clearTimeout(late);
  };
}
