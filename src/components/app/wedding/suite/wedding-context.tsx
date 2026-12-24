"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DAY_SAMPLE, GUESTS_SAMPLE, PARTNERS as SAMPLE_PARTNERS, SAMPLE_VIEWER as SAMPLE_PERSON } from "@/lib/wedding/suite-demo";
import { currencySign, formatMoney } from "@/lib/money";
import { DEFAULT_WEDDING_SETTINGS, type WeddingPartner, type WeddingSettings } from "@/lib/wedding/settings";

/**
 * Wedding tools: who is planning, and where the screens save (19 Dec 2026).
 *
 * The Guests, Money and Seating screens were drawn against one sample couple.
 * This context gives them the same names for the real wedding: the partners
 * are the Project's own members (each signs in as themselves), the day's
 * details and reply date come from the couple's settings, and `save` is set
 * only when there is a real Project to save to. Without a provider the
 * screens show the sample, which is what demo, review and the landing-page
 * tour want.
 */

export type ViewPartner = Readonly<{ id: string; name: string; initial: string; unnamed?: true; slot: "one" | "two" }>;

export type WeddingView = Readonly<{
  sample: boolean;
  projectId: string | null;
  /** Everyone planning, the couple first, plus a stand-in for anyone saved details still name who has left. */
  PARTNERS: Readonly<Record<string, ViewPartner>>;
  /** The couple: at most two people, owner first. */
  PARTNER_IDS: readonly string[];
  /** The person signed in. */
  SAMPLE_VIEWER: string;
  /** Each partner's other half; a partner planning alone maps to themselves. */
  OTHER: Readonly<Record<string, string>>;
  COUPLE: string;
  GUESTS_SAMPLE: Readonly<{ dinnerPlaces: number | null; replyBy: string | null; linkBase: string }>;
  DAY_SAMPLE: Readonly<{ venue: string | null; place: string | null; ceremony: string | null; evening: string | null }>;
  settings: WeddingSettings;
  money: (amount: number) => string;
}>;

/** Someone the saved list still names who is no longer on the Project. Reads mid-sentence: "Recorded by …". */
export const LEFT_NAME = "someone who has left";

export function buildWeddingView(partners: readonly WeddingPartner[], viewer: string, settings: WeddingSettings, base: Readonly<{ sample: boolean; projectId: string | null; linkBase: string }>, mentioned: readonly string[] = []): WeddingView {
  const couple = partners.slice(0, 2);
  const map: Record<string, ViewPartner> = {};
  couple.forEach((p, i) => { map[p.id] = { ...p, slot: i === 0 ? "one" : "two" }; });
  // Helpers record replies and look after households too, so every member has a name here.
  for (const p of partners.slice(2)) map[p.id] = { ...p, slot: "one" };
  if (!map[viewer]) map[viewer] = { id: viewer, name: "You", initial: "Y", slot: "one" };
  for (const id of mentioned) map[id] ??= { id, name: LEFT_NAME, initial: "?", slot: "one" };
  const ids = couple.map((p) => p.id);
  const other: Record<string, string> = {};
  for (const id of Object.keys(map)) other[id] = ids.find((x) => x !== id) ?? id;
  return {
    sample: base.sample,
    projectId: base.projectId,
    PARTNERS: map,
    PARTNER_IDS: ids.length ? ids : [viewer],
    SAMPLE_VIEWER: viewer,
    OTHER: other,
    COUPLE: (ids.length ? ids : [viewer]).map((id) => map[id]!.name).join(" and "),
    GUESTS_SAMPLE: { dinnerPlaces: settings.dinnerPlaces, replyBy: settings.replyBy, linkBase: base.linkBase },
    DAY_SAMPLE: { venue: settings.venue, place: settings.place, ceremony: settings.ceremonyTime, evening: settings.eveningTime },
    settings,
    money: formatMoney(settings.currency),
  };
}

const SAMPLE_VIEW: WeddingView = buildWeddingView(
  Object.values(SAMPLE_PARTNERS),
  SAMPLE_PERSON,
  { ...DEFAULT_WEDDING_SETTINGS, mealsOn: true, dinnerPlaces: GUESTS_SAMPLE.dinnerPlaces, replyBy: GUESTS_SAMPLE.replyBy, venue: DAY_SAMPLE.venue, place: DAY_SAMPLE.place, ceremonyTime: DAY_SAMPLE.ceremony, eveningTime: DAY_SAMPLE.evening, budgetCents: 2_450_000 },
  { sample: true, projectId: null, linkBase: GUESTS_SAMPLE.linkBase },
);

const WeddingContext = createContext<WeddingView>(SAMPLE_VIEW);
export const useWedding = (): WeddingView => useContext(WeddingContext);

const NOBODY: readonly string[] = [];

export function WeddingProvider({ projectId, partners, viewer, settings, linkBase, mentioned = NOBODY, children }: Readonly<{
  projectId: string; partners: readonly WeddingPartner[]; viewer: string; settings: WeddingSettings; linkBase: string; children: ReactNode;
  /** Account ids the screen's saved details name; any that have left get a stand-in name. */
  mentioned?: readonly string[];
}>) {
  const value = useMemo(() => buildWeddingView(partners, viewer, settings, { sample: false, projectId, linkBase }, mentioned), [partners, viewer, settings, projectId, linkBase, mentioned]);
  return <WeddingContext.Provider value={value}>{children}</WeddingContext.Provider>;
}

export type Money = (amount: number) => string;

/** What the Money screens need: the couple's currency and names. */
export function useMoneyView() {
  const w = useWedding();
  return useMemo(() => ({
    eur: w.money,
    PARTNERS: w.PARTNERS,
    PARTNER_IDS: w.PARTNER_IDS,
    partnerName: (id: string): string => w.PARTNERS[id]?.name ?? "Your partner",
    COUPLE: w.COUPLE,
    CURRENCY_SIGN: currencySign(w.settings.currency),
  }), [w]);
}

/**
 * The couple's two first names for Seating's copies and signs. The sample
 * reads them from the Project name; a real wedding uses its partners.
 */
export function useCoupleNames(projectName: string): [string, string] {
  const w = useWedding();
  if (w.sample) {
    const parts = projectName.replace(/\b(wedding|the)\b/gi, "").split(/\s*(?:&|\band\b|\+)\s*/i).map((part) => part.trim()).filter(Boolean);
    return parts.length === 2 ? [parts[0]!, parts[1]!] : ["Mara", "Finn"];
  }
  const [one, two] = w.PARTNER_IDS.map((id) => w.PARTNERS[id]?.name ?? "");
  return [one || "You", two || "your partner"];
}
