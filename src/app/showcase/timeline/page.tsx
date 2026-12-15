import { TimelineShowcase } from "@/modules/timeline/showcase/timeline-showcase";
import { timelineShowcaseData } from "@/modules/timeline/showcase/showcase-data";
import { showcaseFrameOrigins } from "@/modules/timeline/showcase/showcase-embed";
import { DESKTOP_SCRIPT, momentOf } from "@/modules/timeline/showcase/showcase-script";

/**
 * `/showcase/timeline`: the real guest Timeline for Mara & Finn (invented),
 * played by a script. Signed out, static data, nothing read from an account.
 *
 *   ?t=<ms>       draw that moment of the script and hold it
 *   ?autoplay=0   wait at the start for `window.__showcase.play()` or `.seek(ms)`
 *   ?script=off   the page by itself, to use
 */
export default async function TimelineShowcasePage({ searchParams }: { searchParams: Promise<{ t?: string | string[]; autoplay?: string | string[]; script?: string | string[] }> }) {
  const asked = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const data = timelineShowcaseData();
  return (
    <TimelineShowcase
      days={data.days}
      photos={data.photos}
      mode={one(asked.script) === "off" ? "off" : "script"}
      startAt={momentOf(one(asked.t), DESKTOP_SCRIPT.durationMs)}
      autoplay={one(asked.autoplay) !== "0"}
      frameOrigins={showcaseFrameOrigins({ dev: process.env.NODE_ENV === "development", extra: process.env.SIGNAL_SHOWCASE_FRAME_ANCESTORS })}
    />
  );
}
