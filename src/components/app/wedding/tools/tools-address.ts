/** The words the tools use for their screens, and the app's addresses for them. */

import type { ToolWord } from "@wedding-tools/host/address.mjs";
import type { ToolLabel, ToolName, ToolThing, ToolWays } from "@wedding-tools/host/open.mjs";
import { SETTINGS_APP_PATH, SETTINGS_CURRENCY_ANCHOR, TASKS_VIEW_PATHS, WEDDING_DATE_PAGE, WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH, WEDDING_REPLY_PATH, WEDDING_RUN_APP_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";
import { splitWeddingPath, weddingKey, weddingUrl } from "@/lib/projects/wedding-address";

/** Room and Print are views of Seating, so they stand after the question mark. */
const PAGES: Readonly<Record<ToolWord, string>> = {
  guests: WEDDING_GUESTS_APP_PATH,
  money: WEDDING_MONEY_APP_PATH,
  seat: WEDDING_SEATING_APP_PATH,
  room: `${WEDDING_SEATING_APP_PATH}?view=room`,
  print: `${WEDDING_SEATING_APP_PATH}?view=print`,
  run: WEDDING_RUN_APP_PATH,
};
export const LABELS: Readonly<Record<ToolName, ToolLabel>> = { guests: "Guests", money: "Money", seating: "Seating", run: "Run sheet" };
/** The page's title, as each of these pages has it in its metadata. */
export const titleOf = (label: string) => `${label} · Signal Studio`;
const PATHS: Readonly<Record<ToolName, string>> = { guests: PAGES.guests, money: PAGES.money, seating: PAGES.seat, run: PAGES.run };

type Address = Pick<URL, "pathname" | "search">;

export function toolIn({ pathname }: Pick<Address, "pathname">): ToolName | null {
  const { page } = splitWeddingPath(pathname);
  return (Object.keys(PATHS) as ToolName[]).find((name) => PATHS[name] === page) ?? null;
}

/** Empty on every other page of the app. */
export function wordIn(address: Address): ToolWord | "" {
  const tool = toolIn(address);
  if (tool !== "seating") return tool ?? "";
  const view = new URLSearchParams(address.search).get("view");
  return view === "room" || view === "print" ? view : "seat";
}

/** A wedding's Settings opens over the page. A bare `/settings` is somebody's own account, and a page of its own. */
export function opensSettings({ pathname }: Pick<Address, "pathname">): boolean {
  const { wedding, page } = splitWeddingPath(pathname);
  return wedding !== null && page === SETTINGS_APP_PATH;
}

/** The address of a screen, on the wedding that is open. */
export function addressOf(word: ToolWord, here: Pick<Address, "pathname"> = window.location): string {
  return weddingUrl(splitWeddingPath(here.pathname).wedding, PAGES[word]);
}

/**
 * Where the app keeps what the tools only show: the wedding's date, its name
 * and its currency. And what stands in front of a family's own word in a link.
 * The Project page has only the date to read for whoever can't set it, so they
 * get no way there, and the tools say "No date yet" without a link. `reopen`:
 * the board has the button that opens a completed wedding again. The tools
 * lead there only when the server says that this person can (ToolsCan).
 */
export function waysFrom({ setDate }: Readonly<{ setDate: boolean }>, here: Pick<URL, "pathname" | "origin"> = window.location): Omit<ToolWays, "menu"> {
  const to = (page: string) => weddingUrl(splitWeddingPath(here.pathname).wedding, page);
  return {
    date: setDate ? to(WEDDING_DATE_PAGE) : undefined,
    name: to(SETTINGS_APP_PATH),
    money: to(`${SETTINGS_APP_PATH}#${SETTINGS_CURRENCY_ANCHOR}`),
    reopen: to(TASKS_VIEW_PATHS.board),
    reply: `${here.origin}${WEDDING_REPLY_PATH}/`,
  };
}

/** Another page of the app can lead to one thing in a tool: a payment in the calendar opens its cost. */
export function thingIn(address: Address): ToolThing | null {
  const id = new URLSearchParams(address.search).get("cost");
  return id && toolIn(address) === "money" ? { part: "money", id } : null;
}

/** Whether two addresses are on the same wedding, whatever name each uses for it. */
export function sameWedding(a: Pick<Address, "pathname">, b: Pick<Address, "pathname">): boolean {
  const [x, y] = [a, b].map(({ pathname }) => weddingKey(splitWeddingPath(pathname).wedding));
  return x !== null && x === y;
}
