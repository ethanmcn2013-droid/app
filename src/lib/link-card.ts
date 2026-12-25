import type { Metadata } from "next";
import { coupleTitle, possessive, type Couple } from "@/lib/wedding/couple";

/**
 * The preview a chat app draws when someone pastes a link we made for another
 * person: who it is from, what it is for, one line, and our picture.
 *
 * A preview travels further than its link does. It never says more than the
 * page says before anyone does anything, and never an email address, a guest's
 * name, a date or an amount. Every page that uses one stays out of search.
 */

const PICTURE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Signal Studio" };

function linkCard(title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: null },
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website", siteName: "Signal Studio", images: [PICTURE] },
    twitter: { card: "summary_large_image", title, description, images: [PICTURE] },
  };
}

/** Who invited you to what. `to` is null for a wedding nobody has named yet. */
type Invitation = Readonly<{ from: string; to: string | null }>;

/** The sentence an invitation opens with, on its page and in its email. */
export function invitationLine({ from, to }: Invitation): string {
  return to ? `${from} added you to ${to}` : `${from} invited you to help plan a wedding`;
}

/** `/invite`. Someone who has saved no name shows as their email address on the page; not here. */
export function invitationCard(invite: Invitation | null): Metadata {
  if (!invite) return linkCard("An invitation to Signal Studio", "Open it to see who it’s from.");
  const wedding = invite.to ? `help plan “${invite.to}”` : "help plan a wedding";
  return linkCard(
    invite.from.includes("@") ? `You’re invited to ${wedding}` : `${invite.from} invited you to ${wedding}`,
    "The tasks, the dates and the guests, in one place you share.",
  );
}

/** `/redeem`, and the sign-up page it sends a new person to. */
export function giftCard(venue: string | null): Metadata {
  return venue
    ? linkCard(`A gift from ${venue}`, "Signal Studio, to plan your wedding together. Open it to start.")
    : linkCard("Your Signal Studio code", "Open it to start planning your wedding.");
}

/** `/share`. */
export function boardCard(project: string | null): Metadata {
  return project
    ? linkCard(`${project}: a board shared with you`, "See the plan as it stands. No account needed.")
    : linkCard("A shared board", "A private link from someone using Signal Studio.");
}

/** `/reply`. Whose wedding it is, and never the household the link was made for. Null when the link doesn't open. */
export function replyCard(couple: Couple | null): Metadata {
  const title = couple?.called ? `${couple.called}: reply to your invitation`
    : couple?.names || couple?.host ? `Reply to ${possessive(coupleTitle(couple))} invitation`
    : "Reply to your invitation";
  return linkCard(title, "Let them know if you can make it. It takes a minute.");
}

/** `/day`. Whose wedding it is, and never who the link was made for, or when it is. */
export function dayCard(couple: Couple | null): Metadata {
  const title = couple?.called ? `${couple.called}: the day, hour by hour`
    : couple?.names || couple?.host ? `${possessive(coupleTitle(couple))} wedding day`
    : "The wedding day, hour by hour";
  return linkCard(title, "What happens when, and who to call. No account needed.");
}

/** `/i`. The number, never who it is for or what it comes to. */
export function invoiceCard(invoice: { kind: string; number: string } | null): Metadata {
  if (!invoice) return linkCard("An invoice from Signal Studio", "Open it to see the details.");
  const what = invoice.kind === "credit_note" ? "Credit note" : "Invoice";
  return linkCard(`${what} ${invoice.number} from Signal Studio`, "Open it to see the details.");
}
