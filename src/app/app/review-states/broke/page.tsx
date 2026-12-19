import { notFound } from "next/navigation";
import { isDemoMode } from "@/lib/access-mode";

export const dynamic = "force-dynamic";

/**
 * Demo and review only: throws, so the real /app error boundary can be seen
 * and captured. Not found anywhere else.
 */
export default function ReviewBroke() {
  if (!isDemoMode()) notFound();
  throw new Error("Review: a deliberate failure to show the error boundary");
}
