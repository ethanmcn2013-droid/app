"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DAY_SAMPLE, GUESTS_SAMPLE, PARTNERS as SAMPLE_PARTNERS, SAMPLE_VIEWER as SAMPLE_PERSON, SAMPLE_WEDDING } from "@/lib/wedding/suite-demo";
import { currencySign, formatMoney } from "@/lib/money";
import { coupleOf, weddingWords, type Couple } from "@/lib/wedding/couple";
import { UNNAMED_WEDDING_NAME } from "@/lib/projects/wedding-address";
import { DEFAULT_WEDDING_SETTINGS, type WeddingPartner, type WeddingSettings } from "@/lib/wedding/settings";

/**
 * Wedding tools: who is planning, and where the screens save (19 Dec 2026).
 *
 * The Guests, Money and Seating screens were drawn against one sample couple.
 * This context gives them the same for the real wedding: the people planning
 * are the Project's own members (each signs in as themselves), the couple are
 * who the wedding's name says, the day's details and reply date come from the
 * couple's settings, and `save` is set only when there is a real Project to
 * save to. Without a provider the screens show the sample, which is what demo,
 * review and the landing-page tour want.
 */

export type ViewPartner = Readonly<{ id: string; name: string; initial: string; unnamed?: true; slot: "one" | "two" }>;

export type WeddingView = Readonly<{
  sample: boolean;
  projectId: string | null;
  /** Everyone planning, by account, plus a stand-in for anyone saved details still name who has left. */
  PARTNERS: Readonly<Record<string, ViewPartner>>;
  /** The first two people in, owner first: who a job can be handed to. The second may be a helper, so never print them as the couple. */
  PARTNER_IDS: readonly string[];
  /** The person signed in. */
  SAMPLE_VIEWER: string;
  /** Each partner's other half; a partner planning alone maps to themselves. */
  OTHER: Readonly<Record<string, string>>;
  /** Who is getting married, for anything that names them. */
  couple: Couple;
  /** Over each tool's first visit: "For Aoife and Conor’s wedding", or what the wedding is called. */
  firstLine: string;
  GUESTS_SAMPLE: Readonly<{ dinnerPlaces: number | null; replyBy: string | null; linkBase: string }>;
  DAY_SAMPLE: Readonly<{ venue: string | null; place: string | null; ceremony: string | null; evening: string | null }>;
  settings: WeddingSettings;
  money: (amount: number) => string;
}>;

/** Someone the saved list still names who is no longer on the Project. Reads mid-sentence: "Recorded by …". */
export const LEFT_NAME = "someone who has left";

export function buildWeddingView(partners: readonly WeddingPartner[], viewer: string, settings: WeddingSettings, base: Readonly<{ sample: boolean; projectId: string | null; couple: Couple; linkBase: string }>, mentioned: readonly string[] = []): WeddingView {
  const firstTwo = partners.slice(0, 2);
  const map: Record<string, ViewPartner> = {};
  firstTwo.forEach((p, i) => { map[p.id] = { ...p, slot: i === 0 ? "one" : "two" }; });
  // Helpers record replies and look after households too, so every member has a name here.
  for (const p of partners.slice(2)) map[p.id] = { ...p, slot: "one" };
  if (!map[viewer]) map[viewer] = { id: viewer, name: "You", initial: "Y", unnamed: true, slot: "one" };
  for (const id of mentioned) map[id] ??= { id, name: LEFT_NAME, initial: "?", slot: "one" };
  const ids = firstTwo.map((p) => p.id);
  const other: Record<string, string> = {};
  for (const id of Object.keys(map)) other[id] = ids.find((x) => x !== id) ?? id;
  const { couple } = base;
  return {
    sample: base.sample,
    projectId: base.projectId,
    PARTNERS: map,
    PARTNER_IDS: ids.length ? ids : [viewer],
    SAMPLE_VIEWER: viewer,
    OTHER: other,
    couple,
    firstLine: couple.names ? `For ${weddingWords(couple)}` : couple.called ?? UNNAMED_WEDDING_NAME,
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
  { sample: true, projectId: null, couple: coupleOf(SAMPLE_WEDDING, null), linkBase: GUESTS_SAMPLE.linkBase },
);

const WeddingContext = createContext<WeddingView>(SAMPLE_VIEW);
export const useWedding = (): WeddingView => useContext(WeddingContext);

const NOBODY: readonly string[] = [];

export function WeddingProvider({ projectId, couple, partners, viewer, settings, linkBase, mentioned = NOBODY, children }: Readonly<{
  projectId: string; couple: Couple; partners: readonly WeddingPartner[]; viewer: string; settings: WeddingSettings; linkBase: string; children: ReactNode;
  /** Account ids the screen's saved details name; any that have left get a stand-in name. */
  mentioned?: readonly string[];
}>) {
  const value = useMemo(() => buildWeddingView(partners, viewer, settings, { sample: false, projectId, couple, linkBase }, mentioned), [partners, viewer, settings, projectId, couple, linkBase, mentioned]);
  return <WeddingContext.Provider value={value}>{children}</WeddingContext.Provider>;
}

export type Money = (amount: number) => string;

/** What the Money screens need: the couple's currency, and who is who. */
export function useMoneyView() {
  const w = useWedding();
  return useMemo(() => ({
    eur: w.money,
    PARTNERS: w.PARTNERS,
    PARTNER_IDS: w.PARTNER_IDS,
    partnerName: (id: string): string => w.PARTNERS[id]?.name ?? "Your partner",
    couple: w.couple,
    firstLine: w.firstLine,
    CURRENCY_SIGN: currencySign(w.settings.currency),
  }), [w]);
}
