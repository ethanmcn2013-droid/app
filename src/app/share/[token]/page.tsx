import { cache } from "react";
import type { Metadata } from "next";
import { boardCard } from "@/lib/link-card";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { notFound } from "next/navigation";
import {
  resolveShareLink,
  shareLinkEndedAt,
  viewerIsWorkspaceMember,
} from "@/server/db/queries";
import { LinkEnded } from "./link-ended";
import { ShareBoard } from "@/components/app/share/share-board";
import { Wordmark } from "@/components/brand/wordmark";
import { PageLoadLink } from "@/components/system/page-load-link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ token: string }> };

/** Read once for the page and its preview card. A read that fails is a link that opens nothing. */
const sharedBoard = cache((token: string) => resolveShareLink(token).catch(() => null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return boardCard((await sharedBoard((await params).token))?.workspaceTitle ?? null);
}

export default async function SharePage({ params }: Props) {
  const { token } = await params;
  const data = await sharedBoard(token);
  if (!data) {
    // A link that existed and has run out says so; anything else is not found.
    const endedAt = await shareLinkEndedAt(token).catch(() => null);
    if (endedAt) return <LinkEnded endedAt={endedAt} />;
    notFound();
  }

  // Owner-preview affordance only; never rendered for ordinary recipients.
  // The check never throws for anonymous visitors.
  const viewerIsMember = await viewerIsWorkspaceMember(data.workspaceId);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-bg">
      {viewerIsMember ? (
        <div className="flex items-center justify-center gap-2 border-b border-line-soft bg-bg-sunken px-6 py-1.5 text-[12px] text-ink-soft">
          You are viewing the shared version.
          <PageLoadLink
            href={weddingUrl(
              data.workspaceId ? { id: data.workspaceId, name: data.workspaceTitle } : null,
              PRODUCT_APP_PATHS.tasks,
            )}
            className="font-medium text-ink underline underline-offset-2 hover:text-ink-soft"
          >
            Return to workspace
          </PageLoadLink>
        </div>
      ) : null}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line-soft px-6 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Wordmark size="md" reload />
          <span className="text-[11.5px] text-ink-quiet">›</span>
          <div className="text-[12px] font-medium text-ink-soft">
            {data.workspaceCrumb} · {data.workspaceTitle}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-sunken px-2.5 py-1 text-[11px] font-medium text-ink-soft">
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Read-only · Shared link
          </span>
          {!viewerIsMember ? (
            <PageLoadLink
              href={PRODUCT_APP_PATHS.tasks}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-[12px] font-medium text-white transition-transform hover:-translate-y-px"
            >
              Make this yours
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </PageLoadLink>
          ) : null}
        </div>
      </header>
      <main className="min-h-0 flex-1">
        <ShareBoard columns={data.columns} tasks={data.tasks} />
      </main>
      <footer className="flex items-center justify-between border-t border-line-soft px-6 py-2.5">
        <span className="font-mono text-[10.5px] tracking-[0.02em] text-ink-faint">
          Shared from {data.workspaceTitle}
        </span>
        <span className="font-mono text-[10.5px] tracking-[0.02em] text-ink-faint">
          A Signal Studio product
        </span>
      </footer>
    </div>
  );
}
