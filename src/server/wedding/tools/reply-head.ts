import type { Metadata } from "next";
import { PAPER_LIGHT } from "@/lib/document-paper";
import { dayCard, replyCard } from "@/lib/link-card";
import { APP_ORIGIN } from "@/lib/product-urls";
import type { Couple } from "@/lib/wedding/couple";

/**
 * What stands in the head of a page behind a private link, a guest's and the
 * run sheet's: the title, the card that messages show, "not in any search", "tell nobody where you came from",
 * and the app's icons. Next writes these for its own pages; these two are
 * documents of their own.
 */

const safe = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const meta = (kind: "name" | "property", name: string, content: string | number): string => `<meta ${kind}="${name}" content="${safe(String(content))}">`;

type Picture = Readonly<{ url: string; width: number; height: number; alt: string }>;
type Card = Readonly<{ title: string; description: string; siteName?: string; type?: string; card?: string; images: readonly Picture[] }>;

export const guestHead = (couple: Couple): string => headFor(replyCard(couple));
export const dayHead = (couple: Couple): string => headFor(dayCard(couple));

/**
 * Whoever makes the little card of a link that stands in a message, by the name
 * they ask with. Apple's own says two of the others'. Only these names: "bot"
 * is in the name of a phone too, and whoever is taken for one of them by mistake
 * has an empty page on the wedding day. WhatsApp is also an app that can open
 * a page itself, so its name counts only where the maker of its cards has it.
 */
const CARD_MAKERS = /^WhatsApp\/|facebookexternalhit|TelegramBot|Slackbot|Discordbot|Twitterbot|LinkedInBot|Applebot|Googlebot|Google-PageRenderer/i;
/** What they get of a page behind a private link: its head, and nothing of what is on it. Null for everybody else. */
export const cardOnly = (request: Request, head: string): string | null =>
  CARD_MAKERS.test(request.headers.get("user-agent") ?? "") ? `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${head}\n</head>\n<body></body>\n</html>\n` : null;

function headFor(shown: Metadata): string {
  const { title, description, openGraph, twitter } = shown as Metadata & Readonly<{ title: string; description: string; openGraph: Card; twitter: Card }>;
  const picture = ({ images: [image] }: Card, kind: "name" | "property", at: string): string[] => (image ? [
    meta(kind, at, new URL(image.url, APP_ORIGIN).href), meta(kind, `${at}:width`, image.width), meta(kind, `${at}:height`, image.height), meta(kind, `${at}:alt`, image.alt),
  ] : []);
  return [
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`,
    meta("name", "theme-color", PAPER_LIGHT),
    `<title>${safe(title)}</title>`,
    meta("name", "description", description),
    meta("name", "referrer", "no-referrer"),
    meta("name", "robots", "noindex, nofollow, noarchive, nosnippet"),
    meta("property", "og:title", openGraph.title), meta("property", "og:description", openGraph.description),
    meta("property", "og:site_name", openGraph.siteName ?? "Signal Studio"), meta("property", "og:type", openGraph.type ?? "website"), ...picture(openGraph, "property", "og:image"),
    meta("name", "twitter:card", twitter.card ?? "summary_large_image"), meta("name", "twitter:title", twitter.title), meta("name", "twitter:description", twitter.description), ...picture(twitter, "name", "twitter:image"),
    `<link rel="icon" href="/favicon.ico" sizes="256x256" type="image/x-icon"><link rel="icon" href="/icon" type="image/png" sizes="32x32"><link rel="icon" href="/icon1" type="image/png" sizes="512x512"><link rel="apple-touch-icon" href="/apple-icon" type="image/png" sizes="180x180">`,
  ].join("\n");
}
