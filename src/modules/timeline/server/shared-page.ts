import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  currentPublication,
  planPageSource,
  publicationProjectSlug,
} from "@/modules/timeline/app/audience/project-publications";
import {
  digestSourceFields,
  validateIanaTimezone,
  type AudienceKind,
} from "@/modules/timeline/lib/audience-timeline";
import { bigDayOn, countedRowId } from "@/modules/timeline/lib/big-day-rows";
import {
  validateMaster3ProjectSettings,
  type Master3ItemPresentation,
  type Master3ProjectSettings,
} from "@/modules/timeline/lib/master3-presentation";
import { opLog } from "@/server/operational-log";
import { assertAudienceSourceAuthority, type AudienceSourceAuthority } from "./audience-authority";
import { unpublishAudiencePublicationInTransaction } from "./audience-revocation";
import { bigDayNodeId } from "./big-day";
import { db as timelineDb } from "./db/timeline-client";
import { effectiveNodesFrom, type EffectiveNode } from "./db/timeline-queries";
import {
  nodeOverlays,
  projects,
  tasks,
  timelinePublicationItems,
  timelinePublicationPresentation,
  timelinePublications,
  workspaces,
} from "./db/timeline-schema";
import { recordDateMoves } from "./guest-news";
import { createMaster3SettingsStore } from "./master3-settings";
import {
  forgetStoppedLinks,
  linkEndDay,
  mintShare,
  openShareLink,
  shareLinksCanBeCopied,
  workingShares,
  type OpenedShareLink,
  type ShareExecutor,
} from "./share-link-box";

/**
 * A plan's shared page.
 *
 * ── The one rule ───────────────────────────────────────────────────────────
 * A guest sees a date only if the page has a row for it. A date without a row
 * is "Just for you". So a new date starts private, hiding one deletes its row,
 * and nothing here adds a row the owner did not ask for, except the big day
 * when the page is first made.
 *
 * ── Who calls this ─────────────────────────────────────────────────────────
 * Every function trusts its caller to have proved that the signed-in user owns
 * `workspaceSlug`. Anything that could put a new date or a new link in front of
 * guests also needs an `AudienceSourceAuthority`, from
 * `withFreshAudienceMutationAuthority`. Taking something away never does.
 *
 * Nothing here emails anybody. A date that moves on a shared page opens an offer
 * to tell its followers (`guest-news.ts`), and only the owner can take it up.
 */

type TimelineDatabase = typeof timelineDb;
type Reader = Pick<TimelineDatabase, "select">;

const MAX_DATES = 100;
const DETAILS = ["time", "place", "note", "forYou"] as const;

export type SharedPageState = "none" | "draft" | "published" | "unpublished";

/** What a page starts with. Read before the transaction, because it comes from other databases. */
export type SharedPageDefaults = Readonly<{ audienceKind: AudienceKind; timezone: string }>;

export type PlanRef = Readonly<{ workspaceSlug: string; projectSlug: string }>;

/** The Project's target date: null when it has none, undefined when it could not be read. */
type TargetDate = string | null | undefined;

/** A date guests can see that moved. Guest news is offered from these. */
export type SharedPageMove = Readonly<{
  nodeId: string;
  title: string;
  fromDate: string | null;
  toDate: string | null;
}>;

export type SharedPageWrite = Readonly<{
  /** `none`: no page, or none of these dates is on it. */
  status: "none" | "unchanged" | "updated";
  publicationId: string | null;
  state: SharedPageState;
  moves: readonly SharedPageMove[];
  /** Dates this write took off the page, so an undo can put them back. */
  removed: readonly string[];
}>;

/** One way the page and the plan disagree. For the owner only. */
export type SharedPageDifference = Readonly<{
  /** Empty for `countdown`, which belongs to no date. */
  nodeId: string;
  /**
   * `gone`: guests still see it, but it is no longer on the plan.
   * `countdown`: the page counts to a day that none of its dates falls on.
   */
  kind: "changed" | "gone" | "countdown";
  pageTitle: string;
  pageDate: string | null;
  planTitle: string | null;
  planDate: string | null;
}>;

const NOTHING: SharedPageWrite = { status: "none", publicationId: null, state: "none", moves: [], removed: [] };

const PLAN_GONE = "That project is no longer available.";
const DATE_GONE = "That date is no longer part of this project.";
const NOT_PROVED = "Timeline could not confirm that you still belong to this project.";
const SHARE_FIRST = "Share this timeline first.";

// ── Reading ────────────────────────────────────────────────────────────────

async function readWorkspaceNodes(executor: Reader, workspaceSlug: string) {
  const rows = await executor
    .select()
    .from(tasks)
    .where(and(eq(tasks.workspaceSlug, workspaceSlug), eq(tasks.kind, "milestone")))
    .orderBy(asc(tasks.sortOrder));
  const overlays = await executor
    .select()
    .from(nodeOverlays)
    .where(eq(nodeOverlays.workspaceSlug, workspaceSlug))
    .orderBy(asc(nodeOverlays.nodeId));
  const plans = await executor
    .select()
    .from(projects)
    .where(eq(projects.workspaceSlug, workspaceSlug))
    .orderBy(asc(projects.sortOrder));
  return { nodes: effectiveNodesFrom(workspaceSlug, rows, overlays, plans), plans };
}

/**
 * The plan's dates as its owner sees them, read through `executor`. Not the
 * request-cached reader: this runs straight after a write, and inside
 * transactions.
 */
export async function readPlanNodes(
  executor: Reader,
  workspaceSlug: string,
  projectSlug: string,
): Promise<EffectiveNode[]> {
  return (await readWorkspaceNodes(executor, workspaceSlug)).nodes.filter((node) => node.projectSlug === projectSlug);
}

type Publication = typeof timelinePublications.$inferSelect;
type Item = typeof timelinePublicationItems.$inferSelect;

/** The plan's publications, and which of them is its page. */
async function readPublications(
  executor: Reader,
  plan: PlanRef,
  nodes: readonly EffectiveNode[],
  plans: ReadonlyArray<Readonly<{ slug: string }>>,
) {
  const all = await executor
    .select()
    .from(timelinePublications)
    .where(eq(timelinePublications.workspaceSlug, plan.workspaceSlug));
  if (all.length === 0) return { page: null, items: [] as Item[], older: [] as Publication[] };
  const items = await executor
    .select()
    .from(timelinePublicationItems)
    .where(inArray(timelinePublicationItems.publicationId, all.map((publication) => publication.id)))
    .orderBy(asc(timelinePublicationItems.sortOrder));
  const planOfNode = new Map(nodes.map((node) => [node.id, node.projectSlug]));
  const planOf = (publication: Publication) =>
    publicationProjectSlug(
      publication.sourceObjectId,
      items.filter((item) => item.publicationId === publication.id).map((item) => item.sourceRelation),
      planOfNode,
    );
  const mine = all.filter((publication) => planOf(publication) === plan.projectSlug);
  // A live page whose plan or dates have gone belongs to no plan, and its link
  // still works. The first plan lists it, so the owner can always turn it off.
  const strays =
    plans[0]?.slug === plan.projectSlug
      ? all.filter((publication) => !plans.some((candidate) => candidate.slug === planOf(publication)))
      : [];
  const page = currentPublication(mine) ?? null;
  return {
    page,
    items: items.filter((item) => item.publicationId === page?.id),
    older: [...mine, ...strays].filter((publication) => publication !== page && publication.state === "published"),
  };
}

/** The page only, for the link. */
async function readPage(executor: Reader, plan: PlanRef): Promise<Publication | null> {
  const { nodes, plans } = await readWorkspaceNodes(executor, plan.workspaceSlug);
  return (await readPublications(executor, plan, nodes, plans)).page;
}

type Loaded = Readonly<{
  workspace: Readonly<{ slug: string; suiteWorkspaceId: string | null }>;
  plan: Readonly<{ slug: string; name: string; sourceTasksWorkspaceId: string | null }>;
  nodes: readonly EffectiveNode[];
  settings: Master3ProjectSettings;
  page: Publication | null;
  items: readonly Item[];
  older: readonly Publication[];
}>;

/** The one reader of presentation settings, pointed at this executor. */
function settingsStore(executor: ShareExecutor) {
  return createMaster3SettingsStore(executor as TimelineDatabase);
}

/** Everything a decision needs, read through one executor. Null when the plan is not there. */
async function load(executor: ShareExecutor, ref: PlanRef): Promise<Loaded | null> {
  const [workspace] = await executor
    .select({ slug: workspaces.slug, suiteWorkspaceId: workspaces.suiteWorkspaceId })
    .from(workspaces)
    .where(eq(workspaces.slug, ref.workspaceSlug))
    .limit(1);
  const { nodes: every, plans } = await readWorkspaceNodes(executor, ref.workspaceSlug);
  const plan = plans.find((candidate) => candidate.slug === ref.projectSlug);
  if (!workspace || !plan) return null;
  return {
    workspace,
    plan,
    nodes: every.filter((node) => node.projectSlug === ref.projectSlug),
    settings: (await settingsStore(executor).project(ref.workspaceSlug, ref.projectSlug)) ?? {},
    ...(await readPublications(executor, ref, every, plans)),
  };
}

// ── The big day ────────────────────────────────────────────────────────────

const shown = (node: EffectiveNode) => !node.hidden && node.audienceState !== "cancelled" && Boolean(node.targetDate);

/** The date the plan counts to when something names it: the same answer the owner's page gives. */
function namedBigDay({ nodes, settings, plan }: Loaded, targetDate: TargetDate): string | null {
  const rowId = bigDayNodeId(plan.slug);
  const day = targetDate ? bigDayOn(nodes, rowId, targetDate) : null;
  return (
    countedRowId(nodes, (id) => settings.items?.[id]?.final === true, day) ??
    nodes.find((node) => node.id === rowId && shown(node))?.id ??
    null
  );
}

/** The date a new page starts with: the big day, else the last one on the plan. */
function firstDateFor(loaded: Loaded, targetDate: TargetDate): EffectiveNode | undefined {
  const named = namedBigDay(loaded, targetDate);
  if (named) return loaded.nodes.find((node) => node.id === named);
  return loaded.nodes
    .filter(shown)
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!) || a.sortOrder - b.sortOrder)
    .at(-1);
}

// ── A page being changed ───────────────────────────────────────────────────

/** Changed in memory. `save` writes the difference, or nothing. */
type Draft = {
  readonly planSlug: string;
  readonly page: Publication;
  readonly saved: readonly Item[];
  readonly savedSettings: Master3ProjectSettings;
  items: Item[];
  settings: { presentation?: Master3ProjectSettings["presentation"]; items?: Record<string, Master3ItemPresentation> };
  primaryDate: string | null;
  primaryDateLabel: string | null;
  sourceWorkspaceId: string;
};

async function draftOf(
  executor: ShareExecutor,
  planSlug: string,
  page: Publication,
  items: readonly Item[],
): Promise<Draft> {
  const savedSettings = (await settingsStore(executor).publication(page.id)) ?? {};
  return {
    planSlug,
    page,
    saved: items,
    savedSettings,
    items: [...items],
    settings: { ...savedSettings },
    primaryDate: page.primaryDate,
    primaryDateLabel: page.primaryDateLabel,
    sourceWorkspaceId: page.sourceWorkspaceId,
  };
}

/** A page nobody can open yet. The caller chooses its dates. */
async function createDraft(
  tx: ShareExecutor,
  { plan, settings, workspace }: Loaded,
  defaults: SharedPageDefaults,
  now: Date,
): Promise<Draft> {
  const id = randomUUID();
  const label = plan.name.trim().slice(0, 120) || "Timeline";
  const [page] = await tx
    .insert(timelinePublications)
    .values({
      id,
      workspaceSlug: workspace.slug,
      sourceWorkspaceId: workspace.suiteWorkspaceId ?? `timeline:${workspace.slug}`,
      sourceObjectId: planPageSource(plan.slug),
      sourceRevision: 1,
      sourceDigest: digestSourceFields({ title: label, date: null, completionState: "" }),
      label,
      audienceKind: defaults.audienceKind,
      timezone: validateIanaTimezone(settings.presentation?.timezone ?? defaults.timezone),
      state: "draft",
      createdAt: now,
      lastUpdatedAt: now,
      updatedAt: now,
    })
    .returning();
  const draft = await draftOf(tx, plan.slug, page!, []);
  if (settings.presentation) draft.settings.presentation = settings.presentation;
  return draft;
}

/**
 * A row's public id. Worked out from the page and the date, so a date that is
 * hidden and shown again is the same date to a guest's calendar and to the
 * reminders already sent about it. A hash, so it names neither.
 */
function publicIdFor(publicationId: string, nodeId: string): string {
  const hex = createHash("sha256")
    .update(JSON.stringify(["timeline.page.item.v1", publicationId, nodeId]))
    .digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join("-");
}

const sourceDigestOf = (node: EffectiveNode) =>
  digestSourceFields({ title: node.title, date: node.targetDate, completionState: node.audienceState });

function setItemSettings(draft: Draft, publicId: string, value: Master3ItemPresentation) {
  const items = { ...draft.settings.items };
  if (value.final) {
    // Only one date can be the last one, and the newer word wins.
    for (const [id, item] of Object.entries(items)) {
      if (id === publicId || !item.final) continue;
      const rest: Record<string, unknown> = { ...item };
      delete rest.final;
      items[id] = rest as Master3ItemPresentation;
    }
  }
  if (Object.keys(value).length > 0) items[publicId] = value;
  else delete items[publicId];
  if (Object.keys(items).length > 0) draft.settings.items = items;
  else delete draft.settings.items;
}

function clearMainDate(draft: Draft) {
  draft.primaryDate = null;
  draft.primaryDateLabel = null;
}

function setMainDate(draft: Draft, date: string | null) {
  if (!date) return clearMainDate(draft);
  draft.primaryDate = date;
  draft.primaryDateLabel ??= draft.page.audienceKind === "couple" ? "Wedding day" : "Final date";
}

const isBigDayItem = (draft: Draft, item: Item) =>
  item.sourceRelation === bigDayNodeId(draft.planSlug) || draft.settings.items?.[item.publicId]?.final === true;

/** Whether the page's main date is this row's date, so the two move together. */
function carriesMainDate(draft: Draft, item: Item): boolean {
  if (!draft.primaryDate) return false;
  if (isBigDayItem(draft, item)) return true;
  return (
    item.calendarDate === draft.primaryDate &&
    !draft.items.some((other) => other !== item && other.calendarDate === draft.primaryDate)
  );
}

/** An older page can count to a day that no date on it falls on, which the dates alone would never show. */
const countsToNoDate = (primaryDate: string | null, items: readonly Item[]) =>
  primaryDate !== null && !items.some((item) => item.calendarDate === primaryDate && item.state !== "cancelled");

/** Refuse a Tasks date that is not proved to come from this page's own Project. */
function assertSource(loaded: Loaded, node: EffectiveNode, authority: AudienceSourceAuthority) {
  try {
    assertAudienceSourceAuthority(authority, {
      kind: node.source,
      sourceTasksWorkspaceId: node.source === "synced" ? loaded.plan.sourceTasksWorkspaceId : null,
    });
  } catch {
    throw new TypeError("That date can’t be shared until this plan refreshes from Tasks. Reload and try again.");
  }
}

function showDate(draft: Draft, loaded: Loaded, node: EffectiveNode, authority: AudienceSourceAuthority, now: Date) {
  assertSource(loaded, node, authority);
  if (draft.items.some((item) => item.sourceRelation === node.id)) return;
  if (draft.items.length >= MAX_DATES) throw new TypeError(`A shared page can show at most ${MAX_DATES} dates.`);
  const publicId = publicIdFor(draft.page.id, node.id);
  draft.items.push({
    publicId,
    publicationId: draft.page.id,
    title: node.title,
    calendarDate: node.targetDate,
    state: node.audienceState,
    sortOrder: loaded.nodes.indexOf(node),
    sourceRelation: node.id,
    sourceDigest: sourceDigestOf(node),
    copiedAt: now,
    publishedAt: draft.page.state === "published" ? now : null,
    unpublishedAt: null,
    divergedAt: null,
    updatedAt: now,
  });
  setItemSettings(draft, publicId, loaded.settings.items?.[node.id] ?? {});
}

function hideDate(draft: Draft, nodeId: string) {
  for (const item of draft.items.filter((candidate) => candidate.sourceRelation === nodeId)) {
    if (carriesMainDate(draft, item)) clearMainDate(draft);
    draft.items = draft.items.filter((candidate) => candidate !== item);
    setItemSettings(draft, item.publicId, {});
  }
}

/**
 * Bring one row up to its date on the plan.
 *
 * `fill` takes the plan's time, place and note where it has them and leaves
 * what only the page has. `exact` also clears the ones the plan has cleared.
 */
function rewriteDate(
  draft: Draft,
  item: Item,
  node: EffectiveNode,
  plan: Master3ItemPresentation,
  details: "fill" | "exact",
) {
  // A main date that went when its row was cancelled or undated comes back with it.
  const returns = isBigDayItem(draft, item) && shown(node) && (item.state === "cancelled" || !item.calendarDate);
  if (carriesMainDate(draft, item) || returns) setMainDate(draft, shown(node) ? node.targetDate : null);
  draft.items = draft.items.map((candidate) =>
    candidate === item
      ? {
          ...item,
          title: node.title,
          calendarDate: node.targetDate,
          state: node.audienceState,
          sourceDigest: sourceDigestOf(node),
          divergedAt: null,
        }
      : candidate,
  );
  const next: Record<string, unknown> = { ...draft.settings.items?.[item.publicId] };
  for (const key of DETAILS) {
    if (plan[key] !== undefined) next[key] = plan[key];
    else if (details === "exact") delete next[key];
  }
  setItemSettings(draft, item.publicId, next as Master3ItemPresentation);
}

/** Bring every row up to the plan, and drop rows whose date has gone. */
function applyPlan(draft: Draft, loaded: Loaded, authority: AudienceSourceAuthority) {
  for (const item of [...draft.items]) {
    const node = loaded.nodes.find((candidate) => candidate.id === item.sourceRelation);
    if (!node || node.hidden) hideDate(draft, item.sourceRelation);
    else {
      assertSource(loaded, node, authority);
      rewriteDate(draft, item, node, loaded.settings.items?.[node.id] ?? {}, "exact");
    }
  }
  if (countsToNoDate(draft.primaryDate, draft.items)) clearMainDate(draft);
}

/** Take the Project just proved as the page's source. A page never moves from one Project to another. */
function claimSource(draft: Draft, authority: AudienceSourceAuthority) {
  if (draft.sourceWorkspaceId === authority.sourceWorkspaceId) return;
  if (!draft.sourceWorkspaceId.startsWith("timeline:")) {
    throw new TypeError("This shared page belongs to a different project.");
  }
  draft.sourceWorkspaceId = authority.sourceWorkspaceId;
}

const guestFields = (item: Item) => [item.title, item.calendarDate, item.state];
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const storedFields = (item: Item) => [guestFields(item), item.sourceDigest, item.divergedAt];

/** Write what changed. A draft that ends where it started writes nothing at all. */
async function save(tx: ShareExecutor, draft: Draft, now: Date): Promise<SharedPageWrite> {
  const { page } = draft;
  const before = new Map(draft.saved.map((item) => [item.publicId, item]));
  const kept = new Set(draft.items.map((item) => item.publicId));
  const removed = draft.saved.filter((item) => !kept.has(item.publicId));
  const added = draft.items.filter((item) => !before.has(item.publicId));
  const changed = draft.items.filter((item) => {
    const old = before.get(item.publicId);
    return old && !same(storedFields(old), storedFields(item));
  });
  const settingsChanged = !same(draft.savedSettings, draft.settings);
  const pageChanged =
    page.primaryDate !== draft.primaryDate ||
    page.primaryDateLabel !== draft.primaryDateLabel ||
    page.sourceWorkspaceId !== draft.sourceWorkspaceId;
  const result = { publicationId: page.id, state: page.state };
  if (removed.length + added.length + changed.length === 0 && !settingsChanged && !pageChanged) {
    return { ...result, status: "unchanged", moves: [], removed: [] };
  }

  if (removed.length > 0) {
    await tx.delete(timelinePublicationItems).where(
      and(
        eq(timelinePublicationItems.publicationId, page.id),
        inArray(timelinePublicationItems.publicId, removed.map((item) => item.publicId)),
      ),
    );
  }
  if (added.length > 0) await tx.insert(timelinePublicationItems).values(added);
  for (const item of changed) {
    await tx
      .update(timelinePublicationItems)
      .set({
        title: item.title,
        calendarDate: item.calendarDate,
        state: item.state,
        sourceDigest: item.sourceDigest,
        divergedAt: item.divergedAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(timelinePublicationItems.publicationId, page.id),
          eq(timelinePublicationItems.publicId, item.publicId),
        ),
      );
  }
  if (settingsChanged && (await settingsStore(tx).available())) {
    const settingsJson = validateMaster3ProjectSettings(draft.settings);
    await tx
      .insert(timelinePublicationPresentation)
      .values({ publicationId: page.id, settingsJson, updatedAt: now })
      .onConflictDoUpdate({
        target: timelinePublicationPresentation.publicationId,
        set: { settingsJson, updatedAt: now },
      });
  }
  await tx
    .update(timelinePublications)
    .set({
      primaryDate: draft.primaryDate,
      primaryDateLabel: draft.primaryDateLabel,
      sourceWorkspaceId: draft.sourceWorkspaceId,
      lastUpdatedAt: now,
      updatedAt: now,
    })
    .where(eq(timelinePublications.id, page.id));

  const moves = changed.flatMap((item) => {
    const fromDate = before.get(item.publicId)!.calendarDate;
    return fromDate === item.calendarDate
      ? []
      : [{ nodeId: item.sourceRelation, title: item.title, fromDate, toDate: item.calendarDate }];
  });
  if (page.state === "published") await recordDateMoves(tx, page.id, moves, now);
  return {
    ...result,
    status: "updated",
    moves,
    removed: removed.map((item) => item.sourceRelation),
  };
}

const inWriter = <T>(database: TimelineDatabase, work: (tx: ShareExecutor) => Promise<T>) =>
  database.transaction((tx) => work(tx), { behavior: "immediate" });

// ── What the owner can do ──────────────────────────────────────────────────

/**
 * "Guests can see this" or "Just for you", for one date.
 *
 * Before sharing, the choice is kept on a draft, which is made with the big
 * day on it. Hiding needs no authority: taking a date away is always allowed.
 */
export async function setDateVisibility(
  input: PlanRef &
    Readonly<{ nodeId: string; defaults: SharedPageDefaults; targetDate?: string | null }> &
    (Readonly<{ visible: true; authority: AudienceSourceAuthority }> | Readonly<{ visible: false }>),
  database: TimelineDatabase = timelineDb,
): Promise<SharedPageWrite> {
  return inWriter(database, async (tx) => {
    const loaded = await load(tx, input);
    if (!loaded) throw new TypeError(PLAN_GONE);
    const now = new Date();
    const node = loaded.nodes.find((candidate) => candidate.id === input.nodeId);
    const bigDay = namedBigDay(loaded, input.targetDate);
    const first = firstDateFor(loaded, input.targetDate);

    if (!input.visible) {
      // With no page yet only the first date would be shown, so keeping it private is a choice to remember.
      if (!loaded.page && (!node || first !== node)) return NOTHING;
      const draft = loaded.page
        ? await draftOf(tx, loaded.plan.slug, loaded.page, loaded.items)
        : await createDraft(tx, loaded, input.defaults, now);
      hideDate(draft, input.nodeId);
      // An older page can name the day without a row for it, and the plan's day may have moved since.
      if (node?.id === bigDay && countsToNoDate(draft.primaryDate, draft.items)) clearMainDate(draft);
      return save(tx, draft, now);
    }

    if (!node || node.hidden) throw new TypeError(DATE_GONE);
    const draft = loaded.page
      ? await draftOf(tx, loaded.plan.slug, loaded.page, loaded.items)
      : await createDraft(tx, loaded, input.defaults, now);
    claimSource(draft, input.authority);
    for (const add of loaded.page || !first || first === node ? [node] : [first, node]) {
      const already = draft.items.some((item) => item.sourceRelation === add.id);
      showDate(draft, loaded, add, input.authority, now);
      if (!already && add.id === bigDay) setMainDate(draft, add.targetDate);
    }
    return save(tx, draft, now);
  });
}

/**
 * Carry a saved change to guests: each of these dates that is already on the
 * page is brought up to the plan. One the owner has taken off the Timeline
 * comes off the page. A date with no row stays private, and a date that has
 * left the plan stays until the owner updates the page.
 */
export async function projectToSharedPage(
  input: PlanRef &
    Readonly<{
      nodeIds: readonly string[];
      /** `exact` copies the time, place and note even where the plan has cleared them. */
      details?: "fill" | "exact";
      /** For a big day just made: put it on a page that nobody has been sent yet. */
      addToDraft?: boolean;
      /**
       * Proof that the owner still belongs to the Project, asked for only when
       * this would change what a live page says. Throws when there is none.
       * Left out by callers that have just proved it. Taking a date off never asks.
       */
      proveSource?: () => Promise<AudienceSourceAuthority>;
    }>,
  database: TimelineDatabase = timelineDb,
): Promise<SharedPageWrite> {
  const nodeIds = new Set(input.nodeIds);
  if (nodeIds.size === 0) return NOTHING;
  // Most saves touch no shared date, and those must not take the writer.
  const publications = await database
    .select({ id: timelinePublications.id, state: timelinePublications.state })
    .from(timelinePublications)
    .where(eq(timelinePublications.workspaceSlug, input.workspaceSlug));
  if (publications.length === 0) return NOTHING;
  const rows = await database
    .selectDistinct({ publicationId: timelinePublicationItems.publicationId })
    .from(timelinePublicationItems)
    .where(
      and(
        inArray(timelinePublicationItems.publicationId, publications.map((publication) => publication.id)),
        inArray(timelinePublicationItems.sourceRelation, [...nodeIds]),
      ),
    );
  const mayJoinDraft = input.addToDraft && publications.some((publication) => publication.state === "draft");
  if (rows.length === 0 && !mayJoinDraft) return NOTHING;
  const live = new Set(publications.filter((publication) => publication.state === "published").map((publication) => publication.id));
  let proved = input.proveSource === undefined;
  if (input.proveSource && rows.some((row) => live.has(row.publicationId))) {
    // Asked before the writer is taken: the answer comes from another database.
    const nodes = await readPlanNodes(database, input.workspaceSlug, input.projectSlug);
    if (nodes.some((node) => nodeIds.has(node.id) && !node.hidden)) {
      await input.proveSource();
      proved = true;
    }
  }

  return inWriter(database, async (tx) => {
    const loaded = await load(tx, input);
    if (!loaded?.page) return NOTHING;
    const now = new Date();
    const draft = await draftOf(tx, loaded.plan.slug, loaded.page, loaded.items);
    // Nothing new is granted here, so the source the page already records is the proof.
    const authority: AudienceSourceAuthority = {
      kind: draft.sourceWorkspaceId.startsWith("timeline:") ? "manual-local" : "tasks",
      sourceWorkspaceId: draft.sourceWorkspaceId,
    };
    let touched = false;
    for (const node of loaded.nodes.filter((candidate) => nodeIds.has(candidate.id))) {
      const item = draft.items.find((candidate) => candidate.sourceRelation === node.id);
      if (item && node.hidden) hideDate(draft, node.id);
      else if (item) {
        if (!proved && loaded.page.state === "published") throw new TypeError(NOT_PROVED);
        assertSource(loaded, node, authority);
        rewriteDate(draft, item, node, loaded.settings.items?.[node.id] ?? {}, input.details ?? "fill");
      } else if (input.addToDraft && loaded.page.state === "draft" && shown(node)) {
        showDate(draft, loaded, node, authority, now);
        setMainDate(draft, node.targetDate);
      } else continue;
      touched = true;
    }
    return touched ? save(tx, draft, now) : NOTHING;
  });
}

export type SharedPageAfterSave = SharedPageWrite | Readonly<{ status: "stale" }>;

/**
 * `projectToSharedPage` for use straight after a save. The date is already
 * stored, so a failure here is never the save's failure: it is logged and
 * answered as `stale`, and the owner is offered another try.
 */
export async function sharedPageAfterSave(
  input: Parameters<typeof projectToSharedPage>[0],
  database: TimelineDatabase = timelineDb,
): Promise<SharedPageAfterSave> {
  try {
    return await projectToSharedPage(input, database);
  } catch (error) {
    // A database error's message carries the values it was given, so only its kind is logged.
    opLog("error", "timeline-shared-page", "shared page not updated after a save", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { status: "stale" };
  }
}

/**
 * Another try at carrying one saved date to guests. `show` is for a date whose
 * removal was undone while the page could not be reached: its row has gone, so
 * bringing rows up to the plan would find nothing to do and call that success.
 */
export async function retrySharedPage(
  input: PlanRef &
    Readonly<{
      nodeId: string;
      authority: AudienceSourceAuthority;
      show: Readonly<{ defaults: SharedPageDefaults; targetDate?: string | null }> | null;
    }>,
  database: TimelineDatabase = timelineDb,
): Promise<SharedPageWrite> {
  const { workspaceSlug, projectSlug, nodeId, authority, show } = input;
  const plan = { workspaceSlug, projectSlug };
  if (show) {
    const shown = await setDateVisibility({ ...plan, ...show, nodeId, visible: true, authority }, database);
    if (shown.status === "updated") return shown;
  }
  return projectToSharedPage({ ...plan, nodeIds: [nodeId], details: "exact" }, database);
}

/**
 * The dates whose title, day or state a write changed. A date that is new,
 * gone or hidden is not one: none of those may change what guests see.
 */
export function changedNodeIds(before: readonly EffectiveNode[], after: readonly EffectiveNode[]): string[] {
  const was = new Map(before.map((node) => [node.id, node]));
  return after
    .filter((node) => {
      const old = was.get(node.id);
      return old && !node.hidden && sourceDigestOf(old) !== sourceDigestOf(node);
    })
    .map((node) => node.id);
}

export type SharePlanResult = Readonly<{
  publicationId: string;
  /** Null when the page was already shared and its link cannot be shown again. */
  rawToken: string | null;
  canCopyAgain: boolean;
  /** How many dates guests can see. */
  dateCount: number;
}>;

/**
 * Turn the page on. Safe to press twice: a page that already has a working
 * link keeps it. Turning on again brings back the same choices, and the
 * people who were following when it was turned off.
 */
export async function sharePlan(
  input: PlanRef &
    Readonly<{ authority: AudienceSourceAuthority; defaults: SharedPageDefaults; targetDate?: string | null }>,
  database: TimelineDatabase = timelineDb,
): Promise<SharePlanResult> {
  return inWriter(database, async (tx) => {
    const loaded = await load(tx, input);
    if (!loaded) throw new TypeError(PLAN_GONE);
    const now = new Date();
    const live = loaded.page?.state === "published";

    if (loaded.page && live && (await workingShares(tx, loaded.page.id, now)).length > 0) {
      const link = await openShareLink(tx, loaded.page.id, now);
      return {
        publicationId: loaded.page.id,
        rawToken: link.status === "link" ? link.rawToken : null,
        canCopyAgain: link.status === "link",
        dateCount: loaded.items.length,
      };
    }

    let draft: Draft;
    if (loaded.page) {
      draft = await draftOf(tx, loaded.plan.slug, loaded.page, loaded.items);
      claimSource(draft, input.authority);
      // Nobody can open a page that is off, so it goes out as the plan stands now.
      if (!live) applyPlan(draft, loaded, input.authority);
      if (draft.items.length === 0) throw new TypeError("Choose at least one date guests can see, then share.");
    } else {
      const first = firstDateFor(loaded, input.targetDate);
      if (!first) throw new TypeError("Add a date first, then share.");
      draft = await createDraft(tx, loaded, input.defaults, now);
      claimSource(draft, input.authority);
      showDate(draft, loaded, first, input.authority, now);
      if (first.id === namedBigDay(loaded, input.targetDate)) setMainDate(draft, first.targetDate);
    }
    await save(tx, draft, now);

    const { page } = draft;
    if (!live) {
      await tx
        .update(timelinePublications)
        .set({ state: "published", publishedAt: now, unpublishedAt: null, lastUpdatedAt: now, updatedAt: now })
        .where(eq(timelinePublications.id, page.id));
      await tx
        .update(timelinePublicationItems)
        .set({ publishedAt: now, unpublishedAt: null })
        .where(eq(timelinePublicationItems.publicationId, page.id));
    }
    const minted = await mintShare(tx, {
      publicationId: page.id,
      expiresAt: null,
      now,
      replace: true,
      returningSince: page.state === "unpublished" ? page.unpublishedAt : null,
    });
    return {
      publicationId: page.id,
      rawToken: minted.rawToken,
      canCopyAgain: minted.canCopyAgain,
      dateCount: draft.items.length,
    };
  });
}

/**
 * "Turn off sharing": every link to the plan's page stops and the page goes
 * off. Its rows stay, so turning it on again restores the owner's choices.
 * Needs no authority. False when there was nothing on.
 */
export async function turnOffSharing(plan: PlanRef, database: TimelineDatabase = timelineDb): Promise<boolean> {
  return inWriter(database, async (tx) => {
    const page = await readPage(tx, plan);
    if (page?.state !== "published") return false;
    await unpublishAudiencePublicationInTransaction(tx, page.id, plan.workspaceSlug);
    await forgetStoppedLinks(tx, page.id);
    return true;
  });
}

// ── The link ───────────────────────────────────────────────────────────────

/** The plan's link, opened from its sealed copy. Never put this in a page or a log. */
export async function revealShareLink(
  plan: PlanRef,
  database: TimelineDatabase = timelineDb,
): Promise<OpenedShareLink> {
  const page = await readPage(database, plan);
  return page?.state === "published" ? openShareLink(database, page.id) : { status: "no-link" };
}

type NewLink = Readonly<{ rawToken: string; canCopyAgain: boolean }>;

/** "Get a new link": the old ones stop, and everyone following stays. */
export async function replaceShareLink(
  input: PlanRef & Readonly<{ authority: AudienceSourceAuthority }>,
  database: TimelineDatabase = timelineDb,
): Promise<NewLink> {
  return inWriter(database, async (tx) => {
    const page = await readPage(tx, input);
    if (page?.state !== "published") throw new TypeError(SHARE_FIRST);
    const now = new Date();
    const [newest] = await workingShares(tx, page.id, now);
    // An end date the owner chose for the link still holds for the next one.
    const expiresAt = newest?.expiresAt ?? null;
    const { rawToken, canCopyAgain } = await mintShare(tx, { publicationId: page.id, expiresAt, now, replace: true });
    return { rawToken, canCopyAgain };
  });
}

/**
 * For a page whose link was made before copies were kept: one more link,
 * beside the old one. Pressed twice, the second finds the first one's copy.
 */
export async function addShareLink(
  input: PlanRef & Readonly<{ authority: AudienceSourceAuthority }>,
  database: TimelineDatabase = timelineDb,
): Promise<NewLink> {
  return inWriter(database, async (tx) => {
    const page = await readPage(tx, input);
    if (page?.state !== "published") throw new TypeError(SHARE_FIRST);
    const now = new Date();
    const kept = await openShareLink(tx, page.id, now);
    if (kept.status === "link") return { rawToken: kept.rawToken, canCopyAgain: true };
    if (kept.status !== "no-copy") throw new TypeError("That link can’t be shown again. Get a new link instead.");
    const [newest] = await workingShares(tx, page.id, now);
    const expiresAt = newest?.expiresAt ?? null;
    const { rawToken, canCopyAgain } = await mintShare(tx, { publicationId: page.id, expiresAt, now, replace: false });
    return { rawToken, canCopyAgain };
  });
}

// ── The page beside the plan ───────────────────────────────────────────────

const detailsOf = (value: Master3ItemPresentation | undefined) => DETAILS.map((key) => value?.[key] || null);

function differencesOf(loaded: Loaded, page: Master3ProjectSettings): SharedPageDifference[] {
  const dates = loaded.items.flatMap((item): SharedPageDifference[] => {
    const node = loaded.nodes.find((candidate) => candidate.id === item.sourceRelation);
    const base = { nodeId: item.sourceRelation, pageTitle: item.title, pageDate: item.calendarDate };
    if (!node || node.hidden) return [{ ...base, kind: "gone", planTitle: null, planDate: null }];
    const differs =
      !same(guestFields(item), [node.title, node.targetDate, node.audienceState]) ||
      !same(detailsOf(page.items?.[item.publicId]), detailsOf(loaded.settings.items?.[node.id]));
    return differs ? [{ ...base, kind: "changed", planTitle: node.title, planDate: node.targetDate }] : [];
  });
  const day = loaded.page?.primaryDate ?? null;
  if (!countsToNoDate(day, loaded.items)) return dates;
  const pageTitle = loaded.page?.primaryDateLabel ?? "Final date";
  return [...dates, { nodeId: "", kind: "countdown", pageTitle, pageDate: day, planTitle: null, planDate: null }];
}

/** Names one exact list, details included, so an update can only apply the list the owner was shown. */
function differencesKeyOf(loaded: Loaded, differences: readonly SharedPageDifference[]): string {
  const ids = new Set(differences.map((difference) => difference.nodeId));
  const plan = loaded.nodes
    .filter((node) => ids.has(node.id))
    .map((node) => [node.id, sourceDigestOf(node), detailsOf(loaded.settings.items?.[node.id])]);
  return createHash("sha256").update(JSON.stringify([loaded.page?.id, differences, plan])).digest("hex");
}

export type UpdateSharedPageResult =
  | SharedPageWrite
  /** The plan moved on after the list was drawn. Nothing was written: show this one. */
  | Readonly<{ status: "list-changed"; differences: readonly SharedPageDifference[]; differencesKey: string }>;

/** "Update the shared page": bring the whole page up to the plan, after the owner has seen the list. */
export async function updateSharedPage(
  input: PlanRef & Readonly<{ authority: AudienceSourceAuthority; seenKey: string }>,
  database: TimelineDatabase = timelineDb,
): Promise<UpdateSharedPageResult> {
  return inWriter(database, async (tx) => {
    const loaded = await load(tx, input);
    if (!loaded?.page) throw new TypeError(SHARE_FIRST);
    const draft = await draftOf(tx, loaded.plan.slug, loaded.page, loaded.items);
    const differences = differencesOf(loaded, draft.savedSettings);
    const differencesKey = differencesKeyOf(loaded, differences);
    if (differencesKey !== input.seenKey) return { status: "list-changed", differences, differencesKey };
    claimSource(draft, input.authority);
    applyPlan(draft, loaded, input.authority);
    return save(tx, draft, new Date());
  });
}

export type OlderSharedPage = Readonly<{
  publicationId: string;
  label: string;
  publishedAt: Date | null;
  dateCount: number;
}>;

/** Everything the owner's screens need to know about the shared page. No link and no follower is in it. */
export type SharedPageView = Readonly<{
  publicationId: string | null;
  state: SharedPageState;
  /** The dates guests see. Before sharing, the ones they will see if it is shared as it stands. */
  visibleNodeIds: readonly string[];
  /** The date the plan counts to, when something names it. */
  bigDayNodeId: string | null;
  hasWorkingLink: boolean;
  /** Whether "Copy link" can be offered. False before the migration, or without a key. */
  canCopyLink: boolean;
  /** The last day the newest link works, in the page's calendar. Null when it has no end. */
  linkEndsOn: string | null;
  publishedAt: Date | null;
  lastUpdatedAt: Date | null;
  /** The calendar the page's "today" and expiry follow. */
  timezone: string | null;
  differences: readonly SharedPageDifference[];
  /** Pass back to `updateSharedPage`, so only the list the owner saw is applied. */
  differencesKey: string;
  /** Other live pages made from this plan, and on the first plan any that belong to none. They stay exactly as they are. */
  olderLinks: readonly OlderSharedPage[];
}>;

/** Read-only. Null when the plan is not there. Not for review mode, which has no stored page. */
export async function getSharedPageView(
  input: PlanRef & Readonly<{ targetDate?: string | null }>,
  database: TimelineDatabase = timelineDb,
): Promise<SharedPageView | null> {
  const loaded = await load(database, input);
  if (!loaded) return null;
  const { page, items, older } = loaded;
  const now = new Date();
  const settings = page ? ((await settingsStore(database).publication(page.id)) ?? {}) : {};
  const differences = page ? differencesOf(loaded, settings) : [];
  // With no page yet, sharing would show the big day and nothing else.
  const first = page ? undefined : firstDateFor(loaded, input.targetDate);
  const [link] = page?.state === "published" ? await workingShares(database, page.id, now) : [];
  const hasWorkingLink = link !== undefined;
  const olderLinks: OlderSharedPage[] = [];
  for (const publication of older) {
    if ((await workingShares(database, publication.id, now)).length === 0) continue;
    const dates = await database
      .select({ publicId: timelinePublicationItems.publicId })
      .from(timelinePublicationItems)
      .where(eq(timelinePublicationItems.publicationId, publication.id));
    olderLinks.push({
      publicationId: publication.id,
      label: publication.label,
      publishedAt: publication.publishedAt,
      dateCount: dates.length,
    });
  }
  return {
    publicationId: page?.id ?? null,
    state: page?.state ?? "none",
    visibleNodeIds: page ? items.map((item) => item.sourceRelation) : first ? [first.id] : [],
    bigDayNodeId: namedBigDay(loaded, input.targetDate),
    hasWorkingLink,
    canCopyLink: hasWorkingLink && (await shareLinksCanBeCopied(database)),
    linkEndsOn: page ? linkEndDay(link?.expiresAt, page.timezone) : null,
    publishedAt: page?.publishedAt ?? null,
    lastUpdatedAt: page?.lastUpdatedAt ?? null,
    timezone: page?.timezone ?? null,
    differences,
    differencesKey: differencesKeyOf(loaded, differences),
    olderLinks,
  };
}
