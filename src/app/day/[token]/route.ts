import * as Sentry from "@sentry/nextjs";
import { makeHers } from "@wedding-tools/made/hers";
import { isDemoMode } from "@/lib/access-mode";
import { WEDDING_DAY_WORKER_PATH } from "@/lib/product-urls";
import type { Couple } from "@/lib/wedding/couple";
import type { RunAnswer, RunSheet } from "@/lib/wedding/tools/run-sheet";
import { db } from "@/server/db";
import { dayLimiter, replyClient, replyViewAllowed } from "@/server/wedding/reply-limits";
import { cardOnly, dayHead } from "@/server/wedding/tools/reply-head";
import { answerSample } from "@/server/wedding/tools/run-sample";
import { sendPress, sheetByLink } from "@/server/wedding/tools/run-sheet";

/**
 * The wedding day hour by hour, for whoever the couple gave it to. Like the
 * page a guest answers on (`/reply`), it is a document of its own that is there
 * at once on any phone, made by wedding-tools/hers.
 *
 *   GET                        the page.  Asked for JSON: the sheet as it is now.  For the card of a link in a message: only the head
 *   GET ?rev=<the last one>    the same, and only its number when nothing is newer
 *   POST                       one press (`RunPress`)
 *
 * The link's secret is the only credential. A link that was turned off and one
 * that never existed get the same page.
 */

type Context = { params: Promise<{ token: string }> };

/** The same as every page made for one person: nothing on the way keeps a copy. */
const HEADERS = { "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate" } as const;
const NOBODY: Couple = { names: null, called: null, host: null };
const coupleIn = ({ couple, title }: RunSheet): Couple => ({ names: couple, called: couple ? null : title, host: null });
const STATUS = { gone: 404, limit: 429, invalid: 409, day: 409, over: 409 } as const;

const json = (body: RunAnswer): Response => Response.json(body, { status: body.ok ? 200 : STATUS[body.why], headers: HEADERS });
const page = (html: string, status = 200): Response => new Response(html, { status, headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
/** Where the phone seems to be, as the host tells from its address. The phone's own clock is what counts, so this is only for what has to be said before it can be asked. */
const zoneOf = (request: Request): string | null => request.headers.get("x-vercel-ip-timezone");
/** For the phone this is no signal: it keeps what was pressed and tries again. */
const nothing = (): Response => new Response(null, { status: 503, headers: HEADERS });

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const asks = request.headers.get("accept")?.includes("application/json") ?? false;
  try {
    const { token } = await params, rev = new URL(request.url).searchParams.get("rev");
    const answer: RunAnswer = isDemoMode() ? await answerSample(token)
      : !(await replyViewAllowed(dayLimiter, await replyClient())) ? { ok: false, why: "limit" }
      : await sheetByLink(db, token, asks && rev !== null && /^\d{1,15}$/.test(rev) ? Number(rev) : null, asks);
    if (asks) return json(answer);
    if (answer.ok && answer.sheet) {
      const head = dayHead(coupleIn(answer.sheet));
      return page(cardOnly(request, head) ?? makeHers().screen(answer.sheet, head, { rev: answer.rev, worker: WEDDING_DAY_WORKER_PATH, guess: zoneOf(request) }));
    }
    const limited = !answer.ok && answer.why === "limit";
    return page(makeHers().sorry(limited ? "limited" : "gone", dayHead(NOBODY)), limited ? STATUS.limit : STATUS.gone);
  } catch (error) {
    Sentry.captureException(error);
    return asks ? nothing() : page(makeHers().sorry("broken", dayHead(NOBODY)), 503);
  }
}

/** Far more than one press. */
const MOST = 1000;

export async function POST(request: Request, { params }: Context): Promise<Response> {
  try {
    const { token } = await params, text = await request.text();
    let input: unknown = null;
    try {
      input = text.length <= MOST ? JSON.parse(text) : null;
    } catch {
      // Not a press from this page. The check says so.
    }
    return json(isDemoMode() ? await answerSample(token, input) : await sendPress(db, dayLimiter, await replyClient(), token, input, zoneOf(request)));
  } catch (error) {
    Sentry.captureException(error);
    return nothing();
  }
}
