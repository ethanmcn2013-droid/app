import { PageLoadLink } from "@/components/system/page-load-link";
import { SIGNAL_INDIGO, suiteMarkMetrics } from "@/lib/brand/suite-mark";
import { cn } from "@/lib/utils";

const MARK = suiteMarkMetrics(24);

/**
 * The Signal Studio logo: the ring and dot, then the name. The mark is the
 * sidebar's indigo, which holds on light and dark. The name takes the text
 * colour around it.
 */
export function Lockup({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center gap-2 whitespace-nowrap text-[17px] font-semibold leading-6 tracking-[-0.01em]",
        className,
      )}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r={MARK.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={MARK.stroke} />
        <circle cx="12" cy="12" r={MARK.dot} fill={SIGNAL_INDIGO} />
      </svg>
      Signal Studio
    </span>
  );
}

/** The logo as the way to signalstudio.ie from a page that has no sidebar. */
export function LockupLink() {
  return (
    <PageLoadLink href="/" className="-my-2.5 inline-flex shrink-0 py-2.5 text-ink">
      <Lockup />
    </PageLoadLink>
  );
}
