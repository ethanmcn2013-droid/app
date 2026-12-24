/**
 * D6 two-gate revalidation path contracts for the Timeline module (BV-4).
 *
 * Ported from src/server/actions/revalidation-contracts.ts on the timeline
 * source (origin/main @ e9f7a9a). Every path here is a signed-in page: each is
 * refreshed with `revalidatePath(path, "layout")`.
 *
 * Kept in a separate module (no "use server", no Next.js imports) so they
 * can be imported directly in the Node.js test runner without pulling in
 * next/cache, Clerk, or Turso.
 *
 * PARITY NOTE (manifest §revalidation contracts): publish/unpublish actions
 * still write publishedAt to the shared Timeline Turso DB. The public
 * deployment at timeline.signalstudio.ie reads that DB and has its own
 * ISR window (revalidate=300). The unified app CANNOT revalidate the public
 * deployment because they are separate Next.js apps. The public page picks
 * up the change within the ISR window (~5 min) instead of instantly.
 * Document in cutover runbook + Phase 9 checks.
 */

import { WEDDING_PAGES } from "@/lib/projects/wedding-address";

/**
 * The exact set of paths syncMilestonesAction revalidates: the wedding's own
 * pages, never a public /{workspaceSlug} path.
 * Invariant: sync NEVER touches the public ISR cache (D6 two-gate).
 */
export function syncRevalidationPaths(): string[] {
  return [WEDDING_PAGES];
}

/**
 * The exact set of paths a workspace publish/unpublish revalidates in the
 * unified app. (System B, the workspace-wide `projects.publishedAt` publish
 * path this mirrors, was deleted as dead code with zero callers; this
 * contract is kept for the D6 two-gate invariant it documents and remains
 * covered by tasks-milestone-source.test.ts.)
 *
 * The public /{workspaceSlug} path is intentionally EXCLUDED here because the
 * unified app cannot revalidate the public Timeline deployment (different
 * app). The public page picks up the publishedAt DB write within its ISR
 * window.
 *
 * See PARITY NOTE above.
 */
export function publishRevalidationPaths(): string[] {
  return [WEDDING_PAGES];
}
