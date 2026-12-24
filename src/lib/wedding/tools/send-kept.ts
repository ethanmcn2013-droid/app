import { TOOLS_ADDRESS, type SaveResult, type Step } from "./door";

/**
 * What somebody pressed in the wedding tools and the server hasn't got yet,
 * sent from a page on which the tools aren't open. They closed the tab in a
 * tunnel, open the app on Home the day after, and log out there: without this
 * it would simply be gone.
 *
 * The tools keep every such press in the browser, in the order they were done,
 * each with a number it has for good (`wedding-tools/core/net.js`). So one that
 * another tab sends as well, or that was there already, counts once.
 */

/** What the tools call it (`KEEP` in `wedding-tools/core/store.js`). What they have put aside can't be saved, and they were told. */
const KEPT = ":signal-wedding-1";
/** Until the next try, when there was no answer. */
const PAUSE = 500;

type Press = Readonly<{ page: string; nr: number; steps: readonly Step[]; was?: unknown; said?: unknown; did?: unknown }>;
type Net = Readonly<{ project: string; rev: number; day: unknown; out: readonly Press[] }>;

function read(text: string | null): Net | null {
  try {
    const net = (JSON.parse(text ?? "null") as { net?: Net } | null)?.net;
    return net && typeof net.project === "string" && Array.isArray(net.out) ? net : null;
  } catch {
    return null;
  }
}

/** Whether something is kept there that the server hasn't got yet. */
export const hasUnsent = (store: Storage, key: string): boolean => key.endsWith(KEPT) && Boolean(read(store.getItem(key))?.out.length);

/** Null when there is no answer, or none that says anything. */
async function post(send: typeof fetch, ask: unknown, ms: number): Promise<SaveResult | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((ok) => { timer = setTimeout(() => ok(null), ms); });
  const said = (async () => {
    const r = await send(TOOLS_ADDRESS, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask), cache: "no-store", redirect: "manual" });
    const back = r.ok ? ((await r.json()) as SaveResult) : null;
    return back?.ok || (back && back.why !== "away") ? back : null;
  })().catch(() => null);
  try {
    return await Promise.race([said, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** All of it is saved. One press after the other: each stands on the ones before it. */
async function saved({ project, rev, day, out }: Net, within: number, send: typeof fetch): Promise<boolean> {
  let all = true, from = rev, alone = true;
  for (const { page, nr, steps, was = [], said = {}, did } of out) {
    const end = Date.now() + within;
    const once = () => post(send, { project, rev: from, day, steps: [[["mark"], [page, null, { nr, was, said, did: did ? [did] : [], now: Date.now() }]], ...steps] }, end - Date.now());
    let back = await once();
    while (!back && Date.now() + PAUSE < end) {
      await new Promise((ok) => setTimeout(ok, PAUSE));
      back = await once();
    }
    if (!back || (!back.ok && back.why === "denied")) return false;
    if (!back.ok) { all = false; continue; } // this one can't be saved, and the others can
    // As long as nobody else has changed anything, the next one stands on this. Otherwise it goes on top of what is there.
    if (alone && !back.W) from = back.rev;
    else alone = false;
  }
  return all;
}

/**
 * Sends it, for every wedding in this browser. `begins`: how the names begin
 * under which the app keeps things for the tools. `within`: how long somebody
 * waits for one answer. False when something is still not saved; then nothing
 * is taken away, and the tools try again when they are opened.
 */
export async function sendKept(begins: string, within: number, store: Storage = window.localStorage, send: typeof fetch = fetch): Promise<boolean> {
  let all = true;
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)).filter((key): key is string => Boolean(key?.startsWith(begins) && key.endsWith(KEPT)));
  for (const key of keys) {
    const net = read(store.getItem(key));
    if (!net?.out.length) continue;
    if (await saved(net, within, send)) store.removeItem(key); // or it would go out again some day
    else all = false;
  }
  return all;
}
