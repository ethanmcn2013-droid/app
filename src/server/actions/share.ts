"use server";

import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/server/db";
import { shareLinks, users, workspaces } from "@/server/db/schema";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth";
import {
  authorizeProjectCandidate,
  authorizeStoredProject,
  type ProjectCapabilityKey,
} from "@/server/actions/project-authz";

/**
 * The Project this action acts on: the one on the caller's screen, proved
 * against live membership (ADR 0001 §9). It is never read from a cookie. A
 * cookie follows whichever tab moved last, so it can name another Project than
 * the board being shared, and the caller may well belong to both.
 */
async function provedProject(
  candidate: string | null | undefined,
  capability: ProjectCapabilityKey = "createOrEditTasks",
): Promise<string | null> {
  if (!candidate) return null;
  const grant = await authorizeProjectCandidate({
    candidateProjectId: candidate,
    capability,
  });
  return grant.ok ? grant.projectId : null;
}

/** One neutral message for every refusal (ADR 0001 §4). */
const PROJECT_UNAVAILABLE = "We can’t tell which project this is. Reload the page, then try again.";

import { sendEmail, shareLinkEmailHtml } from "@/server/email";
import { isDemoMode } from "@/lib/access-mode";
import { DEMO_SHARE_TOKEN } from "@/server/demo/tasks-demo";
import { revokeTaskShareByIdWith } from "@/server/projects/recovery";
import {
  generateSharePublicId,
  generateShareSecret,
  hashShareToken,
  isResolvableShareToken,
} from "@/server/share-token";

export type ShareView = "board" | "list" | "timeline" | "calendar";
export type ShareMode = "view" | "comment" | "edit";

export type ShareLinkSummary = {
  /**
   * E08.06: the NON-SECRET row id (`share_links.token`), not the guest's
   * secret. Safe to render, safe to log, and it is what `revokeShareLinkAction`
   * takes. It cannot be turned back into a working URL — that is the point.
   * Rows the 0027 backfill has not moved yet still carry their old secret
   * here, which is exactly the exposure the backfill closes.
   */
  token: string;
  view: ShareView;
  mode: ShareMode;
  label: string | null;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
};

/**
 * Mint a fresh share link for the named Project. `expiresInDays` null means no
 * expiry; `label` is for the manage UI.
 *
 * E08.06 / R-033. Two values are minted and they are not interchangeable.
 * The **secret** is 256 bits, is returned to the caller so it can be put in
 * the URL, and is never stored — only its sha256 goes to the database, under
 * a unique index. The **public id** is stored in `share_links.token` (still
 * the primary key) so the manage list and the visit log keep a stable
 * handle that discloses nothing.
 *
 * The consequence, stated because it is a real product change and not a
 * detail: a share link's URL can no longer be recovered after it is minted.
 * The manage popover can label and revoke a link, but "copy this link
 * again" is gone. That is what storing a hash costs, and it is the correct
 * trade for a bearer token handed to a stranger.
 *
 * D-020: every link is saved as 'view'. The 'comment' and 'edit' values have
 * no enforced write path, so no caller can ask for them and the dialog does
 * not offer them. Someone who should make changes is invited instead.
 * They remain in the schema type for future guarded write work; this clamp
 * stays until a dedicated write-capability guard exists.
 */
export async function createShareLinkAction(input: {
  /** The Project on screen. Required: without it, nothing is shared. */
  projectId: string | null;
  view: ShareView;
  expiresInDays?: number | null;
  label?: string;
}): Promise<{ ok: true; token: string } | { ok: false; message: string }> {
  if (isDemoMode()) return { ok: true, token: DEMO_SHARE_TOKEN };
  // The resolved id is written into the link row and becomes what the public
  // page serves, so it is the destination rather than a filter: a wrong
  // Project here publishes the wrong Project.
  const ws = await provedProject(input.projectId);
  if (!ws) return { ok: false, message: PROJECT_UNAVAILABLE };
  const secret = generateShareSecret();
  const expiresAt =
    input.expiresInDays != null
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;
  // D-020: clamp mode to 'view' — comment/edit have no enforced write path.
  const mode: ShareMode = "view";
  await db.insert(shareLinks).values({
    token: generateSharePublicId(),
    tokenHash: hashShareToken(secret),
    tokenScheme: "sha256",
    workspaceId: ws,
    view: input.view,
    mode,
    label: input.label ?? null,
    expiresAt,
  });
  // The secret leaves this function once, for the URL. It is not readable
  // back out of the database afterwards, by us or by anyone else.
  return { ok: true, token: secret };
}

/** List the named Project's share links, newest first, for the manage list.
 *  Null when the Project can't be proved, which is not the same as no links. */
export async function listShareLinksAction(projectId: string | null): Promise<ShareLinkSummary[] | null> {
  if (isDemoMode()) {
    return [
      {
        token: DEMO_SHARE_TOKEN,
        view: "board",
        mode: "view",
        label: "Review link",
        createdAt: "2026-07-15T09:00:00.000Z",
        expiresAt: null,
        revokedAt: null,
      },
    ];
  }
  const ws = await provedProject(projectId, "open");
  if (!ws) return null;
  const rows = await db
    .select()
    .from(shareLinks)
    .where(eq(shareLinks.workspaceId, ws))
    .orderBy(desc(shareLinks.createdAt))
    .limit(20);
  return rows.map((r) => ({
    token: r.token,
    view: r.view,
    mode: r.mode,
    label: r.label,
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt?.toISOString() ?? null,
    revokedAt: r.revokedAt?.toISOString() ?? null,
  }));
}

/** Soft-revoke a link. Future visitors see a 404. Visits already
 *  in flight stay open until they close their tab. Scoped to the
 *  caller's active workspace so a link owned by another tenant
 *  can't be revoked through this surface.
 *
 *  E08.06: `token` is the NON-SECRET row id from `listShareLinksAction`.
 *  Revocation deliberately does not require the secret — an owner who has
 *  lost the URL must still be able to kill the link, and requiring the
 *  credential to revoke the credential is how tokens outlive their welcome. */
export async function revokeShareLinkAction(token: string): Promise<{ ok: boolean }> {
  if (!/^[A-Za-z0-9_-]{8,256}$/.test(token)) return { ok: false };
  if (isDemoMode()) return { ok: true };
  const me = await getCurrentUser();

  // Same object-owned member population, now re-proved in the transaction.
  // Revocation is a negative operation independent of task-edit entitlement.
  if (!(await revokeTaskShareByIdWith(db, me, token))) return { ok: false };
  revalidatePath("/app", "layout");
  revalidatePath(`/share/${encodeURIComponent(token)}`);
  return { ok: true };
}

/** Email a magic link to a recipient. The owner provides a "from
 *  name" (their Clerk display name) and an optional personal note;
 *  Resend ships it. Workspace name resolves from `workspaces.name`. */
export async function emailShareLinkAction(input: {
  token: string;
  recipientEmail: string;
}): Promise<{ ok: boolean; error?: string }> {
  const trimmed = input.recipientEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
    return { ok: false, error: "invalid-email" };
  }
  if (isDemoMode()) return { ok: true };

  // E08.06 / R-033. `input.token` is the guest SECRET the owner just minted,
  // because that is what has to go in the emailed URL. It is resolved the
  // same way the public route resolves it — hashed, matched under the unique
  // index, with the legacy branch for rows the 0027 backfill has not moved —
  // so no code path anywhere compares a stored value to a raw secret.
  if (!isResolvableShareToken(input.token)) {
    return { ok: false, error: "link-not-found" };
  }
  const [link] = await db
    .select()
    .from(shareLinks)
    .where(
      or(
        eq(shareLinks.tokenHash, hashShareToken(input.token)),
        and(
          eq(shareLinks.token, input.token),
          eq(shareLinks.tokenScheme, "plaintext"),
        ),
      ),
    );
  if (!link || link.revokedAt) {
    return { ok: false, error: "link-not-found" };
  }

  const me = await getCurrentUser();

  // Ownership scope: the link was looked up by token alone. Without this, any
  // authenticated user holding any valid token could send a branded email of
  // someone else's link to an arbitrary recipient. The check is the same; what
  // it compares against changed. It used to be the ambient cookie, so an owner
  // whose active Project had moved on was refused their own link. The link's
  // stored Project is proved instead (ADR 0001 §9). Same opaque error either
  // way, so existence is never revealed.
  if (!link.workspaceId) {
    return { ok: false, error: "link-not-found" };
  }
  const grant = await authorizeStoredProject({
    storedProjectId: link.workspaceId,
    capability: "createOrEditTasks",
    actorUserId: me,
  });
  if (!grant.ok) {
    return { ok: false, error: "link-not-found" };
  }
  const ws = grant.projectId;

  const [meRow] = await db
    // M7: fetch handle + email so the share email never reads "Someone".
    .select({ name: users.name, handle: users.handle, email: users.email })
    .from(users)
    .where(eq(users.id, me));
  const [wsRow] = await db
    .select({ name: workspaces.name })
    .from(workspaces)
    .where(eq(workspaces.id, ws));

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";
  const url = `${baseUrl}/share/${input.token}`;

  // M7: resolve sender display name, name → handle → email-prefix → fallback.
  const senderName =
    meRow?.name?.trim() ||
    meRow?.handle?.trim() ||
    (meRow?.email ? meRow.email.split("@")[0] : null) ||
    "A teammate";

  const result = await sendEmail({
    to: trimmed,
    subject: `${senderName} shared "${wsRow?.name ?? "a workspace"}" with you on Tasks`,
    html: shareLinkEmailHtml(
      wsRow?.name ?? "a workspace",
      url,
      senderName,
    ),
  });

  return result.ok ? { ok: true } : { ok: false, error: result.error };
}
