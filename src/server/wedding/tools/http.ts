import "server-only";

import type { PullResult, SaveResult } from "@/lib/wedding/tools/door";
import { SERVER_ACTION_BODY_LIMIT_BYTES } from "@/lib/upload-limit";
import { opLog } from "@/server/operational-log";
import { sameOriginJsonPost } from "@/server/sponsor-report/proxy";
import { answer, readJson } from "@/server/venue-console/session";
import { linkWith } from "./links";
import { RUN, runLinkWith } from "./run-links";
import { pullWith, saveWith, whyNot } from "./save";
import type { ToolsDatabase } from "./stored";

/**
 * What an open page of Guests, Money, Seating or Run sheet sends, and what it asks for.
 *
 * It has an address of its own and is no server action, because what somebody
 * pressed has to arrive. An action can't go out while the page is being closed,
 * a page that is open during a deployment can't find it any more, and it waits
 * until every other action of the app is done.
 *
 * Nobody signed out comes this far: `src/proxy.ts` sends them to the sign-in
 * page first. Who may do what is proved in `save.ts`, inside the transaction.
 * Neither what comes back nor what is logged says who anybody is.
 */

const AWAY = { ok: false, why: "away", message: "Not saved yet." } as const satisfies SaveResult;
const TOO_MUCH = { ok: false, why: "refused", message: "That was too much to save in one go, so it is as it was before." } as const satisfies SaveResult;
const SAMPLE = { ok: false, why: "denied", message: "This is a sample wedding, so changes aren’t saved." } as const satisfies SaveResult;

export type ToolsServer = Readonly<{ database: ToolsDatabase; /** Whose request it is. It fails when that can't be found out just now. */ who: () => Promise<string>; demo: boolean; now?: number }>;

export async function answerTools(request: Request, { database, who, demo, now }: ToolsServer): Promise<Response> {
  if (!sameOriginJsonPost(request)) return answer({ ok: false, why: "denied", message: "That didn’t come from this page." } satisfies SaveResult, 403);
  if (Number(request.headers.get("content-length") ?? 0) > SERVER_ACTION_BODY_LIMIT_BYTES) return answer(TOO_MUCH, 413);
  const asked = await readJson(request, SERVER_ACTION_BODY_LIMIT_BYTES);
  if (asked === null || typeof asked !== "object") return answer({ ok: false, why: "refused", message: "That couldn’t be read." } satisfies SaveResult, 400);
  const { project, rev, day, steps, link } = asked as Record<string, unknown>;
  if (demo) return answer(steps === undefined && link === undefined ? null : SAMPLE);
  try {
    const actor = await who();
    const id = typeof project === "string" ? project : "";
    if (link === undefined && steps === undefined) return answer((await pullWith(database, actor, id, rev, now, day)) satisfies PullResult);
    const [whose, to] = Array.isArray(link) ? link : [];
    const said: SaveResult = link !== undefined ? await (typeof whose === "string" && whose.startsWith(RUN) ? runLinkWith : linkWith)(database, actor, id, whose, to) : await saveWith(database, actor, id, steps, rev, now, day);
    // It was completed or archived since the page was opened. The page says so from now on, with a way out where there is one.
    const can = !said.ok && said.why === "denied" ? await whyNot(database, actor, id) : null;
    return answer((can ? { ...said, can } : said) as SaveResult);
  } catch (error) {
    // The words of the error can have an id in them.
    opLog("error", "wedding_tools", "A page could not be answered", { failureKind: error instanceof Error ? error.name : "unknown" });
    return answer(AWAY, 503);
  }
}
