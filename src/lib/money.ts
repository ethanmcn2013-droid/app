/**
 * Money, narrowly (T·124, board truth phase 5).
 *
 * The ratified boundary: Tasks may RESTATE a number the operator entered,
 * and SUM those numbers with honest coverage. It must never compute,
 * forecast, convert or publish a financial claim — no invoicing, no
 * payment status, no multi-currency arithmetic, and money never renders
 * on share, print, embed or /p/{slug} (the public projection has no cents
 * field, and the projection contract test keeps it that way).
 *
 * A project has ONE currency. It chooses the sign in front of an amount; it
 * never converts one. A couple chooses euro or pound in Settings, and Tasks and
 * the wedding tools all read the answer through `currencyOf` (24 Dec 2026).
 * Signal Studio's users are in Ireland, so a project with no currency set
 * reads in euro (decided pre-launch, Dec 2026).
 */

export const DEFAULT_CURRENCY = "EUR";

/** The two a couple can choose. */
export const COUPLE_CURRENCIES = ["EUR", "GBP"] as const;

/** Every code a project may already hold. The others were offered until
 *  24 Dec 2026: a project that has one keeps it until someone changes it. */
export const PROJECT_CURRENCIES = [
  ...COUPLE_CURRENCIES,
  "USD",
  "AUD",
  "CAD",
  "NZD",
  "CHF",
  "SEK",
] as const;

export type CoupleCurrency = (typeof COUPLE_CURRENCIES)[number];
export type ProjectCurrency = (typeof PROJECT_CURRENCIES)[number];

const isOneOf = <T extends string>(codes: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (codes as readonly string[]).includes(value);

export const isCoupleCurrency = (value: unknown): value is CoupleCurrency => isOneOf(COUPLE_CURRENCIES, value);
export const isProjectCurrency = (value: unknown): value is ProjectCurrency => isOneOf(PROJECT_CURRENCIES, value);

/**
 * The one currency a project's amounts are in, from the two places it is
 * stored. What someone chose in Settings comes first. The wedding's own value
 * is used only when nobody has: no screen could set it before this, so on its
 * own it was almost always the default. Then euro.
 */
export function currencyOf(stored: Readonly<{ project: string | null | undefined; wedding: string | null | undefined }>): ProjectCurrency {
  if (isProjectCurrency(stored.project)) return stored.project;
  if (isProjectCurrency(stored.wedding)) return stored.wedding;
  return DEFAULT_CURRENCY;
}

/** What people call each one: "Euro" in a list, "euro" or "pounds" in a sentence. */
const NAMES: Record<ProjectCurrency, readonly [list: string, sentence: string]> = {
  EUR: ["Euro", "euro"],
  GBP: ["Pound", "pounds"],
  USD: ["US dollar", "US dollars"],
  AUD: ["Australian dollar", "Australian dollars"],
  CAD: ["Canadian dollar", "Canadian dollars"],
  NZD: ["New Zealand dollar", "New Zealand dollars"],
  CHF: ["Swiss franc", "Swiss francs"],
  SEK: ["Swedish krona", "Swedish kronor"],
};

/** The locale is pinned to the currency, never the reader's own, so the server
 *  and the browser write the same characters. */
const FORMATTERS = new Map<string, Intl.NumberFormat>();
function formatter(currency: ProjectCurrency, digits: 0 | 2): Intl.NumberFormat {
  const key = `${currency}${digits}`;
  const kept = FORMATTERS.get(key);
  if (kept) return kept;
  const made = new Intl.NumberFormat(currency === "GBP" ? "en-GB" : "en-IE", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  FORMATTERS.set(key, made);
  return made;
}

const known = (currency: string | null | undefined): ProjectCurrency => (isProjectCurrency(currency) ? currency : DEFAULT_CURRENCY);

/** "€", "£", or "US$" for a project that still holds dollars. */
export function currencySign(currency: string | null | undefined): string {
  return formatter(known(currency), 0).formatToParts(0).find((part) => part.type === "currency")!.value;
}

/** "Euro (€)", for a list. */
export const currencyLabel = (currency: ProjectCurrency): string => `${NAMES[currency][0]} (${currencySign(currency)})`;

/** "Amounts are in pounds." */
export const currencyWords = (currency: ProjectCurrency): string => NAMES[currency][1];

/**
 * Integer cents with the currency's sign: "€18,400", "£1,200.50". Whole amounts
 * drop the fraction; partial amounts keep both digits. `aligned` always keeps
 * both, for a column of figures.
 */
export function formatCents(
  cents: number,
  currency: string | null | undefined,
  { aligned = false }: { aligned?: boolean } = {},
): string {
  return formatter(known(currency), aligned || cents % 100 !== 0 ? 2 : 0)
    .format(cents / 100)
    // Intl puts U+00A0 between a letter code and its amount ("CHF 18,400");
    // normalise so copy, tests and grep all see the same plain-space sentence.
    .replace(/\u00a0/g, " ");
}

/** Whole units, the way the wedding screens show money: "€4,500" or "£4,500". */
export function formatMoney(currency: ProjectCurrency): (amount: number) => string {
  const format = formatter(currency, 0);
  return (amount) => format.format(amount).replace(/\u00a0/g, " ");
}

/**
 * The coverage-first roll-up sentence. Never a bare total: the reader
 * always sees how much of the board the number actually covers.
 */
export function budgetCoverageLine(input: {
  summedCents: number;
  costedCount: number;
  uncostedCount: number;
  budgetCents: number | null;
  currency: string | null;
}): string | null {
  const { summedCents, costedCount, uncostedCount, budgetCents, currency } = input;
  if (costedCount === 0 && budgetCents == null) return null;
  const spend = formatCents(summedCents, currency);
  const lead = budgetCents != null
    ? `${spend} of ${formatCents(budgetCents, currency)}.`
    : `${spend} recorded.`;
  const costed = `${costedCount} task${costedCount === 1 ? "" : "s"} costed`;
  const uncosted = uncostedCount > 0
    ? `, ${uncostedCount} without a price.`
    : ".";
  return `${lead} ${costed}${uncosted}`;
}
