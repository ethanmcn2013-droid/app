import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { makeReply, type GuestPlan } from "@wedding-tools/made/reply";
import { isDemoMode } from "@/lib/access-mode";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import type { Couple } from "@/lib/wedding/couple";
import { db } from "@/server/db";
import { replyClient, replyLimiter, replyViewAllowed } from "@/server/wedding/reply-limits";
import { familyByLink } from "@/server/wedding/tools/answer";
import { cardOnly, guestHead } from "@/server/wedding/tools/reply-head";
import { sampleGuestPlan, saySample } from "@/server/wedding/tools/reply-sample";
import { guestPlan, sendGuestSay, type GuestResult } from "@/server/wedding/tools/reply";

/**
 * The page a guest opens from the link in their invitation.
 *
 * It is a document of its own, not a React page: aunts open it on old phones,
 * so it has to be there at once. The first screen, its styles, its letters and
 * its one small script come in this one answer (wedding-tools/reply), and none
 * of the app's own scripts or styles are asked for.
 *
 *   GET                       the page.  Asked for JSON: the plan as it is now.  For the card of a link in a message: only the head
 *   GET ?calendar             the day, as a file for their calendar
 *   POST { say, seen }        an answer
 *
 * The link's secret is the only credential. A link that was turned off and one
 * that never existed get the same page.
 */

type Context = { params: Promise<{ token: string }> };

/** The same as every page made for one person: nothing on the way keeps a copy. */
const HEADERS = { "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate" } as const;
const NOBODY: Couple = { names: null, called: null, host: null };
const coupleIn = ({ couple: [one, two], called, host }: GuestPlan): Couple => ({ names: one && two ? [one, two] : null, called, host });

const page = (html: string, status = 200): Response => new Response(html, { status, headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
const json = (body: GuestResult | Readonly<{ ok: true; plan: GuestPlan }>, status = 200): Response => Response.json(body, { status, headers: HEADERS });
const sorry = (why: "gone" | "limited" | "broken", status: number): Response => page(makeReply().sorry(why, guestHead(NOBODY)), status);

/** Counted against the limit, then read. */
async function open(token: string): Promise<GuestPlan | "limited" | null> {
  if (isDemoMode()) return sampleGuestPlan(token);
  if (!(await replyViewAllowed(replyLimiter, await replyClient()))) return "limited";
  const family = await familyByLink(db, token);
  return family && guestPlan(family);
}

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const wantsPlan = request.headers.get("accept")?.includes("application/json") ?? false;
  try {
    const plan = await open((await params).token);
    if (plan === "limited") return wantsPlan ? json({ ok: false, why: "limit" }, 429) : sorry("limited", 429);
    if (!plan) return wantsPlan ? json({ ok: false, why: "gone" }, 404) : sorry("gone", 404);
    if (wantsPlan) return json({ ok: true, plan });
    const head = guestHead(coupleIn(plan)), card = cardOnly(request, head);
    if (card) return page(card);
    if (new URL(request.url).searchParams.has("calendar")) {
      const file = makeReply().calendar(plan);
      if (!file) return sorry("gone", 404);
      return new Response(file.text, { headers: { ...HEADERS, "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `inline; filename="wedding.ics"; filename*=UTF-8''${encodeURIComponent(`${file.name}.ics`).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}` } });
    }
    return page(makeReply().screen(plan, head));
  } catch (error) {
    Sentry.captureException(error);
    return wantsPlan ? json({ ok: false, why: "unavailable" }, 503) : sorry("broken", 503);
  }
}

const STATUS = { gone: 404, limit: 429, invalid: 409, over: 409, unavailable: 503 } as const;
/** More than anybody can say on this page at once. */
const MOST = 60_000;

export async function POST(request: Request, { params }: Context): Promise<Response> {
  try {
    const { token } = await params, text = await request.text();
    let input: unknown = null;
    try {
      input = text.length <= MOST ? JSON.parse(text) : null;
    } catch {
      // Not an answer from this page. The check says so.
    }
    const result = isDemoMode() ? saySample(token, input) : await sendGuestSay(db, replyLimiter, await replyClient(), token, input);
    if (!result.ok) return json(result, STATUS[result.why]);
    if (result.changed && !isDemoMode()) revalidatePath(WEDDING_PAGES, "layout");
    return json(result);
  } catch (error) {
    Sentry.captureException(error);
    return json({ ok: false, why: "unavailable" }, 503);
  }
}
