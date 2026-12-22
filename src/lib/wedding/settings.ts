/**
 * Wedding tools: the couple's settings, client-safe (19 Dec 2026).
 * Money is integer cents in the wedding's currency; Ireland and the UK
 * are the main targets, so a wedding is in euro or pound.
 */

export type WeddingCurrency = "EUR" | "GBP";

export type WeddingSettings = Readonly<{
  currency: WeddingCurrency;
  /** Off by default: dietary needs are always asked, meal choices only when switched on. */
  mealsOn: boolean;
  dinnerPlaces: number | null;
  replyBy: string | null;
  venue: string | null;
  place: string | null;
  ceremonyTime: string | null;
  eveningTime: string | null;
  budgetCents: number | null;
}>;

export type WeddingSettingsPatch = Partial<WeddingSettings>;

export const DEFAULT_WEDDING_SETTINGS: WeddingSettings = {
  currency: "EUR",
  mealsOn: false,
  dinnerPlaces: null,
  replyBy: null,
  venue: null,
  place: null,
  ceremonyTime: null,
  eveningTime: null,
  budgetCents: null,
};

/** `unnamed` marks a person who has saved no name, so `name` is a stand-in and never goes to a guest. */
export type WeddingPartner = Readonly<{ id: string; name: string; initial: string; unnamed?: true }>;

const FORMATS: Record<WeddingCurrency, Intl.NumberFormat> = {
  EUR: new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }),
  GBP: new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }),
};

/** Whole units, the way the screens show money: "€4,500" or "£4,500". */
export const formatMoney = (currency: WeddingCurrency) => (amount: number): string => FORMATS[currency].format(amount);
export const currencySymbol = (currency: WeddingCurrency): string => (currency === "GBP" ? "£" : "€");
