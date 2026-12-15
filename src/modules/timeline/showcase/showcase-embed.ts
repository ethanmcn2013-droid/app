/**
 * The showcase inside a frame: who may frame it, and the few words it has
 * with the page that does.
 *
 * One list says both. `next.config.ts` sends it as the route's
 * `frame-ancestors`, and the page speaks to, and hears from, the same origins
 * and no others. A message is never posted to `*`.
 *
 *   to the page that frames it    { source: "signal-timeline-showcase", type: "ready" | "handover" }
 *   from the page that frames it  { source: "signal-timeline-showcase-host", type: "handover" }
 *
 * This file imports nothing, so the config can read it.
 */

/** The marketing site: the one origin that frames the showcase in production. */
export const SHOWCASE_MARKETING_ORIGIN = "https://signalstudio.ie";
/** A local studio: its dev server and its Playwright server. Named only in development. */
export const SHOWCASE_DEV_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:4387"] as const;
/** What a preview's origin must look like to be named through `SIGNAL_SHOWCASE_FRAME_ANCESTORS`: https, a host, no path, no wildcard. */
const NAMED_ORIGIN = /^https:\/\/[a-z0-9.-]+(:\d+)?$/i;

/**
 * Every origin that may frame the showcase. Production names the marketing
 * origin alone; `extra` is `SIGNAL_SHOWCASE_FRAME_ANCESTORS`, a space-separated
 * list of preview origins. No wildcard host is ever guessed.
 */
export function showcaseFrameOrigins({ dev, extra }: { dev: boolean; extra?: string | null }): string[] {
  return [
    SHOWCASE_MARKETING_ORIGIN,
    ...(dev ? SHOWCASE_DEV_ORIGINS : []),
    ...(extra ?? "").split(/\s+/).filter((origin) => NAMED_ORIGIN.test(origin)),
  ];
}

export const SHOWCASE_MESSAGE_SOURCE = "signal-timeline-showcase";
export const SHOWCASE_HOST_SOURCE = "signal-timeline-showcase-host";
export type ShowcaseMessage = Readonly<{ source: typeof SHOWCASE_MESSAGE_SOURCE; type: "ready" | "handover" }>;
export type ShowcaseHostMessage = Readonly<{ source: typeof SHOWCASE_HOST_SOURCE; type: "handover" }>;

export const showcaseMessage = (type: ShowcaseMessage["type"]): ShowcaseMessage => ({ source: SHOWCASE_MESSAGE_SOURCE, type });

const originOf = (url: string | null | undefined): string | null => {
  if (!url) return null;
  try {
    const { origin } = new URL(url);
    return origin === "null" ? null : origin;
  } catch { return null; }
};

/**
 * Where to post: the framing page's origin when the browser says what it is
 * (`location.ancestorOrigins`, or else the frame's referrer) and it is on the
 * list; nowhere when it is known and is not. Where the browser does not say,
 * every origin on the list is posted to by name, and the browser delivers
 * only the one that is the framing page's own.
 */
export function showcasePostTargets(allowed: readonly string[], seen: { ancestorOrigin?: string | null; referrer?: string | null }): string[] {
  const parent = originOf(seen.ancestorOrigin) ?? originOf(seen.referrer);
  if (parent === null) return allowed.filter((origin) => origin !== "*");
  return allowed.includes(parent) && parent !== "*" ? [parent] : [];
}

/** A message to act on: from the page that frames this one, from an origin on the list, and saying so in the agreed words. */
export function isShowcaseHostHandover(allowed: readonly string[], message: { origin: string; fromParent: boolean; data: unknown }): boolean {
  if (!message.fromParent || message.origin === "*" || !allowed.includes(message.origin)) return false;
  const data = message.data;
  if (typeof data !== "object" || data === null) return false;
  const said = data as { source?: unknown; type?: unknown };
  return said.source === SHOWCASE_HOST_SOURCE && said.type === "handover";
}
