import { createAnthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";
import { NextResponse } from "next/server";
import { checkAttemptLimit } from "@/lib/ratelimit";
import { bag, words } from "@/lib/venue-console/clean";
import { venueSealDrawingOn } from "@/lib/venue-console/flags";
import { SEAL_BRIEF } from "@/lib/venue-console/seal-brief";
import { can } from "@/lib/venue-console/types";
import { opLog } from "@/server/operational-log";
import { sameOriginJsonPost } from "@/server/sponsor-report/proxy";
import { answer, apiSeat, readJson } from "@/server/venue-console/session";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const MODEL = "claude-opus-5-6";
const LOGO = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;
const NOT_NOW = "Nothing came back this time. Try again, or choose one of the marks we made.";

/**
 * Three marks drawn for a venue. What comes back is only text here: the
 * browser reads it with `readMarks`, and `cleanSeal` reads it again before any
 * of it is kept. It has its own key and a daily limit for each venue, and the
 * limit refuses when it can't be checked, because every request costs money.
 */
export async function POST(request: Request) {
  if (!sameOriginJsonPost(request)) return answer({ ok: false, message: NOT_NOW }, 400);
  const who = await apiSeat({ name: "venue-seal", most: 4 });
  if (who instanceof NextResponse) return who;
  const { organisation, member } = who.seat;
  if (!venueSealDrawingOn() || !can(member.role, "seal") || Date.now() >= organisation.eligibilityEndsAt) return answer({ ok: false, message: "That is not part of your role." }, 403);
  let about: string, logo: string | null;
  try {
    const body = bag(await readJson(request, 1_500_000));
    about = words(body.about, 600, 3, true);
    logo = typeof body.logo === "string" ? LOGO.exec(body.logo)?.[1] ?? null : null;
  } catch { return answer({ ok: false, message: "Say a little about the venue first." }, 400); }
  if (!(await checkAttemptLimit("venue-seal-day", organisation.id, 12, "1 d")).allowed) return answer({ ok: false, message: "That is all the drawing for today. Your marks are kept, and you can ask again tomorrow." }, 429);
  try {
    const anthropic = createAnthropic({ apiKey: process.env.VENUE_SEAL_ANTHROPIC_API_KEY });
    const { text } = await generateText({
      model: anthropic(MODEL), system: SEAL_BRIEF, maxOutputTokens: 24_000, maxRetries: 1, abortSignal: AbortSignal.timeout(170_000),
      messages: [{ role: "user", content: [
        { type: "text", text: `The venue: ${JSON.stringify({ name: organisation.name, about })}${logo ? "\nIts current logo is the attached picture. Base one of the three on it." : ""}` },
        ...(logo ? [{ type: "image" as const, image: logo, mediaType: "image/png" }] : []),
      ] }],
    });
    return answer(text ? { ok: true, text } : { ok: false, message: NOT_NOW });
  } catch (error) {
    opLog("error", "venue_console", "Seal drawing failed", { failureKind: error instanceof Error ? error.name : "unknown" });
    return answer({ ok: false, message: NOT_NOW });
  }
}
