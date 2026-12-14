import type { Metadata } from "next";

/**
 * The showcase: the real product, played by a script, for the marketing site
 * to frame and for films to be taken from. Public, signed out, and never
 * indexed: the marketing page that frames it is the page to find.
 *
 * It serves invented people only (the Mara & Finn guest page). No route under
 * here may read an account, a link or a database.
 */
export const metadata: Metadata = {
  title: "Timeline showcase",
  description: "Signal Timeline, shown on an invented wedding.",
  alternates: { canonical: null },
  manifest: null,
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
  openGraph: { title: "Timeline showcase", description: "Signal Timeline, shown on an invented wedding.", type: "website", images: [] },
  twitter: { card: "summary", title: "Timeline showcase", description: "Signal Timeline, shown on an invented wedding.", images: [] },
};

/*
 * A day turning is the whole page fading into itself on the next day: opacity
 * only, for as long as the script says (`--showcase-turn`). Inside a frame the
 * page never shows a scrollbar of its own; it still scrolls.
 */
const SHOWCASE_CSS =
  "::view-transition-old(root),::view-transition-new(root){animation-duration:var(--showcase-turn,400ms);animation-timing-function:cubic-bezier(0.4,0,0.6,1)}" +
  "html{scrollbar-width:none}html::-webkit-scrollbar{display:none}";
/* Without scripts there is no script to play: the page is simply there, to use. */
const NO_SCRIPT_CSS = "[data-showcase-veil]{display:none!important}[data-showcase][data-scripted]{pointer-events:auto!important}";

export default function ShowcaseLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SHOWCASE_CSS }} />
      <noscript><style dangerouslySetInnerHTML={{ __html: NO_SCRIPT_CSS }} /></noscript>
      {children}
    </>
  );
}
