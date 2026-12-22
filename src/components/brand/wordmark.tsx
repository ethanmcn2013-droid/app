import Link from "next/link";
import { PageLoadLink } from "@/components/system/page-load-link";
import { cn } from "@/lib/utils";

export function Wordmark({
  className,
  size = "md",
  href = "/",
  reload = false,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  href?: string;
  /** Load the next page in full, on the public pages: see PageLoadLink. */
  reload?: boolean;
}) {
  const Anchor = reload ? PageLoadLink : Link;
  const sizeClass =
    size === "lg"
      ? "text-2xl"
      : size === "sm"
        ? "text-base"
        : "text-lg";
  return (
    <Anchor
      href={href}
      aria-label="Signal Studio"
      className={cn(
        // Tracking matches the design system spec: -0.05em (-5%).
        // Geist 600 baseline-aligned with the dot at the baseline.
        "wordmark-hover relative inline-flex shrink-0 select-none whitespace-nowrap items-baseline font-semibold",
        sizeClass,
        className,
      )}
      style={{ letterSpacing: "-0.05em" }}
    >
      <span className="wordmark" style={{ fontWeight: 600 }}>
        signal studio
      </span>
      <span className="tasks-dot" aria-hidden />
    </Anchor>
  );
}
