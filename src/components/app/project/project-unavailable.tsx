import Link from "next/link";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { BARE_HOME } from "@/lib/projects/wedding-address";

/**
 * Missing, forbidden, deleted and mistyped: one neutral answer, on every page.
 * Someone who names a wedding they can't open learns nothing about whether it
 * exists (ADR 0001 §4). The sidebar names none either, and its links and this
 * one go to the last wedding they chose.
 */
export function ProjectUnavailable() {
  return (
    <main id="app-main-content" tabIndex={-1} className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-3 px-8 text-center outline-none">
      <ActiveProjectRouteSync project={null} />
      <h1 className="text-[16px] font-semibold text-ink">Project unavailable</h1>
      <p className="max-w-[34ch] text-[13px] text-ink-soft">
        This project may have been deleted, or the link is stale.
      </p>
      <Link
        href={BARE_HOME}
        className="mt-2 inline-flex min-h-[44px] items-center text-[12.5px] text-ink-quiet underline underline-offset-2 transition-colors hover:text-ink-soft"
      >
        Go to Home
      </Link>
    </main>
  );
}
