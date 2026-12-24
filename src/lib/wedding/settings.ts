/**
 * Wedding tools: the couple's settings, client-safe (19 Dec 2026).
 * Money is integer cents in the project's one currency, the same one Tasks
 * uses (`currencyOf` in `@/lib/money`).
 */

import { DEFAULT_CURRENCY, type ProjectCurrency } from "@/lib/money";

export type WeddingSettings = Readonly<{
  currency: ProjectCurrency;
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

/** The currency is not here: it is chosen in Settings, for Tasks as well (`setProjectCurrencyAction`). */
export type WeddingSettingsPatch = Partial<Omit<WeddingSettings, "currency">>;

export const DEFAULT_WEDDING_SETTINGS: WeddingSettings = {
  currency: DEFAULT_CURRENCY,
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
