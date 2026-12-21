/**
 * The ended share link: the words for "Ask for a new link" and the path the
 * mark takes home. Pure, so both are tested without a browser.
 *
 * There is no way to reach whoever shared the link from this page: an ended
 * link knows only when it ended, and the sharer's address is never shown to
 * someone holding an old link. So the action is honest about that: it copies
 * a short message for the visitor to send themselves.
 */

/** The message copied for the visitor to send to whoever shared the link. */
export const ASK_MESSAGE = "Hi, the Signal Studio link you shared with me has ended. Could you send me a new one?";

export type AskResult = "copied" | "manual";

/** What the line under the actions says after "Ask for a new link". */
export function askHint(result: AskResult | null): string {
  if (result === "copied") return "A message asking for a new link is copied. Send it to whoever shared this with you.";
  if (result === "manual") return "Ask whoever shared this with you to send a new link. They can make one from Share in their project.";
  return "";
}

type Box = { left: number; top: number; width: number; height: number };

/**
 * The flight home: the lit mark travels from where it stood to the lockup in
 * the corner, shrinking as it goes, on a gentle arc that lifts it above the
 * straight line between the two. Transforms are from the top left corner.
 */
export function homeFlight(from: Box, to: Box): Keyframe[] {
  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const s = from.width > 0 ? to.width / from.width : 1;
  const lift = Math.min(120, Math.hypot(dx, dy) * 0.12);
  const mid = (1 + s) / 2;
  return [
    { transform: "translate(0px, 0px) scale(1)" },
    { transform: `translate(${round(dx / 2)}px, ${round(dy / 2 - lift)}px) scale(${round(mid)})`, offset: 0.5 },
    { transform: `translate(${round(dx)}px, ${round(dy)}px) scale(${round(s)})` },
  ];
}

const round = (n: number) => Math.round(n * 1000) / 1000;
