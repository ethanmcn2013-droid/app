import { notFound } from "next/navigation";
import { TourStage } from "@/components/showcase/wedding-tour/tour-stage";
import { TOUR_TOOLS, TOUR_TOTAL, type TourTool } from "@/components/showcase/wedding-tour/script";
import { isDemoMode } from "@/lib/access-mode";

/**
 * /embed/wedding-tour: the three wedding tools on the sample wedding, played
 * as one scripted walkthrough, with no sign-in and no app shell, made to be
 * framed by the landing page. It reads no account and writes nothing.
 *
 * Switched off until launch: not found unless this is a demo or review build,
 * or NEXT_PUBLIC_WEDDING_TOUR is "1".
 *
 * `?theme=light|dark`, `?autoplay=0` (wait for play), `?slow=N` (the tour's
 * own waits and pointer moves N times slower), `?rest=1` (the last picture,
 * without playing), `?hold=N` (the picture at the end of beat N, for stills),
 * `?reduced=1` (as under reduced motion), `?tool=guests|money|seating` (open
 * on that tool's first beat).
 */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Wedding tools · Signal Studio",
  robots: { index: false, follow: false },
};

const one = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

export default async function WeddingTourPage({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isDemoMode() && process.env.NEXT_PUBLIC_WEDDING_TOUR !== "1") notFound();
  const params = await searchParams ?? {};
  const asked = one(params.tool);
  const tool: TourTool = TOUR_TOOLS.includes(asked as TourTool) ? (asked as TourTool) : "guests";
  const theme = one(params.theme) === "dark" ? "dark" : "light";
  const slow = Number(one(params.slow));
  const hold = Number.parseInt(one(params.hold) ?? "", 10);
  const holdAfter = one(params.rest) === "1" ? TOUR_TOTAL : hold >= 1 && hold <= TOUR_TOTAL ? hold : null;
  return (
    <>
      {/* The v3 tokens hang off data-theme on <html>. Set before first paint; the value is one of two literals. */}
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.dataset.theme="${theme}"` }} />
      <TourStage
        tool={tool}
        autoplay={one(params.autoplay) !== "0"}
        slow={Number.isFinite(slow) && slow > 0 ? Math.min(20, Math.max(0.1, slow)) : 1}
        holdAfter={holdAfter}
        reduced={one(params.reduced) === "1"}
      />
    </>
  );
}
