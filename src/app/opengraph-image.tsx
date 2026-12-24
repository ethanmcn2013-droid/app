import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { SuiteMark } from "@/lib/brand/suite-mark";

// nodejs runtime, see cycle-26 review note. Edge + Turbopack dev mode
// + ImageResponse breaks intermittently; nodejs is reliable.
export const runtime = "nodejs";
export const alt = "Signal Studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The picture beside every link that has none of its own, the links people
 * send each other among them (src/lib/link-card.ts). The lockup on ink, and
 * nothing about anyone. It keeps inside the middle square, because some chat
 * apps crop to one. The mark and gap are the sidebar's, in proportion.
 */
export default async function OG() {
  const type = 72;
  // process.cwd(), not import.meta.url: the bundler relocates compiled route files.
  const geist = await readFile(path.join(process.cwd(), "node_modules", "geist", "dist", "fonts", "geist-sans", "Geist-SemiBold.ttf"));

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: type * 0.42,
          width: "100%",
          height: "100%",
          background: "#111111",
          color: "#ffffff",
          fontFamily: "Geist",
          fontSize: type,
          fontWeight: 600,
          letterSpacing: "-0.035em",
        }}
      >
        <SuiteMark canvas={type * 1.4} />
        Signal Studio
      </div>
    ),
    { ...size, fonts: [{ name: "Geist", data: geist, weight: 600, style: "normal" }] },
  );
}
