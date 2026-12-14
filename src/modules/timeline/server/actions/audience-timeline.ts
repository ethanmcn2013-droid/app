"use server";
import { getOwnerAudiencePublications } from '../audience-timeline';
import { getEffectiveNodesForWorkspace } from '../db/timeline-queries';


import { revalidatePath } from "next/cache";
import { requireUser } from "@/modules/timeline/server/auth";
import { getWorkspace } from "@/modules/timeline/server/db/timeline-queries";
import {
  checkRateLimit,
  getClientIp,
  isRedisConfigured,
} from "@/modules/timeline/lib/rate-limit";
import {
  audienceTimelineEnabled,
  connectSuiteWorkspace,
  setShareLinkEnd,
  unpublishAudiencePublication,
} from "@/modules/timeline/server/audience-timeline";
import { TIMELINE_PUBLIC_ORIGIN } from "@/lib/product-urls";
import { getCurrentTasksWorkspaceContext } from "@/modules/timeline/server/sync/tasks-workspace-context";
import { proveTasksProjectOwnership } from "@/modules/timeline/lib/tasks-project-ownership";
import { withFreshAudienceMutationAuthority } from "@/modules/timeline/server/audience-authority";
import { isDemoMode } from "@/lib/access-mode";
import type { SharedPageAfterSave, SharedPageDifference, SharedPageState } from "@/modules/timeline/server/shared-page";

export type AudienceActionState = Readonly<{
  status: "idle" | "success" | "error";
  message?: string;
  shareUrl?: string;
  publicationId?: string;
}>;

function demoReadOnlyState(formData: FormData): AudienceActionState | null {
  if (!isDemoMode()) return null;
  const rawPublicationId = formData.get("publicationId");
  return {
    status: "error",
    message:
      "Demo mode is read-only. The publication and its controls are review fixtures.",
    ...(typeof rawPublicationId === "string" && rawPublicationId
      ? { publicationId: rawPublicationId }
      : {}),
  };
}

function requiredText(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new TypeError(`${name} is required and must be no longer than ${max} characters`);
  }
  return value.trim();
}

function optionalText(formData: FormData, name: string, max: number): string | null {
  const value = formData.get(name);
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > max) {
    throw new TypeError(`${name} must be no longer than ${max} characters`);
  }
  return value.trim() || null;
}

function optionalCalendarDate(formData: FormData, name: string): string | null {
  const value = optionalText(formData, name, 10);
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError(`${name} must be a calendar date`);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new TypeError(`${name} must be a real calendar date`);
  }
  return value;
}

// The expiry travels as a calendar date; the server converts it to an
// instant at the PUBLICATION's own midnight (endOfCalendarDayInZone), so a
// Dublin link never outlives its printed date into the next morning.

async function ownerWorkspace(formData: FormData) {
  const userId = await requireUser();
  const workspaceSlug = requiredText(formData, "workspaceSlug", 120);
  const workspace = await getWorkspace(workspaceSlug);
  if (!workspace || workspace.ownerUserId !== userId) throw new TypeError("Workspace not found");
  return { userId, workspace };
}

async function allowWrite(action: string, perMinute = 12): Promise<void> {
  // Audience mutations are authenticated and ownership-scoped. Keep the
  // distributed limiter optional so first-party sharing remains available on
  // deployments that have not provisioned Upstash; a partial configuration
  // still enters checkRateLimit() and fails closed.
  if (!isRedisConfigured()) {
    return;
  }
  const result = await checkRateLimit(action, await getClientIp(), perMinute, 60);
  if (!result.allowed) {
    throw new TypeError(
      result.reason !== "quota"
        ? "Sharing is temporarily unavailable. Try again shortly."
        : "Too many changes at once. Wait a minute and try again.",
    );
  }
}

function errorState(error: unknown): AudienceActionState {
  return {
    status: "error",
    message: error instanceof TypeError ? error.message : "That change could not be saved. Try again.",
  };
}

function shareUrl(rawToken: string): string {
  const base = (
    process.env.NEXT_PUBLIC_TIMELINE_SITE_URL ?? TIMELINE_PUBLIC_ORIGIN
  ).replace(/\/$/, "");
  return `${base}/s/${rawToken}`;
}

export async function connectSuiteWorkspaceAction(
  _previous: AudienceActionState,
  formData: FormData,
): Promise<AudienceActionState> {
  const demoState = demoReadOnlyState(formData);
  if (demoState) return demoState;
  try {
    await allowWrite("audience-connect-workspace");
    const { userId, workspace } = await ownerWorkspace(formData);
    const suiteWorkspaceId = requiredText(formData, "suiteWorkspaceId", 120);
    if (
      workspace.suiteWorkspaceId &&
      workspace.suiteWorkspaceId !== suiteWorkspaceId
    ) {
      throw new TypeError(
        "This Timeline workspace is already connected. Use a reviewed migration to change its canonical identity.",
      );
    }
    const membership = await getCurrentTasksWorkspaceContext(
      userId,
      suiteWorkspaceId,
    );
    if (membership.kind !== "member") {
      throw new TypeError(
        "Timeline could not confirm your current membership in that Signal Tasks workspace.",
      );
    }

    // ── OWNERSHIP, NOT MEMBERSHIP ──────────────────────────────────────
    // This is the third way to write a Project↔Timeline binding, alongside
    // the resolver's provision and adopt paths, and it is the most exposed:
    // a Server Action is addressable by any authenticated user whatever the
    // UI renders. It proved membership and stopped, with `ownerClerkId` read
    // and unused two lines above.
    //
    // An ordinary member of somebody else's Project — no promotion needed —
    // could therefore bind their OWN Timeline to it. Two consequences, and
    // the second is worse than the first:
    //
    //   1. It consumes `uq_workspaces_suite_workspace_id` for that Project,
    //      so the Project's real owner hits a unique-index violation on their
    //      first visit and is locked out permanently.
    //   2. `syncMilestonesAction` then resolves that Project as the canonical
    //      source for a Timeline the member owns, and pulls the owner's
    //      milestone titles into it — publishable by the member on a public
    //      bearer link. Plan §6.6 gives members no publish capability; this
    //      routed around it entirely.
    //
    // Connecting a Project to a Timeline is the Project owner's act. The check
    // and the proof are one statement: `connectSuiteWorkspace` re-checks the
    // token it is handed, so this caller's gate is defence in depth rather than
    // the only thing standing between a member and the write.
    const ownership = proveTasksProjectOwnership(
      userId,
      suiteWorkspaceId,
      membership,
    );
    if (!ownership) {
      throw new TypeError(
        "Only the owner of that Signal Tasks project can connect it to a Timeline.",
      );
    }

    const updated = await connectSuiteWorkspace(
      workspace.slug,
      userId,
      suiteWorkspaceId,
      ownership,
    );
    if (!updated) throw new TypeError("Workspace not found");
    revalidatePath("/app/timeline", "layout");
    return { status: "success", message: "Connected." };
  } catch (error) {
    return errorState(error);
  }
}

/** The last day the page's links work, or no end. It can keep a link alive, so it passes the same gate as making one. */
export async function setShareLinkEndAction(
  _previous: AudienceActionState,
  formData: FormData,
): Promise<AudienceActionState> {
  const demoState = demoReadOnlyState(formData);
  if (demoState) return demoState;
  try {
    await allowWrite("audience-link-end");
    const { userId, workspace } = await ownerWorkspace(formData);
    const publicationId = requiredText(formData, "publicationId", 80);
    const endsOn = optionalCalendarDate(formData, "endsOn");
    await withFreshAudienceMutationAuthority(userId, workspace, async () =>
      setShareLinkEnd(publicationId, workspace.slug, endsOn),
    );
    revalidatePath("/app/timeline", "layout");
    return {
      status: "success",
      message: endsOn ? "Saved. The link stops working after that day." : "Saved. The link has no end date.",
      publicationId,
    };
  } catch (error) {
    return errorState(error);
  }
}

export async function unpublishAudiencePublicationAction(
  _previous: AudienceActionState,
  formData: FormData,
): Promise<AudienceActionState> {
  const demoState = demoReadOnlyState(formData);
  if (demoState) return demoState;
  try {
    const { workspace } = await ownerWorkspace(formData);
    const publicationId = requiredText(formData, "publicationId", 80);
    await unpublishAudiencePublication(publicationId, workspace.slug);
    revalidatePath("/app/timeline", "layout");
    return {
      status: "success",
      message: "Timeline unpublished and every active link revoked.",
      publicationId,
    };
  } catch (error) {
    return errorState(error);
  }
}

/** Explicit owner entry; private project settings do not create or publish a shared page. */
export async function saveMaster3SettingsAction(_previous: {saved?: boolean; error?: string}, formData: FormData): Promise<{saved?: boolean; error?: string}> {
 try {
  if(isDemoMode()) return {error:'Demo mode is read-only.'};
  const {userId,workspace}=await ownerWorkspace(formData);
  await allowWrite('timeline-presentation');
  const [{master3Settings},{master3SettingsFromForm}]=await Promise.all([import('../master3-settings'),import('../../lib/master3-settings-form')]);
  await withFreshAudienceMutationAuthority(userId,workspace,async()=>{
  const publicationId=optionalText(formData,'publicationId',80);
  if(publicationId){
   const publication=(await getOwnerAudiencePublications(workspace.slug)).find(p=>p.id===publicationId);
   if(!publication)throw new TypeError('Timeline not found');
   await master3Settings.savePublication(userId,workspace.slug,publicationId,master3SettingsFromForm(formData,publication.items.map(item=>item.publicId)));
  } else {
   const projectSlug=requiredText(formData,'projectSlug',120);
   const nodes=(await getEffectiveNodesForWorkspace(workspace.slug)).filter(node=>node.projectSlug===projectSlug&&!node.hidden);
   await master3Settings.saveProject(userId,workspace.slug,projectSlug,master3SettingsFromForm(formData,nodes.map(node=>node.id)));
  }
  });
  revalidatePath('/app/timeline','layout');
  return {saved:true};
 }catch(error){return {error:error instanceof TypeError?error.message:'Those settings could not be saved. Try again.'};}
}

/** Purpose-specific owner patch; the latest public settings are read inside its write transaction. */
export async function saveMaster3ReferralAction(_previous:{saved?:boolean;error?:string},formData:FormData):Promise<{saved?:boolean;error?:string}>{
 try{
  if(isDemoMode())return {error:'Demo mode is read-only.'};
  const {userId,workspace}=await ownerWorkspace(formData);
  await allowWrite('timeline-presentation');
  const publicationId=requiredText(formData,'publicationId',80),raw=formData.get('referral');
  if(raw!=='true'&&raw!=='false')throw new TypeError('Invalid referral preference');
  const {master3Settings}=await import('../master3-settings');
  await withFreshAudienceMutationAuthority(userId,workspace,()=>master3Settings.setPublicationReferral(userId,workspace.slug,publicationId,raw==='true'));
  revalidatePath('/app/timeline','layout');
  return {saved:true};
 }catch(error){return {error:error instanceof TypeError?error.message:'Those settings could not be saved. Try again.'};}
}

// ── The shared page ─────────────────────────────────────────────────────────
// Plain calls, not forms: the Timeline's own switch, share sheet and toasts
// use these. A link is only ever a return value. It is never in a page.

type Refused = Readonly<{ error: string }>;

const SHARED_PAGE_READ_ONLY = "Demo mode is read-only.";

/** The signed-in owner's plan, or a refusal that does not say which part was wrong. */
async function ownedPlan(workspaceSlug: string, projectSlug: string) {
  const userId = await requireUser();
  const valid = [workspaceSlug, projectSlug].every((slug) => typeof slug === "string" && slug.length > 0 && slug.length <= 120);
  const workspace = valid ? await getWorkspace(workspaceSlug) : null;
  if (!workspace || workspace.ownerUserId !== userId) {
    throw new TypeError("Something went wrong. Reload the page and try again.");
  }
  return { userId, workspace, plan: { workspaceSlug: workspace.slug, projectSlug } };
}

const refused = (error: unknown): Refused => ({ error: errorState(error).message! });

function revalidateSharedPage(projectSlug: string): void {
  revalidatePath(`/app/timeline/${projectSlug}`);
}

export type SetDateVisibilityResult = Readonly<{ ok: true; visible: boolean; state: SharedPageState }> | Refused;

/** "Guests can see this" or "Just for you". Hiding always works, even on an archived project. */
export async function setDateVisibilityAction(
  workspaceSlug: string,
  projectSlug: string,
  nodeId: string,
  visible: boolean,
): Promise<SetDateVisibilityResult> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    const { userId, workspace, plan } = await ownedPlan(workspaceSlug, projectSlug);
    if (typeof nodeId !== "string" || !nodeId || nodeId.length > 200 || typeof visible !== "boolean") {
      throw new TypeError("Something went wrong. Reload the page and try again.");
    }
    if (visible) await allowWrite("audience-visibility", 60);
    const [{ setDateVisibility }, { sharedPageDefaults, sharedPageTargetDate }] = await Promise.all([
      import("../shared-page"),
      import("../shared-page-request"),
    ]);
    const [defaults, targetDate] = await Promise.all([
      sharedPageDefaults(userId, workspace),
      sharedPageTargetDate(userId, workspace, projectSlug),
    ]);
    const input = { ...plan, nodeId, defaults, targetDate };
    const written = visible
      ? await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
          setDateVisibility({ ...input, visible: true, authority }),
        )
      : await setDateVisibility({ ...input, visible: false });
    revalidateSharedPage(projectSlug);
    return { ok: true, visible, state: written.state };
  } catch (error) {
    return refused(error);
  }
}

export type SharePlanActionResult =
  | Readonly<{
      ok: true;
      /** Null when the page was already shared and its link cannot be shown again. */
      url: string | null;
      /** False: this is the only time this link can be shown. */
      canCopyAgain: boolean;
      dateCount: number;
    }>
  | Refused;

/** Turn the shared page on, or back on with the same dates. */
export async function sharePlanAction(workspaceSlug: string, projectSlug: string): Promise<SharePlanActionResult> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    if (!audienceTimelineEnabled()) throw new TypeError("Sharing is paused right now. Try again later.");
    const { userId, workspace, plan } = await ownedPlan(workspaceSlug, projectSlug);
    await allowWrite("audience-publish");
    const [{ sharePlan }, { sharedPageDefaults, sharedPageTargetDate }] = await Promise.all([
      import("../shared-page"),
      import("../shared-page-request"),
    ]);
    const [defaults, targetDate] = await Promise.all([
      sharedPageDefaults(userId, workspace),
      sharedPageTargetDate(userId, workspace, projectSlug),
    ]);
    const { rawToken, canCopyAgain, dateCount } = await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
      sharePlan({ ...plan, authority, defaults, targetDate }),
    );
    revalidateSharedPage(projectSlug);
    return { ok: true, url: rawToken ? shareUrl(rawToken) : null, canCopyAgain, dateCount };
  } catch (error) {
    return refused(error);
  }
}

export type CopyShareLinkResult =
  | Readonly<{
      ok: true;
      url: string;
      /** Set when this is an extra link, made because the old one cannot be shown. */
      notice?: string;
    }>
  | Readonly<{ error: string; /** Offer "Get a new link". */ needsNewLink?: true }>;

/** "Copy link". Asked for on a press, never sent with the page. */
export async function copyShareLinkAction(workspaceSlug: string, projectSlug: string): Promise<CopyShareLinkResult> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    const { userId, workspace, plan } = await ownedPlan(workspaceSlug, projectSlug);
    await allowWrite("audience-copy-link", 30);
    const { addShareLink, revealShareLink } = await import("../shared-page");
    const link = await revealShareLink(plan);
    if (link.status === "link") return { ok: true, url: shareUrl(link.rawToken) };
    if (link.status === "no-link") return { error: "This page has no working link. Get a new link to share it.", needsNewLink: true };
    if (link.status === "unavailable") return { error: "That link can’t be shown again. Get a new link to copy one.", needsNewLink: true };
    const { rawToken } = await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
      addShareLink({ ...plan, authority }),
    );
    revalidateSharedPage(projectSlug);
    return {
      ok: true,
      url: shareUrl(rawToken),
      notice: "Your old link still works. This is a new one you can copy any time.",
    };
  } catch (error) {
    return refused(error);
  }
}

export type NewShareLinkResult = Readonly<{ ok: true; url: string; canCopyAgain: boolean }> | Refused;

/** "Get a new link": every earlier link to this page stops, and everyone following stays. */
export async function newShareLinkAction(workspaceSlug: string, projectSlug: string): Promise<NewShareLinkResult> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    const { userId, workspace, plan } = await ownedPlan(workspaceSlug, projectSlug);
    await allowWrite("audience-rotate");
    const { replaceShareLink } = await import("../shared-page");
    const { rawToken, canCopyAgain } = await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
      replaceShareLink({ ...plan, authority }),
    );
    revalidateSharedPage(projectSlug);
    return { ok: true, url: shareUrl(rawToken), canCopyAgain };
  } catch (error) {
    return refused(error);
  }
}

/** "Turn off sharing". Never limited or gated: switching off is always allowed. */
export async function turnOffSharingAction(
  workspaceSlug: string,
  projectSlug: string,
): Promise<Readonly<{ ok: true }> | Refused> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    const { plan } = await ownedPlan(workspaceSlug, projectSlug);
    const { turnOffSharing } = await import("../shared-page");
    await turnOffSharing(plan);
    revalidateSharedPage(projectSlug);
    return { ok: true };
  } catch (error) {
    return refused(error);
  }
}

export type UpdateSharedPageActionResult =
  | Readonly<{ ok: true; sharedPage: SharedPageAfterSave }>
  /** The plan changed after the list was drawn. Nothing was written: show this list. */
  | Readonly<{ ok: false; differences: readonly SharedPageDifference[]; differencesKey: string }>
  | Refused;

/** "Update the shared page", for the list of differences the owner has just seen. */
export async function updateSharedPageAction(
  workspaceSlug: string,
  projectSlug: string,
  differencesKey: string,
): Promise<UpdateSharedPageActionResult> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    const { userId, workspace, plan } = await ownedPlan(workspaceSlug, projectSlug);
    await allowWrite("audience-update-page");
    const { updateSharedPage } = await import("../shared-page");
    const result = await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
      updateSharedPage({ ...plan, authority, seenKey: String(differencesKey) }),
    );
    if (result.status === "list-changed") {
      return { ok: false, differences: result.differences, differencesKey: result.differencesKey };
    }
    revalidateSharedPage(projectSlug);
    return { ok: true, sharedPage: result };
  } catch (error) {
    return refused(error);
  }
}

/**
 * Another try for one saved date whose save came back `stale`. `show`: that
 * save was the undo of a removal, so guests should be seeing the date again.
 */
export async function retrySharedPageAction(
  workspaceSlug: string,
  projectSlug: string,
  nodeId: string,
  options: Readonly<{ show?: boolean }> = {},
): Promise<Readonly<{ ok: true; sharedPage: SharedPageAfterSave }> | Refused> {
  if (isDemoMode()) return { error: SHARED_PAGE_READ_ONLY };
  try {
    const { userId, workspace, plan } = await ownedPlan(workspaceSlug, projectSlug);
    await allowWrite("audience-update-page");
    const [{ retrySharedPage }, { sharedPageDefaults, sharedPageTargetDate }] = await Promise.all([
      import("../shared-page"),
      import("../shared-page-request"),
    ]);
    const show = options?.show === true
      ? {
          defaults: await sharedPageDefaults(userId, workspace),
          targetDate: await sharedPageTargetDate(userId, workspace, projectSlug),
        }
      : null;
    const sharedPage = await withFreshAudienceMutationAuthority(userId, workspace, (authority) =>
      retrySharedPage({ ...plan, nodeId: String(nodeId), authority, show }),
    );
    revalidateSharedPage(projectSlug);
    return { ok: true, sharedPage };
  } catch (error) {
    return refused(error);
  }
}
