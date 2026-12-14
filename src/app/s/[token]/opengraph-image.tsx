import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { resolveAudienceTimeline } from "@/modules/timeline/server/audience-timeline";
import { master3SocialDetails } from "@/modules/timeline/lib/master3-social";
import { m4VariantOf } from "@/modules/timeline/components/m4/m4-model";
import { SuiteMark } from "@/lib/brand/suite-mark";

/**
 * The social card for every bearer-link timeline (`/s/[token]`), in Master 4's
 * type and layout: the Signal Studio mark and "Timeline", the name at display size, the big
 * countdown beside its two-line unit, and the date under a hairline.
 *
 * Data-free by default. Only a live public share with the owner's explicit
 * socialDetails opt-in can show its approved title and primary date (and the
 * countdown, which is that date counted from today). Venue names additionally
 * require locationConsent; addresses, notes, milestone titles and the
 * primary date's own label never enter the card. The default card keeps the
 * same layout with no timeline content: the mark, a sentence and the rail.
 *
 * Values are Master 4's light roles flattened to literals; satori cannot read
 * CSS custom properties.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const alt = "A shared timeline, from Signal Studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#0E0E12"; // ds-allow: M4 --ink flattened for satori.
const INK_2 = "#55555E"; // ds-allow: M4 --ink-2 flattened for satori.
const LINE = "#E6E6EA"; // ds-allow: M4 --line flattened for satori.
const EDGE_SOFT = "#C6C6CE"; // ds-allow: M4 --edge-soft flattened for satori.
const ACCENT = "#4B3DF2"; // ds-allow: M4 --accent flattened for satori.
const ACCENT_SOFT = "#E4E1FD"; // ds-allow: M4 --accent-soft flattened for satori.
const BG = "#FFFFFF"; // ds-allow: M4 --bg flattened for satori.

function geistFont(file: string): Promise<Buffer> {
  // process.cwd(), not import.meta.url: the bundler relocates compiled route
  // files, so a source-relative URL misses node_modules at runtime.
  return readFile(
    path.join(process.cwd(), "node_modules", "geist", "dist", "fonts", file),
  );
}

const DAY = 86_400_000;
const dayOf = (value: string) => Date.parse(`${value}T00:00:00Z`);

export default async function SharedTimelineOpenGraphImage({
  params,
}: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await resolveAudienceTimeline(token);
  const details = result.kind === "ok" ? master3SocialDetails(result.dto) : null;
  const [sans, sansSemi] = await Promise.all([
    geistFont("geist-sans/Geist-Regular.ttf"),
    geistFont("geist-sans/Geist-SemiBold.ttf"),
  ]);
  const options = {
    ...size,
    headers: { "Cache-Control": "private, no-store, max-age=0", "Referrer-Policy": "no-referrer" },
    fonts: [
      { name: "Geist", data: sans, weight: 400 as const, style: "normal" as const },
      { name: "Geist", data: sansSemi, weight: 600 as const, style: "normal" as const },
    ],
  };

  const mark = (
    <div style={{ display: "flex", alignItems: "center", gap: 13, fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em" }}>
      <SuiteMark canvas={34} />Timeline
    </div>
  );
  const footer = (
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto", paddingTop: 22,
      borderTop: `1px solid ${LINE}`, fontSize: 22, color: INK_2 }}>
      <span>A shared timeline</span>
      <span style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 600, color: INK, letterSpacing: "-0.01em" }}><SuiteMark canvas={24} />Signal Studio</span>
    </div>
  );

  if (details && result.kind === "ok") {
    const dto = result.dto;
    const variant = m4VariantOf(dto);
    // The countdown counts only to the approved primary date, from today.
    const days = dto.primaryDate ? Math.round((dayOf(dto.primaryDate.date) - dayOf(dto.today)) / DAY) : null;
    const unitNoun = variant === "wedding" ? "the wedding day" : variant === "launch" ? "opening day" : "the day";
    const eyebrow = variant === "wedding" ? "A shared wedding timeline" : variant === "launch" ? "A shared opening timeline" : "A shared timeline";
    const titleSize = details.title.length > 34 ? 56 : details.title.length > 22 ? 68 : 80;
    return new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column",
        padding: "52px 72px 48px", background: BG, color: INK, fontFamily: "Geist" }}>
        {mark}
        <div style={{ display: "flex", marginTop: 44, fontSize: 18, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: INK_2 }}>{eyebrow}</div>
        <div style={{ display: "flex", marginTop: 12, fontSize: titleSize, fontWeight: 600, lineHeight: 1.02, letterSpacing: "-0.04em" }}>{details.title}</div>
        {days !== null && days >= 0 ? (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 22, marginTop: 22 }}>
            <div style={{ display: "flex", fontSize: days === 0 ? 120 : 150, lineHeight: 0.8, fontWeight: 600, letterSpacing: "-0.06em", marginLeft: -6 }}>{days === 0 ? "Today" : String(days)}</div>
            <div style={{ display: "flex", flexDirection: "column", paddingBottom: 2, fontSize: 28, lineHeight: 1.2, letterSpacing: "-0.02em" }}>
              <span>{days === 0 ? "is" : days === 1 ? "day until" : "days until"}</span>
              <span>{unitNoun}</span>
            </div>
          </div>
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
          {details.date ? <div style={{ display: "flex", fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em" }}>{details.date}</div> : null}
          {details.place ? <div style={{ display: "flex", marginTop: 6, fontSize: 24, color: INK_2 }}>{details.place}</div> : null}
          <div style={{ display: "flex", marginTop: 22 }}>{footer}</div>
        </div>
      </div>,
      options,
    );
  }

  // Default: the same frame, no timeline content. The rail in Master 4's
  // grammar: travelled line, settled dots, the accent Next with its halo,
  // open dots after it, and the final ring.
  const railY = 392;
  const xs = [96, 330, 564, 798, 1032];
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column",
      padding: "52px 72px 48px", background: BG, color: INK, fontFamily: "Geist", position: "relative" }}>
      {mark}
      <div style={{ display: "flex", marginTop: 72, fontSize: 80, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.045em" }}>
        A shared timeline.
      </div>
      <div style={{ display: "flex", marginTop: 18, fontSize: 28, color: INK_2 }}>The dates that matter, on one line.</div>
      <div style={{ position: "absolute", left: xs[0], top: railY, width: xs[4] - xs[0], height: 1, background: EDGE_SOFT, display: "flex" }} />
      <div style={{ position: "absolute", left: xs[0], top: railY - 1, width: 380, height: 3, background: INK, display: "flex" }} />
      {xs.map((x, i) => {
        const settled = i < 2;
        const next = i === 2;
        const last = i === 4;
        const d = next ? 20 : last ? 22 : 14;
        return (
          <div key={x} style={{ position: "absolute", left: x - d / 2, top: railY - d / 2 + 0.5, width: d, height: d, borderRadius: 999, display: "flex",
            background: settled ? INK : next ? ACCENT : BG,
            border: settled || next ? "none" : `${last ? 2 : 1.5}px solid ${last ? INK : EDGE_SOFT}`,
            boxShadow: next ? `0 0 0 8px ${ACCENT_SOFT}` : "none" }} />
        );
      })}
      {footer}
    </div>,
    options,
  );
}
