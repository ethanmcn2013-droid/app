import { makeHers } from "@wedding-tools/made/hers";

/**
 * `/day/worker.js` lets the run sheet's page open where there is no signal: on
 * the phone it keeps the page as it was last (wedding-tools/hers/worker.js).
 * It is the same for everybody and knows no link. It lies here because a worker
 * only answers for what is under its own address.
 */
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(makeHers().worker, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
}
