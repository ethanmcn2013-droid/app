import { notFound } from "next/navigation";
import { isDemoMode } from "@/lib/access-mode";
import { CrashDeadEnd } from "@/components/system/crash-dead-end";

export const metadata = { title: "Stopped · Signal Studio", robots: { index: false, follow: false } };

/**
 * Demo and review only: the crash page as global-error draws it, for review.
 * The root layout cannot be made to fail on request, so this shows the same
 * component without its own html and body.
 */
export default function ReviewCrash() {
  if (!isDemoMode()) notFound();
  return <CrashDeadEnd reference="7K2-QFA" />;
}
