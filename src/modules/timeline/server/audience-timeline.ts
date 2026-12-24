import { master3Settings } from './master3-settings';
import { validateMaster3ProjectSettings, type Master3Presentation, type Master3ItemPresentation } from '../lib/master3-presentation';
import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { cache } from "react";
import {
  audienceShares,
  timelinePublicationItems,
  timelinePublications,
  timelinePublicationPresentation,
  workspaces,
  type AudienceItemState,
  type AudienceKind,
} from "@/modules/timeline/server/db/timeline-schema";
import { db } from "@/modules/timeline/server/db/timeline-client";
import { planPageSource, publicationProjectSlug } from "@/modules/timeline/app/audience/project-publications";
import { withNotesDue } from "@/modules/timeline/components/m4/m4-model";
import { guestPhotosForPublication } from "./date-photos";
import { giftedByForSource } from "./gifted-by";
import { recordDateMoves } from "./guest-news";
import { forgetStoppedLinks, linkEndDay, mintShare, workingShares } from "./share-link-box";
import { revokeAudienceSharesInTransaction, unpublishAudiencePublicationInTransaction } from "./audience-revocation";
import {
  assertOwnershipCovers,
  type TasksProjectOwnership,
} from "@/modules/timeline/lib/tasks-project-ownership";
import {
  checkRateLimit,
  getClientIp,
  isRedisConfigured,
} from "@/modules/timeline/lib/rate-limit";
import { MILESTONE_STATE_LABELS } from "@/modules/timeline/lib/vocabulary";
import {
  getEffectiveNodesForWorkspace,
  getProjectsForWorkspace,
} from "@/modules/timeline/server/db/timeline-queries";
import {
  AUDIENCE_ITEM_STATES,
  AUDIENCE_TIMELINE_DTO_VERSION,
  calendarDateInTimeZone,
  digestSourceFields,
  freezeAudienceItem,
  hashAudienceToken,
  hashesEqual,
  isAudienceTokenShape,
  resolveShareAccessState,
  validateAudienceTimelineDto,
  endOfCalendarDayInZone,
  validateIanaTimezone,
  type AudienceTimelineDto,
  type ShareAccessState,
} from "@/modules/timeline/lib/audience-timeline";
import {
  assertAudienceSourceAuthority,
  type AudienceSourceAuthority,
} from "@/modules/timeline/server/audience-authority";
import { REVIEW_AUDIENCE_TIMELINE_DTO } from "@/modules/timeline/lib/review-audience-fixture";
import { isDemoMode } from "@/lib/access-mode";
import {
  REVIEW_PRIMARY_PROJECT,
  REVIEW_TIMELINE_MILESTONES,
} from "@/lib/review-suite-fixture";
import {
  MARA_FINN_DEMO_DATES,
  MARA_FINN_DEMO_DTO,
  MARA_FINN_DEMO_SLUG,
  MARA_FINN_DEMO_TOKEN,
  MARA_FINN_DEMO_WORKSPACE_SLUG,
} from "@/modules/timeline/lib/mara-finn-demo";
import { demoWorkspace } from "@/modules/timeline/lib/roadmap/demo-data";

export function audienceTimelineEnabled(): boolean {
  return (
    isDemoMode() || process.env.SIGNAL_AUDIENCE_TIMELINE_ENABLED === "true"
  );
}

export type AudienceOwnerItem = Readonly<{
  publicId: string;
  presentation?: Master3ItemPresentation;
  sourceRelation: string;
  title: string;
  calendarDate: string | null;
  state: AudienceItemState;
  sortOrder: number;
  divergedAt: Date | null;
}>;

export type AudienceOwnerPublication = Readonly<{
  id: string;
  presentation?: Master3Presentation;
  projectSlug: string | null;
  label: string;
  audienceKind: AudienceKind;
  ownerDisplayLabel: string | null;
  primaryDateLabel: string | null;
  primaryDate: string | null;
  timezone: string;
  state: "draft" | "published" | "unpublished";
  lastUpdatedAt: Date;
  /**
   * When this publication was last put live, or null if it never has been.
   * Distinct from `lastUpdatedAt`, which moves whenever anything about the
   * publication changes — the owner's visibility line says "live since", and
   * that sentence needs the date it went live, not the date it was touched.
   */
  publishedAt: Date | null;
  /** When it was made. A plan's page is its newest publication. */
  createdAt?: Date;
  qualifiedViewCount: number;
  lastQualifiedViewAt: Date | null;
  activeShareCount: number;
  items: readonly AudienceOwnerItem[];
}>;

/**
 * Stable review fixture for the Audience Timeline boundary. The token has the
 * same 256-bit base64url shape as production tokens but is intentionally
 * public and valid only while demo/review mode is active.
 */
export const DEMO_AUDIENCE_TOKEN =
  "DemoAudienceTimelineToken2026Fixed000000000";

export const DEMO_AUDIENCE_DTO = REVIEW_AUDIENCE_TIMELINE_DTO;

const DEMO_OWNER_PUBLICATION: AudienceOwnerPublication = {
  id: DEMO_AUDIENCE_DTO.publicationId,
  projectSlug: REVIEW_PRIMARY_PROJECT.slug,
  label: DEMO_AUDIENCE_DTO.label,
  audienceKind: DEMO_AUDIENCE_DTO.audienceKind,
  ownerDisplayLabel: DEMO_AUDIENCE_DTO.ownerDisplayLabel ?? null,
  primaryDateLabel: DEMO_AUDIENCE_DTO.primaryDate?.label ?? null,
  primaryDate: DEMO_AUDIENCE_DTO.primaryDate?.date ?? null,
  timezone: "Europe/Dublin",
  state: "published",
  lastUpdatedAt: new Date(DEMO_AUDIENCE_DTO.lastUpdatedAt),
  publishedAt: new Date(DEMO_AUDIENCE_DTO.lastUpdatedAt),
  qualifiedViewCount: 0,
  lastQualifiedViewAt: null,
  activeShareCount: 1,
  // The same frozen presentation the review share serves, so the editor's
  // phone preview and /s/[token] agree in review mode.
  ...(DEMO_AUDIENCE_DTO.presentation ? { presentation: DEMO_AUDIENCE_DTO.presentation } : {}),
  items: REVIEW_TIMELINE_MILESTONES.map((milestone, sortOrder) => {
    const presentation = DEMO_AUDIENCE_DTO.sections
      .flatMap((section) => section.items)
      .find((item) => item.publicId === milestone.publicId)?.presentation;
    return {
      publicId: milestone.publicId,
      sourceRelation: milestone.sourceId,
      title: milestone.title,
      calendarDate: milestone.date,
      state: milestone.state,
      sortOrder,
      divergedAt: null,
      ...(presentation ? { presentation } : {}),
    };
  }),
};

/**
 * The Mara & Finn demo plan's shared page. Its dates come from what the guest
 * link serves, so the owner's switches and that page cannot disagree.
 */
const MARA_FINN_OWNER_PUBLICATION: AudienceOwnerPublication = {
  id: MARA_FINN_DEMO_DTO.publicationId,
  projectSlug: MARA_FINN_DEMO_SLUG,
  label: MARA_FINN_DEMO_DTO.label,
  audienceKind: MARA_FINN_DEMO_DTO.audienceKind,
  ownerDisplayLabel: MARA_FINN_DEMO_DTO.ownerDisplayLabel ?? null,
  primaryDateLabel: MARA_FINN_DEMO_DTO.primaryDate?.label ?? null,
  primaryDate: MARA_FINN_DEMO_DTO.primaryDate?.date ?? null,
  timezone: "Europe/Dublin",
  state: "published",
  lastUpdatedAt: new Date(MARA_FINN_DEMO_DTO.lastUpdatedAt),
  publishedAt: new Date(MARA_FINN_DEMO_DTO.lastUpdatedAt),
  qualifiedViewCount: 0,
  lastQualifiedViewAt: null,
  activeShareCount: 1,
  presentation: MARA_FINN_DEMO_DTO.presentation,
  items: MARA_FINN_DEMO_DTO.sections
    .flatMap((section) => section.items)
    .flatMap((item, sortOrder) => {
      const date = MARA_FINN_DEMO_DATES.find((candidate) => candidate.publicId === item.publicId);
      if (!date) return [];
      return [{
        publicId: item.publicId,
        sourceRelation: date.nodeId,
        title: item.title,
        calendarDate: item.date ?? null,
        state: item.state,
        sortOrder,
        divergedAt: null,
        ...(item.presentation ? { presentation: item.presentation } : {}),
      }];
    }),
};

/** Every guest link that works in demo and review mode, and nowhere else. */
const DEMO_GUEST_PAGES: ReadonlyMap<string, AudienceTimelineDto> = new Map([
  [DEMO_AUDIENCE_TOKEN, DEMO_AUDIENCE_DTO],
  [MARA_FINN_DEMO_TOKEN, MARA_FINN_DEMO_DTO],
]);

export async function connectSuiteWorkspace(
  workspaceSlug: string,
  ownerUserId: string,
  suiteWorkspaceId: string,
  /**
   * Proof that `ownerUserId` owns `suiteWorkspaceId` in Signal Tasks.
   *
   * Required, with no second form: unlike the child binding, this statement
   * ESTABLISHES the workspace-level binding, so there is no prior claim for it
   * to inherit and nothing else in the row to check it against. This is the
   * statement `connectSuiteWorkspaceAction` reached with membership proved and
   * ownership unchecked, which let an ordinary member of somebody else's
   * Project take that Project's one binding (D-018).
   */
  ownership: TasksProjectOwnership,
): Promise<boolean> {
  assertOwnershipCovers(
    ownership,
    { tasksWorkspaceId: suiteWorkspaceId, ownerUserId },
    "connectSuiteWorkspace",
  );

  const rows = await db
    .update(workspaces)
    .set({ suiteWorkspaceId, updatedAt: new Date() })
    .where(
      and(
        eq(workspaces.slug, workspaceSlug),
        eq(workspaces.ownerUserId, ownerUserId),
      ),
    )
    .returning({ slug: workspaces.slug });
  return rows.length === 1;
}

/**
 * Make a draft. It may start with no dates when it names its plan: nobody can
 * open a draft, and publishing refuses an empty page.
 */
export async function createAudiencePublication(input: {
  workspaceSlug: string;
  projectSlug: string | null;
  sourceAuthority: AudienceSourceAuthority;
  label: string;
  audienceKind: AudienceKind;
  ownerDisplayLabel: string | null;
  primaryDateLabel: string | null;
  primaryDate: string | null;
  timezone: string;
  selectedSourceIds: readonly string[];
}): Promise<string> {
  const [nodes, projects] = await Promise.all([
    getEffectiveNodesForWorkspace(input.workspaceSlug),
    getProjectsForWorkspace(input.workspaceSlug),
  ]);
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const projectMap = new Map(projects.map((project) => [project.slug, project]));
  const uniqueIds = [...new Set(input.selectedSourceIds)];
  if (uniqueIds.length === 0 && !(input.projectSlug && projectMap.has(input.projectSlug))) {
    throw new TypeError("Select at least one date");
  }
  if (uniqueIds.length > 100) throw new TypeError("An Audience Timeline can contain at most 100 items");

  const selectedNodes = uniqueIds.map((id) => {
    const node = nodeMap.get(id);
    if (!node || node.hidden) throw new TypeError("A selected milestone is not available in this workspace");
    return node;
  });
  const selectedProjectSlugs = new Set(
    selectedNodes.length > 0 ? selectedNodes.map((node) => node.projectSlug) : [input.projectSlug!],
  );
  if (selectedProjectSlugs.size !== 1) {
    throw new TypeError(
      "A shared timeline can contain milestones from one project only",
    );
  }
  const projectSlug = [...selectedProjectSlugs][0]!;
  if (input.projectSlug && input.projectSlug !== projectSlug) {
    throw new TypeError(
      "A selected milestone is outside the project being shared",
    );
  }

  const frozen = selectedNodes.map((node) => {
    const project = node.source === "synced" ? projectMap.get(node.projectSlug) : null;
    if (node.source === "synced" && !project) {
      throw new TypeError("A selected milestone has no local project provenance");
    }
    assertAudienceSourceAuthority(
      input.sourceAuthority,
      {
        kind: node.source,
        sourceTasksWorkspaceId: project?.sourceTasksWorkspaceId ?? null,
      },
    );
    return freezeAudienceItem(
      {
        id: node.id,
        workspaceId: input.sourceAuthority.sourceWorkspaceId,
        title: node.title,
        date: node.targetDate,
        completionState: node.audienceState,
      },
      input.sourceAuthority.sourceWorkspaceId,
      node.audienceState,
    );
  });

  const publicationId = randomUUID();
  const presentationSettings=await master3Settings.project(input.workspaceSlug,projectSlug);
  const publicIds=frozen.map(()=>randomUUID());
  const frozenPresentation=validateMaster3ProjectSettings({...(presentationSettings?.presentation?{presentation:presentationSettings.presentation}:{}),items:Object.fromEntries(selectedNodes.flatMap((node,index)=>presentationSettings?.items?.[node.id]?[[publicIds[index],presentationSettings.items[node.id]]]:[]))});
  const now = new Date();
  const publicationDigest = digestSourceFields({
    title: input.label,
    date: input.primaryDate,
    completionState: frozen.map((item) => item.sourceDigest).join(":"),
  });

  await db.transaction(async (tx) => {
    await tx.insert(timelinePublications).values({
      id: publicationId,
      workspaceSlug: input.workspaceSlug,
      sourceWorkspaceId: input.sourceAuthority.sourceWorkspaceId,
      sourceObjectId: planPageSource(projectSlug),
      sourceRevision: 1,
      sourceDigest: publicationDigest,
      label: input.label,
      primaryDateLabel: input.primaryDateLabel,
      primaryDate: input.primaryDate,
      audienceKind: input.audienceKind,
      timezone: validateIanaTimezone(presentationSettings?.presentation?.timezone ?? input.timezone),
      ownerDisplayLabel: input.ownerDisplayLabel,
      state: "draft",
      lastUpdatedAt: now,
      updatedAt: now,
    });
    if (frozen.length > 0) await tx.insert(timelinePublicationItems).values(
      frozen.map((item, index) => ({
        publicId: publicIds[index],
        publicationId,
        title: item.title,
        calendarDate: item.calendarDate,
        state: item.state,
        sortOrder: index,
        sourceRelation: item.sourceRelation,
        sourceDigest: item.sourceDigest,
        copiedAt: now,
        updatedAt: now,
      })),
    );
    if(presentationSettings) await tx.insert(timelinePublicationPresentation).values({publicationId,settingsJson:frozenPresentation,updatedAt:now});
  });

  return publicationId;
}

export async function getOwnerAudiencePublications(
  workspaceSlug: string,
): Promise<AudienceOwnerPublication[]> {
  if (isDemoMode()) {
    if (workspaceSlug === demoWorkspace.slug) return [DEMO_OWNER_PUBLICATION];
    return workspaceSlug === MARA_FINN_DEMO_WORKSPACE_SLUG ? [MARA_FINN_OWNER_PUBLICATION] : [];
  }

  const publications = await db
    .select({
      id: timelinePublications.id,
      label: timelinePublications.label,
      audienceKind: timelinePublications.audienceKind,
      timezone: timelinePublications.timezone,
      ownerDisplayLabel: timelinePublications.ownerDisplayLabel,
      primaryDateLabel: timelinePublications.primaryDateLabel,
      primaryDate: timelinePublications.primaryDate,
      state: timelinePublications.state,
      lastUpdatedAt: timelinePublications.lastUpdatedAt,
      publishedAt: timelinePublications.publishedAt,
      createdAt: timelinePublications.createdAt,
      sourceObjectId: timelinePublications.sourceObjectId,
      qualifiedViewCount: timelinePublications.qualifiedViewCount,
      lastQualifiedViewAt: timelinePublications.lastQualifiedViewAt,
    })
    .from(timelinePublications)
    .where(eq(timelinePublications.workspaceSlug, workspaceSlug))
    .orderBy(asc(timelinePublications.createdAt));
  if (publications.length === 0) return [];

  const publicationIds = publications.map((publication) => publication.id);
  const [items, activeShares] = await Promise.all([
    db
      .select({
        publicId: timelinePublicationItems.publicId,
        publicationId: timelinePublicationItems.publicationId,
        sourceRelation: timelinePublicationItems.sourceRelation,
        title: timelinePublicationItems.title,
        calendarDate: timelinePublicationItems.calendarDate,
        state: timelinePublicationItems.state,
        sortOrder: timelinePublicationItems.sortOrder,
        divergedAt: timelinePublicationItems.divergedAt,
      })
      .from(timelinePublicationItems)
      .where(inArray(timelinePublicationItems.publicationId, publicationIds))
      .orderBy(asc(timelinePublicationItems.sortOrder)),
    db
      .select({ publicationId: audienceShares.publicationId })
      .from(audienceShares)
      .where(
        and(
          inArray(audienceShares.publicationId, publicationIds),
          eq(audienceShares.state, "active"),
          or(
            isNull(audienceShares.expiresAt),
            gt(audienceShares.expiresAt, new Date()),
          ),
        ),
      ),
  ]);

  const settingsByPublication=new Map(await Promise.all(publications.map(async publication=>[publication.id,await master3Settings.publication(publication.id)] as const)));
  const planOfNode = new Map((await getEffectiveNodesForWorkspace(workspaceSlug)).map((node) => [node.id, node.projectSlug]));
  return publications.map(({ sourceObjectId, ...publication }) => ({
    ...(settingsByPublication.get(publication.id)?.presentation?{presentation:settingsByPublication.get(publication.id)!.presentation}:{}),
    ...publication,
    projectSlug: publicationProjectSlug(
      sourceObjectId,
      items.filter((item) => item.publicationId === publication.id).map((item) => item.sourceRelation),
      planOfNode,
    ),
    activeShareCount: activeShares.filter(
      (share) => share.publicationId === publication.id,
    ).length,
    items: items
      .filter((item) => item.publicationId === publication.id)
      .map((item) => ({
        publicId: item.publicId,
        ...(settingsByPublication.get(publication.id)?.items?.[item.publicId]?{presentation:settingsByPublication.get(publication.id)!.items![item.publicId]}:{}),
        sourceRelation: item.sourceRelation,
        title: item.title,
        calendarDate: item.calendarDate,
        state: item.state,
        sortOrder: item.sortOrder,
        divergedAt: item.divergedAt,
      })),
  }));
}

async function ownsPublication(
  publicationId: string,
  workspaceSlug: string,
): Promise<boolean> {
  return (await ownedPublicationTimezone(publicationId, workspaceSlug)) !== null;
}

/**
 * Ownership check that also returns the publication's calendar zone, so an
 * expiry date can end at the publication's own midnight (never bare UTC).
 */
async function ownedPublicationTimezone(
  publicationId: string,
  workspaceSlug: string,
): Promise<string | null> {
  const [row] = await db
    .select({ timezone: timelinePublications.timezone })
    .from(timelinePublications)
    .where(
      and(
        eq(timelinePublications.id, publicationId),
        eq(timelinePublications.workspaceSlug, workspaceSlug),
      ),
    )
    .limit(1);
  return row?.timezone ?? null;
}

export async function publishAudiencePublication(
  publicationId: string,
  workspaceSlug: string,
  expiresOn: string | null,
): Promise<string> {
  const timezone = await ownedPublicationTimezone(publicationId, workspaceSlug);
  if (timezone === null) {
    throw new TypeError("Publication not found");
  }
  const expiresAt = expiresOn ? endOfCalendarDayInZone(expiresOn, timezone) : null;
  const now = new Date();

  return db.transaction(async (tx) => {
    const [page] = await tx
      .select({ state: timelinePublications.state, unpublishedAt: timelinePublications.unpublishedAt })
      .from(timelinePublications)
      .where(
        and(
          eq(timelinePublications.id, publicationId),
          eq(timelinePublications.workspaceSlug, workspaceSlug),
        ),
      )
      .limit(1);
    const [anyDate] = await tx
      .select({ publicId: timelinePublicationItems.publicId })
      .from(timelinePublicationItems)
      .where(eq(timelinePublicationItems.publicationId, publicationId))
      .limit(1);
    if (!anyDate) throw new TypeError("Choose at least one date guests can see, then share.");
    await tx
      .update(timelinePublications)
      .set({
        state: "published",
        publishedAt: now,
        unpublishedAt: null,
        lastUpdatedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(timelinePublications.id, publicationId),
          eq(timelinePublications.workspaceSlug, workspaceSlug),
        ),
      );
    await tx
      .update(timelinePublicationItems)
      .set({ publishedAt: now, unpublishedAt: null })
      .where(eq(timelinePublicationItems.publicationId, publicationId));
    const { rawToken } = await mintShare(tx, {
      publicationId,
      expiresAt,
      now,
      replace: true,
      returningSince: page?.state === "unpublished" ? page.unpublishedAt : null,
    });
    return rawToken;
  }, { behavior: "immediate" });
}

/** Every earlier link stops, and the people following them move to the new one. */
export async function rotateAudienceShare(
  publicationId: string,
  workspaceSlug: string,
  expiresOn: string | null,
): Promise<string> {
  const timezone = await ownedPublicationTimezone(publicationId, workspaceSlug);
  if (timezone === null) {
    throw new TypeError("Publication not found");
  }
  const expiresAt = expiresOn ? endOfCalendarDayInZone(expiresOn, timezone) : null;
  const now = new Date();
  return db.transaction(
    async (tx) => (await mintShare(tx, { publicationId, expiresAt, now, replace: true })).rawToken,
    { behavior: "immediate" },
  );
}

/** The last day the page's link works, in the page's own calendar. Null without an end, or without a link. */
export async function shareLinkEnd(
  publicationId: string,
  timezone: string,
): Promise<Readonly<{ hasWorkingLink: boolean; endsOn: string | null }>> {
  const [newest] = await workingShares(db, publicationId, new Date());
  return { hasWorkingLink: newest !== undefined, endsOn: linkEndDay(newest?.expiresAt, timezone) };
}

/** Set or clear the last day every working link to this page works. A link that has stopped stays stopped. */
export async function setShareLinkEnd(
  publicationId: string,
  workspaceSlug: string,
  endsOn: string | null,
): Promise<void> {
  const timezone = await ownedPublicationTimezone(publicationId, workspaceSlug);
  if (timezone === null) throw new TypeError("Publication not found");
  const expiresAt = endsOn ? endOfCalendarDayInZone(endsOn, timezone) : null;
  const now = new Date();
  if (expiresAt && expiresAt <= now) throw new TypeError("Choose today or a later day.");
  await db.transaction(async (tx) => {
    const working = await workingShares(tx, publicationId, now);
    if (working.length === 0) throw new TypeError("This page has no working link. Get a new link first.");
    await tx
      .update(audienceShares)
      .set({ expiresAt })
      .where(inArray(audienceShares.id, working.map((share) => share.id)));
  }, { behavior: "immediate" });
}

export async function revokeAudienceShares(
  publicationId: string,
  workspaceSlug: string,
): Promise<void> {
  await db.transaction(async tx => {
    await revokeAudienceSharesInTransaction(tx, publicationId, workspaceSlug);
    await forgetStoppedLinks(tx, publicationId);
  }, { behavior: "immediate" });
}

export async function unpublishAudiencePublication(
  publicationId: string,
  workspaceSlug: string,
): Promise<void> {
  await db.transaction(async tx => {
    await unpublishAudiencePublicationInTransaction(tx, publicationId, workspaceSlug);
    await forgetStoppedLinks(tx, publicationId);
  }, { behavior: "immediate" });
}

export async function updateAudiencePublicationItem(input: {
  publicationId: string;
  publicId: string;
  workspaceSlug: string;
  title: string;
  calendarDate: string | null;
  state: AudienceItemState;
}): Promise<void> {
  if (!(await ownsPublication(input.publicationId, input.workspaceSlug))) {
    throw new TypeError("Publication not found");
  }
  const now = new Date();
  await db.transaction(async (tx) => {
  const [previous]=await tx.select({nodeId:timelinePublicationItems.sourceRelation,date:timelinePublicationItems.calendarDate}).from(timelinePublicationItems).where(and(eq(timelinePublicationItems.publicId,input.publicId),eq(timelinePublicationItems.publicationId,input.publicationId))).limit(1);
  if(!previous)throw new TypeError('Milestone not found');
    await tx
      .update(timelinePublicationItems)
      .set({
        title: input.title,
        calendarDate: input.calendarDate,
        state: input.state,
        updatedAt: now,
      })
      .where(
        and(
          eq(timelinePublicationItems.publicId, input.publicId),
          eq(timelinePublicationItems.publicationId, input.publicationId),
        ),
      );
    await tx
      .update(timelinePublications)
      .set({ lastUpdatedAt: now, updatedAt: now })
      .where(
        and(
          eq(timelinePublications.id, input.publicationId),
          eq(timelinePublications.workspaceSlug, input.workspaceSlug),
        ),
      );
    if (previous.date !== input.calendarDate) {
      await recordDateMoves(tx, input.publicationId, [
        { nodeId: previous.nodeId, title: input.title, fromDate: previous.date, toDate: input.calendarDate },
      ], now);
    }
  }, { behavior: "immediate" });
}

/**
 * E06.06 — the couple's control over the main date on an already published
 * artifact. Before this, `primaryDate` was fixed at creation and there was no
 * way to take it off a live page short of unpublishing.
 *
 * The label and the date move together because the DTO only emits
 * `primaryDate` when both are present, so a half-set pair would look like a
 * change and do nothing. Clearing writes NULL to both columns, which is what
 * makes the key genuinely absent from the published payload rather than
 * blanked in the render. The private workspace keeps the wedding date; this
 * governs the published copy only.
 */
export async function setAudiencePrimaryDate(input: {
  publicationId: string;
  workspaceSlug: string;
  primaryDateLabel: string | null;
  primaryDate: string | null;
}): Promise<"set" | "concealed"> {
  if (!(await ownsPublication(input.publicationId, input.workspaceSlug))) {
    throw new TypeError("Publication not found");
  }
  const conceal = !input.primaryDate || !input.primaryDateLabel;
  const now = new Date();
  await db.transaction(async tx=>{
  const [previous]=await tx.select({id:timelinePublications.id}).from(timelinePublications).where(and(eq(timelinePublications.id,input.publicationId),eq(timelinePublications.workspaceSlug,input.workspaceSlug))).limit(1);
  if(!previous)throw new TypeError('Publication not found');
  await tx
    .update(timelinePublications)
    .set({
      primaryDateLabel: conceal ? null : input.primaryDateLabel,
      primaryDate: conceal ? null : input.primaryDate,
      lastUpdatedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(timelinePublications.id, input.publicationId),
        eq(timelinePublications.workspaceSlug, input.workspaceSlug),
      ),
    );
  });
  return conceal ? "concealed" : "set";
}

export async function refreshAudienceDivergence(
  publicationId: string,
  workspaceSlug: string,
): Promise<number> {
  if (!(await ownsPublication(publicationId, workspaceSlug))) {
    throw new TypeError("Publication not found");
  }
  const nodes = await getEffectiveNodesForWorkspace(workspaceSlug);
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const items = await db
    .select({
      publicId: timelinePublicationItems.publicId,
      sourceRelation: timelinePublicationItems.sourceRelation,
      sourceDigest: timelinePublicationItems.sourceDigest,
      divergedAt: timelinePublicationItems.divergedAt,
    })
    .from(timelinePublicationItems)
    .where(eq(timelinePublicationItems.publicationId, publicationId));
  const now = new Date();
  let changed = 0;

  for (const item of items) {
    const source = nodeMap.get(item.sourceRelation);
    const currentDigest = source
      ? digestSourceFields({
          title: source.title,
          date: source.targetDate,
          completionState: source.audienceState,
        })
      : null;
    const diverged = currentDigest === null || !hashesEqual(item.sourceDigest, currentDigest);
    if (diverged && item.divergedAt === null) {
      await db
        .update(timelinePublicationItems)
        .set({ divergedAt: now })
        .where(
          and(
            eq(timelinePublicationItems.publicId, item.publicId),
            eq(timelinePublicationItems.publicationId, publicationId),
          ),
        );
      changed += 1;
    }
  }
  return changed;
}

export type AudienceResolution =
  | { kind: "ok"; dto: AudienceTimelineDto }
  | { kind: Exclude<ShareAccessState, "valid"> | "unpublished" };

/**
 * Resolves a raw token on every request. The indexed lookup uses only a fixed
 * length SHA-256 digest, followed by a timing-safe digest comparison. The raw
 * token is neither selected nor logged because no raw-token column exists.
 */
export const resolveAudienceTimeline = cache(async (
  rawToken: string,
): Promise<AudienceResolution> => {
  if (isDemoMode()) {
    const dto = DEMO_GUEST_PAGES.get(rawToken);
    return dto ? { kind: "ok", dto } : { kind: "invalid" };
  }

  if (!isAudienceTokenShape(rawToken)) return { kind: "invalid" };

  // A share token carries 256 bits of entropy and the digest lookup is
  // indexed, so the link remains safe and usable when the optional
  // distributed limiter has not been provisioned. If either Upstash value is
  // present, treat the limiter as configured and fail closed on a missing
  // counterpart or service error through checkRateLimit().
  const audienceLimiterConfigured = isRedisConfigured();
  if (audienceLimiterConfigured) {
    const rateLimit = await checkRateLimit(
      "audience-read",
      await getClientIp(),
      120,
      60,
    );
    if (!rateLimit.allowed) return { kind: "invalid" };
  }

  // Only the guest page asks for the gift line; the subscriber port below
  // checks a link is live and has no use for it.
  return resolveAudienceTimelineByDigest(hashAudienceToken(rawToken), undefined, true);
});

/** Server-only confirmed-subscriber port. Never returns raw tokens or recipient information. */
export async function resolveAudienceTimelineDigest(tokenHash: string, publicationId: string): Promise<AudienceResolution> {
  if (!/^[a-f0-9]{64}$/.test(tokenHash) || !publicationId) return {kind:'invalid'};
  return resolveAudienceTimelineByDigest(tokenHash, publicationId);
}

async function resolveAudienceTimelineByDigest(tokenHash: string, expectedPublicationId?: string, withGift = false): Promise<AudienceResolution> {
  const [share] = await db
    .select({
      publicationId: audienceShares.publicationId,
      tokenHash: audienceShares.tokenHash,
      state: audienceShares.state,
      expiresAt: audienceShares.expiresAt,
    })
    .from(audienceShares)
    .where(eq(audienceShares.tokenHash, tokenHash))
    .limit(1);
  if (!share || (expectedPublicationId !== undefined && share.publicationId !== expectedPublicationId) || !hashesEqual(share.tokenHash, tokenHash)) return { kind: "invalid" };

  const access = resolveShareAccessState(share, new Date());
  if (access !== "valid") return { kind: access };

  const [publication] = await db
    .select({
      id: timelinePublications.id,
      audienceKind: timelinePublications.audienceKind,
      timezone: timelinePublications.timezone,
      label: timelinePublications.label,
      ownerDisplayLabel: timelinePublications.ownerDisplayLabel,
      primaryDateLabel: timelinePublications.primaryDateLabel,
      primaryDate: timelinePublications.primaryDate,
      lastUpdatedAt: timelinePublications.lastUpdatedAt,
      state: timelinePublications.state,
      // Server only: the Tasks Project to read the gift from. Never on the DTO.
      sourceWorkspaceId: timelinePublications.sourceWorkspaceId,
    })
    .from(timelinePublications)
    .where(eq(timelinePublications.id, share.publicationId))
    .limit(1);
  if (!publication || publication.state !== "published") return { kind: "unpublished" };

  // Public boundary: explicit presentation columns only. No source relation,
  // digest, workspace, user, description, note, comment, or attachment column.
  const items = await db
    .select({
      publicId: timelinePublicationItems.publicId,
      title: timelinePublicationItems.title,
      date: timelinePublicationItems.calendarDate,
      state: timelinePublicationItems.state,
      sortOrder: timelinePublicationItems.sortOrder,
    })
    .from(timelinePublicationItems)
    .where(eq(timelinePublicationItems.publicationId, publication.id))
    .orderBy(asc(timelinePublicationItems.sortOrder));

  const presentationSettings=await master3Settings.publication(publication.id);
  const photos = await guestPhotosForPublication(publication.id);
  // Published pages only (the unpublished return is above): the venue's
  // display name and nothing else, or no key at all.
  const giftedBy = withGift ? await giftedByForSource(publication.sourceWorkspaceId) : undefined;
  const timezone=validateIanaTimezone(presentationSettings?.presentation?.timezone??publication.timezone);
  const hasPresentation=Boolean(presentationSettings?.presentation)||Object.values(presentationSettings?.items??{}).some(item=>Boolean(item.time));
  const candidate = {
    ...(hasPresentation?{presentation:{...presentationSettings?.presentation,timezone}}:{}),
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: publication.audienceKind,
    publicationId: publication.id,
    label: publication.label,
    ...(publication.ownerDisplayLabel
      ? { ownerDisplayLabel: publication.ownerDisplayLabel }
      : {}),
    ...(publication.primaryDate && publication.primaryDateLabel
      ? {
          primaryDate: {
            label: publication.primaryDateLabel,
            date: publication.primaryDate,
          },
        }
      : {}),
    lastUpdatedAt: publication.lastUpdatedAt.toISOString(),
    today: calendarDateInTimeZone(new Date(), timezone),
    ...(giftedBy ? { giftedBy } : {}),
    sections: AUDIENCE_ITEM_STATES.map((state) => ({
      state,
      label: MILESTONE_STATE_LABELS[state],
      items: items
        .filter((item) => item.state === state)
        .map((item) => ({
          publicId: item.publicId,
          ...(presentationSettings?.items?.[item.publicId]?{presentation:presentationSettings.items[item.publicId]}:{}),
          title: item.title,
          ...(item.date ? { date: item.date } : {}),
          state: item.state,
          // The cover alone for readers that know one photo, and the whole set in order.
          ...(photos.get(item.publicId)?.length ? { photo: photos.get(item.publicId)![0], photos: photos.get(item.publicId) } : {}),
        })),
    })).filter((section) => section.items.length > 0),
  };
  return { kind: "ok", dto: withNotesDue(validateAudienceTimelineDto(candidate)) };
}
