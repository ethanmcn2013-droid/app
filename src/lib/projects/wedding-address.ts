/**
 * The wedding in the address: `/{wedding}/{page}`.
 *
 * `{wedding}` is the project's name and the last six characters of its ID,
 * such as `aoife-and-conor-3f2b8c`. It says where to look, never what someone
 * may open: the server finds it among the reader's own projects, then checks
 * membership (`src/server/projects/wedding-route.ts`).
 *
 * The rules are in docs/SUITE_URL_AND_NAMING_CONTRACT.md. This is the only
 * place that makes a wedding part, reads one, or puts one in front of a page.
 * Pure, and safe in the browser.
 */

/** A project as an address needs it. Without a name, the full ID is used. */
export type WeddingRef = Readonly<{ id: string; name?: string | null }>;

/** Home is the wedding's own address, with nothing after it. */
export const HOME_PAGE = "/";
/** Home when no wedding is known. The sign-in and payment providers return here too. */
export const BARE_HOME = "/app";
/** Every page on a wedding, for `revalidatePath(WEDDING_PAGES, "layout")` after a change. */
export const WEDDING_PAGES = "/(signed-in)/[wedding]";

/** What a wedding nobody has named is called in its address, and on screen. */
export const UNNAMED_WEDDING = "wedding";
export const UNNAMED_WEDDING_NAME = "Your wedding";
/** The name sign-up gives a first project when it has no other. */
export const SIGN_UP_PROJECT_NAME = "Personal";
const NOT_NAMES: ReadonlySet<string> = new Set([UNNAMED_WEDDING_NAME.toLowerCase(), SIGN_UP_PROJECT_NAME.toLowerCase()]);

const NAME_LENGTH = 40;
const CODE_LENGTH = 6;
const SEGMENT_LENGTH = 200;

/** Letters that don't come apart into a plain letter and an accent. */
const FOLDED: Readonly<Record<string, string>> = {
  ß: "ss", æ: "ae", œ: "oe", ø: "o", ð: "d", đ: "d", þ: "th", ł: "l", ı: "i",
};

/** The name part: `Seán & Róisín` gives `sean-and-roisin`. */
export function weddingName(name?: string | null): string {
  const plain = (name ?? "")
    .toLowerCase()
    .replace(/['’‘ʼ`´′]/g, "")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[ßæœøðđþłı]/g, (letter) => FOLDED[letter]!);
  if (!/[a-z0-9]/.test(plain) || NOT_NAMES.has(plain.trim())) return UNNAMED_WEDDING;
  const words = plain
    .replace(/[&+]/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (words.length <= NAME_LENGTH) return words;
  const end = words[NAME_LENGTH] === "-" ? NAME_LENGTH : words.lastIndexOf("-", NAME_LENGTH - 1);
  return words.slice(0, end > 0 ? end : NAME_LENGTH);
}

/** The last six characters of the ID, or null when it hasn't that many. */
export function weddingCode(id: string): string | null {
  const plain = id.toLowerCase().replace(/[^a-z0-9]/g, "");
  return plain.length >= CODE_LENGTH ? plain.slice(-CODE_LENGTH) : null;
}

/** Which wedding a path names, whatever name it uses. Null when it names none. */
export function weddingKey(segment: string | null): string | null {
  const asked = segment ? parseWeddingSegment(segment) : null;
  if (!asked) return null;
  return asked.kind === "named" ? asked.code : (weddingCode(asked.id) ?? asked.id);
}

/** The first part of the path for one wedding. */
export function weddingSegment({ id, name }: WeddingRef): string {
  const code = weddingCode(id);
  return code && typeof name === "string" ? `${weddingName(name)}-${code}` : encodeURIComponent(id);
}

/** A bare `/settings` is the person's own account, so a wedding's Settings can't be asked for there. */
const ACCOUNT_PAGE = /^\/settings(?=$|[/?#])/;

/**
 * The one builder. `page` is a path of its own, with whatever comes after it:
 * `weddingUrl(wedding, "/tasks?task=t-1")`. With no wedding it gives the bare
 * address, which opens the last one chosen.
 */
export function weddingUrl(wedding: WeddingRef | string | null | undefined, page: string = HOME_PAGE): string {
  if (!/^\/(?![/\\])/.test(page)) throw new Error("weddingUrl expects a page path.");
  const rest = page.replace(/^\/(?=$|[?#])/, "");
  if (!wedding) return rest === page && !ACCOUNT_PAGE.test(page) ? page : `${BARE_HOME}${rest}`;
  return `/${typeof wedding === "string" ? wedding : weddingSegment(wedding)}${rest}`;
}

export type WeddingSegment =
  | Readonly<{ kind: "named"; name: string; code: string }>
  | Readonly<{ kind: "id"; id: string }>;

const NAMED = /^(.+)-([a-z0-9]{6})$/i;
/** Every stored project ID starts `ws-`. The review workspace has its own. */
const FULL_ID = /^(?:ws-[A-Za-z0-9][A-Za-z0-9_-]{0,124}|demo-ws)$/;

/**
 * Folders at the root that look like a wedding. They win. A test compares
 * this with the folders (`src/proxy.test.ts`).
 */
export const FIXED_ROUTES_LIKE_A_WEDDING: ReadonlySet<string> = new Set(["share-target", "review-states"]);

/** Read the first part of a path. Null when it can't be a wedding, which is a 404. */
export function parseWeddingSegment(raw: string): WeddingSegment | null {
  if (!raw || raw.length > SEGMENT_LENGTH || FIXED_ROUTES_LIKE_A_WEDDING.has(raw)) return null;
  let text: string;
  try {
    text = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const named = NAMED.exec(text);
  if (named) return { kind: "named", name: weddingName(named[1]), code: named[2]!.toLowerCase() };
  return FULL_ID.test(text) ? { kind: "id", id: text } : null;
}

/** A path in its two halves. `page` is always a path of its own, `/` for Home. */
export function splitWeddingPath(pathname: string): { wedding: string | null; page: string } {
  const [, first = "", ...rest] = pathname.split("/");
  if (!parseWeddingSegment(first)) return { wedding: null, page: pathname };
  return { wedding: first, page: `/${rest.join("/")}` };
}

export function isWeddingPath(pathname: string): boolean {
  return splitWeddingPath(pathname).wedding !== null;
}

/**
 * Which of the reader's own projects an address names. The characters decide.
 * The name only separates two that share them, and never opens a different one.
 */
export function chooseWedding<T extends WeddingRef>(segment: WeddingSegment, own: readonly T[]): T | null {
  if (segment.kind === "id") return own.find((project) => project.id === segment.id) ?? null;
  const same = own.filter((project) => weddingCode(project.id) === segment.code);
  if (same.length < 2) return same[0] ?? null;
  const named = same.filter((project) => weddingName(project.name) === segment.name);
  return named.length === 1 ? named[0]! : null;
}

/** Page words this app chose. Anything else in a path is someone's. */
const PAGE_WORDS: ReadonlySet<string> = new Set([
  "projects", "files", "analytics", "tasks", "list", "calendar", "my-tasks", "archived", "import",
  "timeline", "audience", "current-preview", "guests", "money", "seating", "run-sheet", "overview", "summary",
  "settings", "tools", "wedding-planner", "automations", "welcome", "print", "board",
]);

// A path's first part, in any text: at its start, after a space, a quote or an
// `=`, or after a host. A slash may be encoded, once or more: `%2F`, `%252F`.
const SLASH = "(?:/|%(?:25)*2F)";
const QUERY = "%(?:25)*(?:3F|23)";
const PART = `(?:(?!${SLASH}|${QUERY})[^?#&\\s"'\`<>])*`;
const WEDDING_ADDRESS = new RegExp(
  `(^|[\\s"'\`(=<,]|(?::|%(?:25)*3A)${SLASH}{2}[^/%?#\\s"'\`<>]+(?:%(?:25)*3A\\d+)?)` +
    `(${SLASH})(${PART}-[a-z0-9]{6}|ws-[\\w-]+)((?:${SLASH}${PART})*)(?=[?#&\\s"'\`<>)\\],;]|%(?:25)*(?:3F|23|26)|$)`,
  "gi",
);

/** Every wedding named by an address somewhere in this text. */
export function weddingsIn(text: string): string[] {
  return [...text.matchAll(WEDDING_ADDRESS)].flatMap(([, , , segment]) => (parseWeddingSegment(segment!) ? [segment!] : []));
}

/**
 * The text with the names and IDs taken out of every address on a wedding:
 * `/[wedding]/tasks/[id]`. This is all that error reports get. A timeline's
 * short name often holds the couple's names too, so only the page words above
 * are left as they are.
 */
export function hideWeddings(text: string): string {
  return text.replace(WEDDING_ADDRESS, (whole, before: string, slash: string, segment: string, rest: string) => {
    if (!parseWeddingSegment(segment)) return whole;
    const parts = rest.split(new RegExp(SLASH, "i")).slice(1);
    return `${before}${slash}[wedding]${parts.map((part) => slash + (!part || PAGE_WORDS.has(part) ? part : "[id]")).join("")}`;
  });
}
