import "server-only";

/**
 * The gate every print route shares.
 *
 * A print route is where a wrong-Project artefact leaves the building: a PDF
 * handed to a client, a board pinned to a wall. It is the one surface where the
 * mistake is not recoverable by clicking back. So a page prints the Project its
 * address names, with membership proved before any task is read, and never the
 * last one opened. The address is also what gets bookmarked, mailed and opened
 * again months later, and it still produces the same artefact then.
 *
 * ── An empty board and a refused one are different artefacts ───────────────
 *
 * An authorized Project with no tasks prints an empty board: correct, and
 * useful. An unauthorized or unknown Project must print a **refusal**, never an
 * empty board: a blank artefact is indistinguishable from a real one that
 * happens to have nothing in it, and it carries the workspace name and the
 * generated date as if it were evidence. "You may not read this" and "there is
 * nothing here" must not produce the same page.
 */

import { redirect } from "next/navigation";
import { isFirstRun } from "@/server/db/queries";
import { firstRunSetupPath } from "@/server/projects/first-run-setup";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import type { ProjectId } from "@/lib/projects/project-ref";

export type PrintProjectGate =
  | Readonly<{ kind: "ready"; workspaceId: ProjectId; name: string }>
  | Readonly<{ kind: "refused" }>;

/** Prove the Project one print route names. `page` is the route's own path. */
export async function gatePrintProject(page: string, props: WeddingPageProps): Promise<PrintProjectGate> {
  const project = await openWedding({ page, ...props });
  if (!project) return { kind: "refused" };

  // An uninitialized Project must pick a starter before any view, including
  // print, is meaningful. Outside any try/catch: `redirect` throws Next's
  // control-flow exception.
  if (await isFirstRun(project.workspaceId)) {
    redirect(await firstRunSetupPath(project.project));
  }

  return { kind: "ready", workspaceId: project.workspaceId, name: project.project.name };
}

/**
 * The refusal artefact. Deliberately plain, deliberately not a board: someone
 * holding this page must be able to tell at a glance that nothing was printed,
 * rather than believing they are looking at an empty project.
 */
export function PrintRefusal() {
  return (
    <div className="print-view">
      {/* The same doc-header every print artefact carries, so the refusal is
          unmistakably a page from this app — but with no workspace name and
          no generated date, because naming either would be asserting
          something that was never authorized. */}
      <div className="print-doc-header">
        <span className="print-doc-workspace">Nothing to print</span>
      </div>
      <p style={{ maxWidth: "42ch", fontSize: "0.875rem", lineHeight: 1.6 }}>
        This link does not name a project you can open. It may have been
        deleted, or the link is stale.
      </p>
    </div>
  );
}
