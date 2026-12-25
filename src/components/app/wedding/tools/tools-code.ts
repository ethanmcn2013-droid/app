/** The code of the tools. Each is a chunk of its own: the one in the address comes with its page, the others when there is time or somebody goes there. */

import { readAhead, type ToolName, type WeddingTool } from "@wedding-tools/host/open.mjs";
import { fetchLeaves, whenLeavesAreIn } from "./leaves";
import { whenLettersAreIn } from "./letters";

const FETCH: Readonly<Record<ToolName, () => Promise<{ tool: WeddingTool }>>> = {
  guests: () => import("@wedding-tools/made/guests"),
  money: () => import("@wedding-tools/made/money"),
  // The paper it shows behind the phone is set in the letters of Seating's.
  run: () => Promise.all([import("@wedding-tools/made/run"), import("./print-letters")]).then(([made]) => made),
  // Its signs and cards are set in letters the app has nowhere else, and its tables carry leaves.
  seating: () => {
    void fetchLeaves();
    return Promise.all([import("@wedding-tools/made/seating"), import("./print-letters")]).then(([made]) => new Promise((then) => { whenLeavesAreIn(() => then(made)); }));
  },
};
const here: Partial<Record<ToolName, WeddingTool>> = {};

export const fetchCode = (name: ToolName): Promise<WeddingTool> => FETCH[name]().then(({ tool }) => {
  if (!here[name]) readAhead(tool.make);
  return (here[name] = tool);
});
/** Undefined until it has been fetched. */
export const codeHere = (name: ToolName): WeddingTool | undefined => here[name];

const whole: Partial<Record<ToolName, Promise<unknown>>> = {};
/**
 * What a tool needs for its first picture to be whole: its code and its
 * letters. Always the same promise, for React to wait on, and it never fails:
 * a tool that couldn't be fetched is asked for again when it opens, and there
 * somebody is told.
 */
export const forFirstPicture = (name: ToolName): Promise<unknown> =>
  (whole[name] ??= Promise.all([fetchCode(name).catch(() => null), new Promise<void>((then) => { whenLettersAreIn(then, name); })]));
