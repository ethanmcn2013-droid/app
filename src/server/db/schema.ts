import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  real,
  primaryKey,
  foreignKey,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/sqlite-core";
import type {
  Activity,
  ActivityKind,
  ActivityPayload,
  Attachment,
  Comment,
  CompCode,
  Entitlement,
  EntitlementSource,
  EntitlementTier,
  LaneId,
  Notification,
  NotificationKind,
  NotificationPayload,
  Priority,
  Recurrence,
  Task,
  UserId,
} from "@/lib/data";
import type {
  PlanningPeriodContext,
  WorkspaceContext,
} from "@/lib/planning/context";

/** Private text-assistant custody. Billing tombstones retain no account/content. */
export const assistantRuns = sqliteTable("assistant_runs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
  requestId: text("request_id").notNull(),
  requestHash: text("request_hash").notNull(),
  requestJson: text("request_json"),
  status: text("status").notNull().default("planning"),
  planJson: text("plan_json"),
  resultJson: text("result_json"),
  cancelledAt: integer("cancelled_at"),
  executionAuthorizedAt: integer("execution_authorized_at"),
  revision: integer("revision").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  budgetRequestId: text("budget_request_id"),
  budgetModel: text("budget_model"),
  budgetRateCardId: text("budget_rate_card_id"),
  reservedMicroUsd: integer("reserved_micro_usd").notNull().default(0),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  estimatedMicroUsd: integer("estimated_micro_usd"),
  usageState: text("usage_state").notNull().default("not_reserved"),
}, t => [
  uniqueIndex("assistant_runs_actor_request").on(t.actorId, t.requestId),
  uniqueIndex("assistant_runs_budget_request").on(t.budgetRequestId),
  check("assistant_run_hash", sql`length(${t.requestHash})=64`),
  check("assistant_run_budget", sql`${t.reservedMicroUsd}>=0`),
  check("assistant_run_plan", sql`${t.planJson} IS NULL OR json_valid(${t.planJson})`),
  check("assistant_run_result", sql`${t.resultJson} IS NULL OR json_valid(${t.resultJson})`),
]);

export const assistantSteps = sqliteTable("assistant_steps", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull().references(() => assistantRuns.id, { onDelete: "cascade" }),
  ordinal: integer("ordinal").notNull(),
  stepKey: text("step_key").notNull(),
  payloadJson: text("payload_json").notNull(),
  payloadHash: text("payload_hash").notNull(),
  status: text("status").notNull().default("pending"),
  fence: integer("fence").notNull().default(0),
  leaseUntil: integer("lease_until"),
  resultJson: text("result_json"),
  errorCode: text("error_code"),
  deliveryState: text("delivery_state").notNull().default("not_applicable"),
  deliveryJson: text("delivery_json"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, t => [
  uniqueIndex("assistant_steps_run_key").on(t.runId, t.stepKey),
  uniqueIndex("assistant_steps_run_ordinal").on(t.runId, t.ordinal),
  check("assistant_step_hash", sql`length(${t.payloadHash})=64`),
  check("assistant_step_payload", sql`json_valid(${t.payloadJson})`),
  check("assistant_step_result", sql`${t.resultJson} IS NULL OR json_valid(${t.resultJson})`),
]);

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  /** Per-tenant boundary. Nullable during the cutover; tightened to
   *  NOT NULL after the legacy backfill lands. Cascade on workspace
   *  delete kills the workspace's whole task tree. */
  workspaceId: text("workspace_id"),
  /** Human-readable per-workspace counter (T-14), display + reference
   *  only — `id` stays the stable primary key everywhere. Allocated by
   *  `nextTaskSeq()` (an atomic MAX+1 subquery inside the INSERT; the
   *  unique (workspace_id, seq) index in 0021 is the concurrency
   *  backstop). Nullable: legacy rows were backfilled by 0021, and a
   *  writer that skips allocation degrades to the hex-id display. */
  seq: integer("seq"),
  title: text("title").notNull(),
  description: text("description"),
  lane: text("lane").$type<LaneId>().notNull(),
  priority: text("priority").$type<Priority>().notNull(),
  assignees: text("assignees", { mode: "json" })
    .$type<UserId[]>()
    .notNull()
    .default(sql`'[]'`),
  due: text("due"),
  /** Structured timestamp parsed from `due` (and optionally an
   *  NLP-stripped quick-add). Used by date-aware queries (today's
   *  digest, overdue) without re-parsing the human label every read. */
  dueAt: integer("due_at", { mode: "timestamp" }),
  estimate: integer("estimate"),
  tags: text("tags", { mode: "json" }).$type<string[]>(),
  // `comments` count is derived in the query layer (LEFT JOIN /
  // subquery on the comments table), never persisted on tasks.
  idleDays: integer("idle_days"),
  blockedBy: text("blocked_by", { mode: "json" }).$type<string[]>(),
  recurrence: text("recurrence", { mode: "json" }).$type<Recurrence>(),
  startDay: integer("start_day"),
  durationDays: integer("duration_days"),
  /** Float gap-numbering for stable in-lane ordering. NULL means
   *  "fall back to creation order", `getTasks` COALESCEs accordingly.
   *  Drops between two siblings compute (prev + next) / 2 so neighbors
   *  never need renumbering. */
  position: real("position"),
  /** Optional parent task. NULL on every top-level task; non-null
   *  rows are subtasks (one level of nesting in v1, subtasks don't
   *  themselves nest further). The detail panel loads children via
   *  `getSubtasks(parentId, workspaceId)`; `getTasks` filters to `parent_task_id
   *  IS NULL` so subtasks stay out of board / list / timeline /
   *  calendar in this cycle and live exclusively under their parent. */
  parentTaskId: text("parent_task_id"),
  /** Optional outside person attached to the task, wedding planner's
   *  vendor, freelance client invoice contact, anyone the work
   *  involves who isn't a workspace member. Both fields nullable;
   *  the panel renders whichever are present. */
  externalContactName: text("external_contact_name"),
  externalContactEmail: text("external_contact_email"),
  /** Optional dollar amount attached to the task, wedding planner's
   *  vendor invoice ($1,200 deposit), freelancer's billable rate,
   *  anywhere a number would otherwise leak into a separate Notion
   *  or Sheet. Stored as integer cents to dodge float drift. Nullable
   *  when no amount is set. Server clamps to [0, 99_999_999]. */
  cents: integer("cents"),
  /** Optional pointer back to the Signal Notes note that spawned this
   *  task via the cross-repo extract write (Cycle 9.4b second half,
   *  2026-05-12). Format: `{ownerUserId}:{noteId}`, keeps the
   *  idempotency check user-scoped without needing a separate join.
   *  Null on every task created in Tasks directly. The Notes raw body
   *  never lands here, only the creator-authored extract_body becomes
   *  the task title. */
  sourceNoteId: text("source_note_id"),
  /** Exact creator-approved wording accepted from Signal Notes.
   *
   * This is deliberately separate from `title`: Tasks may parse dates and
   * tags out of the approved wording, while retries still need to prove they
   * refer to the byte-for-byte same approval. Null marks legacy rows that
   * predate exact replay verification and must never be guessed compatible. */
  sourceNoteExtractBody: text("source_note_extract_body"),
  /** Lowercase SHA-256 of the UTF-8 bytes in sourceNoteExtractBody.
   * Stored alongside the exact value so the cross-product response can bind
   * its receipt without returning the approved wording again. */
  sourceNoteExtractSha256: text("source_note_extract_sha256"),
  /** T·69 step 5, custom board column key. NULL = "use `lane` as the
   *  canonical board column." Non-null = task belongs to a custom column
   *  whose key is stored in meta `board:{wsId}:columns`. Effective board
   *  column = COALESCE(boardColumnKey, lane).
   *
   *  MIGRATION REQUIRED before this column is readable from prod:
   *  see drizzle/0007_add_board_column_key.sql. The runtime code in
   *  board-app.tsx + moveTaskAction is written to handle the column
   *  being absent (libSQL returns null for unknown columns in
   *  SELECT *; the row-mapper ignores undefined fields gracefully).
   *
   *  Steps 1-4 of T·69 are independently shippable without this column. */
  boardColumnKey: text("board_column_key"),
  /** T·122: when the task last became done (any config done column), in
   *  epoch seconds like every timestamp here. NULL means not done, or
   *  done before this column existed and not reconstructable from the
   *  activity log (migration 0025 backfills what the log can prove).
   *  Maintained by every done-transition write path; Signal reads this
   *  before falling back to activity-log reconstruction. */
  completedAt: integer("completed_at", { mode: "timestamp" }),
  /** RW-3b: milestone promotion flag. True when the owner explicitly
   *  "promotes to milestone" in the task panel. The flag is additive
   *  and reversible, a milestone is still a normal board task; the
   *  column is the strategy gate that drives the Roadmap sync
   *  (ARCH_SPEC §1.1). NOT NULL DEFAULT 0 keeps legacy rows clean.
   *  Index-friendly: Roadmap queries `WHERE is_milestone=1`. */
  isMilestone: integer("is_milestone", { mode: "boolean" })
    .notNull()
    .default(false),
  /** Archive timestamp. Non-null hides the task from every active view
   *  (getTasks filters `archived_at IS NULL`) without deleting it; restore
   *  clears it back to null. Nullable, absent on legacy rows.
   *
   *  MIGRATION REQUIRED before this column is readable from prod:
   *  see drizzle/0016_tasks_archived_at.sql. */
  archivedAt: integer("archived_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
}, (t) => [
  // These mirror drizzle/0003_hot_indexes.sql exactly (same names +
  // columns) so `drizzle-kit push` treats them as already-present and
  // never drops the prod indexes as schema↔DB drift. Tenant boundary:
  // every read filters by workspace_id.
  index("idx_tasks_workspace_id").on(t.workspaceId),
  index("idx_tasks_parent_task_id").on(t.parentTaskId),
  index("idx_tasks_ws_lane").on(t.workspaceId, t.lane),
  index("idx_tasks_due_at").on(t.dueAt),
  // NEW (0009): roadmap sync reads WHERE is_milestone=1 per workspace.
  // The only hot path 0003 missed.
  index("idx_tasks_ws_milestone").on(t.workspaceId, t.isMilestone),
  uniqueIndex("idx_tasks_source_note_id")
    .on(t.sourceNoteId)
    .where(sql`${t.sourceNoteId} IS NOT NULL`),
]);

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  /** Clerk user id (`user_2abc…`). Null for legacy seeded users until
   *  they're claimed via webhook. UNIQUE so a Clerk re-signup with the
   *  same external id is idempotent. */
  clerkId: text("clerk_id").unique(),
  /** Login email, hydrated by the Clerk `user.created` webhook. */
  email: text("email"),
  /** Mention slug, what `@<handle>` matches in the comment composer.
   *  Derived from email-local-part on signup; user-editable later. */
  handle: text("handle").unique(),
  /** Display name. Nullable until first webhook sync; legacy seeds
   *  populate it directly. */
  name: text("name"),
  color: text("color").notNull(),
  initials: text("initials").notNull(),
});

/** Durable cross-product propagation queue. Tasks owns execution events; the
 * scheduled worker delivers them idempotently to Timeline/Signal consumers. */
export const suiteOutbox = sqliteTable("suite_outbox", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull().unique(),
  version: integer("version").notNull().default(1),
  type: text("type").notNull(),
  actorUserId: text("actor_user_id"),
  workspaceId: text("workspace_id"),
  objectRef: text("object_ref"),
  payload: text("payload").notNull(),
  traceId: text("trace_id").notNull(),
  occurredAt: integer("occurred_at").notNull(),
  deliveredAt: integer("delivered_at"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
}, (t) => [
  index("idx_suite_outbox_pending").on(t.deliveredAt, t.occurredAt),
  index("idx_suite_outbox_workspace").on(t.workspaceId, t.occurredAt),
]);

/**
 * Tasks is the suite's runtime authority for finite operating horizons.
 * Calendar dates remain YYYY-MM-DD strings; timezone gives those dates their
 * user meaning without coercing them through a UTC timestamp.
 */
export const planningPeriods = sqliteTable("planning_periods", {
  id: text("id").primaryKey(),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  contextType: text("context_type")
    .$type<PlanningPeriodContext>()
    .notNull()
    .default("general"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  timezone: text("timezone").notNull().default("UTC"),
  archivedAt: integer("archived_at", { mode: "timestamp" }),
  position: real("position").notNull().default(1000),
  revision: integer("revision").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
}, (t) => [
  index("idx_planning_periods_owner_position").on(
    t.ownerUserId,
    t.archivedAt,
    t.position,
  ),
  check(
    "planning_periods_context_type_check",
    sql`${t.contextType} IN ('school_year', 'semester', 'wedding_season', 'general')`,
  ),
  check(
    "planning_periods_start_date_check",
    sql`${t.startDate} IS NULL OR ${t.startDate} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
  ),
  check(
    "planning_periods_end_date_check",
    sql`${t.endDate} IS NULL OR ${t.endDate} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
  ),
  check(
    "planning_periods_date_order_check",
    sql`${t.startDate} IS NULL OR ${t.endDate} IS NULL OR ${t.startDate} <= ${t.endDate}`,
  ),
]);

/**
 * Workspaces are the per-tenant boundary. Pricing, members, and
 * domain-flavored chrome all key off this. One user → many workspaces;
 * each workspace has exactly one owner and many members via
 * `workspace_members`.
 *
 * `activeDomain` was previously a `meta` key/value row, now lives
 * here so it's naturally per-workspace.
 */
export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  /** URL-safe slug. UNIQUE. Used both as the workspace-switcher
   *  identifier and as the public `/p/{slug}` URL when published. */
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /** T·124: the project's ONE currency (curated ISO-4217 label). It
   *  labels amounts, never converts them. NULL keeps the USD label the
   *  existing amounts were entered under. */
  currency: text("currency"),
  /** T·124: the operator's budget in integer cents of `currency`.
   *  Restated and summed against, never computed from. NULL = unset. */
  budgetCents: integer("budget_cents"),
  /** The project's supporting line, shown under the title in the brief
   *  (T·114). Nullable: null renders the brief's placeholder rather than
   *  a sentence nobody wrote. Before 0022 this text lived in localStorage
   *  keyed by *display name*, so two projects sharing a display name
   *  shared one description and a rename orphaned it — the value was
   *  invisible to every collaborator and to share, print and embed.
   *
   *  MIGRATION REQUIRED before this column is readable from prod:
   *  see drizzle/0022_workspaces_description.sql. */
  description: text("description"),
  /** Nullable so the schema push doesn't fail on the legacy backfill;
   *  tightened to NOT NULL after the user webhook lands real owners. */
  ownerUserId: text("owner_user_id").references(() => users.id),
  /** Nullable during the reversible legacy grouping migration. */
  planningPeriodId: text("planning_period_id").references(
    () => planningPeriods.id,
    { onDelete: "set null" },
  ),
  contextType: text("context_type")
    .$type<WorkspaceContext>()
    .notNull()
    .default("project"),
  /** Calendar date, never an instant. */
  primaryDate: text("primary_date"),
  primaryDateLabel: text("primary_date_label"),
  position: real("position").notNull().default(1000),
  archivedAt: integer("archived_at", { mode: "timestamp" }),
  revision: integer("revision").notNull().default(1),
  /** Replaces meta.activeDomain. Marketing / Student / Freelance / Wedding. */
  activeDomain: text("active_domain"),
  /** Segmented onboarding, primary coordination use case
   *  (venue | wedding | student | small-business | …). */
  primaryUseCase: text("primary_use_case"),
  /** Optional second-step context (e.g. wedding-venue, society). */
  secondaryContext: text("secondary_context"),
  /** Unix timestamp when onboarding flow completed. */
  onboardingCompletedAt: integer("onboarding_completed_at", {
    mode: "timestamp",
  }),
  /** Canonical workspace template id this workspace was remixed from
   *  (e.g. "wedding-planning-workspace"). Null = workspace was created
   *  blank or before T-1. Notes/Roadmap/Analytics use this to lazily
   *  seed their per-layer slices on first visit. Strategy:
   *  studio/docs/TEMPLATES_STRATEGY.md. */
  templateId: text("template_id"),
  /** Phase 3 publishable workspaces. Null = private. Non-null = public
   *  read-only render available at `/p/{slug}` since the timestamp.
   *  The owner toggles via `publishWorkspaceAction`. */
  publishedAt: integer("published_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  /** Nullable in the physical legacy table until the additive backfill runs. */
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`),
}, (t) => [
  index("idx_workspaces_period_position").on(
    t.planningPeriodId,
    t.archivedAt,
    t.position,
  ),
]);

export type ConsentedActivationMetadata = Readonly<{
  activationLabel?: string;
  primaryDate?: string;
}>;

/**
 * Commercial sponsorship is deliberately orthogonal to content access.
 * Nothing in this row grants membership, and private content must never be
 * copied into `consentedMetadata`.
 */
export const workspaceSponsorships = sqliteTable("workspace_sponsorships", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  sponsorId: text("sponsor_id").notNull(),
  sponsorRef: text("sponsor_ref"),
  entitlementRef: text("entitlement_ref"),
  status: text("status")
    .$type<"active" | "revoked" | "expired">()
    .notNull()
    .default("active"),
  consentedMetadata: text("consented_metadata", { mode: "json" })
    .$type<ConsentedActivationMetadata>()
    .notNull()
    .default(sql`'{}'`),
  metadataVersion: integer("metadata_version").notNull().default(1),
  consentReceiptId: text("consent_receipt_id").notNull(),
  consentedAt: integer("consented_at", { mode: "timestamp" }).notNull(),
  revokedAt: integer("revoked_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
}, (t) => [
  index("idx_workspace_sponsorships_workspace").on(t.workspaceId, t.status),
  index("idx_workspace_sponsorships_sponsor").on(t.sponsorId, t.status),
  check(
    "workspace_sponsorships_status_check",
    sql`${t.status} IN ('active', 'revoked', 'expired')`,
  ),
  check(
    "workspace_sponsorships_metadata_json_check",
    sql`json_valid(${t.consentedMetadata})`,
  ),
]);

export type PlanningOnboardingState = Readonly<{
  step: "context" | "period" | "workspaces" | "review";
  periodName?: string;
  startDate?: string;
  endDate?: string;
  timezone?: string;
  workspaceNames?: readonly string[];
  primaryDate?: string;
  primaryDateLabel?: string;
}>;

/** Resumable drafts are private to their creator and expire naturally. */
export const planningOnboardingSessions = sqliteTable(
  "planning_onboarding_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contextType: text("context_type")
      .$type<PlanningPeriodContext>()
      .notNull(),
    state: text("state", { mode: "json" })
      .$type<PlanningOnboardingState>()
      .notNull(),
    status: text("status")
      .$type<"in_progress" | "completed" | "abandoned">()
      .notNull()
      .default("in_progress"),
    revision: integer("revision").notNull().default(1),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_planning_onboarding_user_status").on(t.userId, t.status),
    check(
      "planning_onboarding_context_type_check",
      sql`${t.contextType} IN ('school_year', 'semester', 'wedding_season', 'general')`,
    ),
    check(
      "planning_onboarding_state_json_check",
      sql`json_valid(${t.state})`,
    ),
    check(
      "planning_onboarding_status_check",
      sql`${t.status} IN ('in_progress', 'completed', 'abandoned')`,
    ),
  ],
);

/**
 * Workspace membership join table. Composite PK so a user can't be
 * added twice to the same workspace. Cascade on workspace OR user
 * delete keeps the join table tidy.
 */
export const workspaceMembers = sqliteTable(
  "workspace_members",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").$type<"owner" | "member">().notNull().default("member"),
    joinedAt: integer("joined_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId] }),
    // Mirror drizzle/0003_hot_indexes.sql, "my workspaces" lookups by user.
    index("idx_workspace_members_user_id").on(t.userId),
  ],
);

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id"),
  taskId: text("task_id")
    .notNull()
    .references(() => tasks.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .references(() => users.id),
  body: text("body"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  clientRequestId: text("client_request_id"),
  requestHash: text("request_hash"),
  revision: integer("revision"),
  editedAt: integer("edited_at"),
  deletedAt: integer("deleted_at"),
  rootId: text("root_id"),
  createSeq: integer("create_seq"),
}, (t) => [
  // Mirror drizzle/0003_hot_indexes.sql.
  index("idx_comments_task_id").on(t.taskId),
  index("idx_comments_user_id").on(t.userId),
  uniqueIndex("task_comments_request").on(t.taskId, t.userId, t.clientRequestId)
    .where(sql`${t.clientRequestId} IS NOT NULL`),
  uniqueIndex("task_comments_sequence").on(t.taskId, t.createSeq)
    .where(sql`${t.createSeq} IS NOT NULL`),
  index("task_comments_root").on(t.taskId, t.rootId, t.createSeq),
]);

export const taskDiscussionState = sqliteTable("task_discussion_state", {
  taskId: text("task_id").primaryKey().references(() => tasks.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  audienceEpoch: integer("audience_epoch").notNull().default(1),
  nextCreateSeq: integer("next_create_seq").notNull().default(1),
  nextChangeSeq: integer("next_change_seq").notNull().default(1),
}, (t) => [
  check("task_discussion_epoch_check", sql`${t.audienceEpoch} >= 1`),
  check("task_discussion_create_seq_check", sql`${t.nextCreateSeq} >= 1`),
  check("task_discussion_change_seq_check", sql`${t.nextChangeSeq} >= 1`),
]);

export const taskCommentChanges = sqliteTable("task_comment_changes", {
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  changeSeq: integer("change_seq").notNull(),
  kind: text("kind").$type<"create" | "edit" | "delete" | "audience">().notNull(),
  commentId: text("comment_id"),
  revision: integer("revision"),
  audienceEpoch: integer("audience_epoch").notNull(),
  happenedAtMs: integer("happened_at_ms").notNull(),
}, (t) => [
  primaryKey({ columns: [t.taskId, t.changeSeq] }),
  check("task_comment_changes_sequence_check", sql`${t.changeSeq} >= 1`),
  check("task_comment_changes_epoch_check", sql`${t.audienceEpoch} >= 1`),
]);

export const taskCommentReceipts = sqliteTable("task_comment_receipts", {
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  actorId: text("actor_id").notNull(),
  clientRequestId: text("client_request_id").notNull(),
  operation: text("operation").$type<"send" | "edit" | "delete">().notNull(),
  payloadHash: text("payload_hash").notNull(),
  commentId: text("comment_id").notNull().references(() => comments.id, { onDelete: "cascade" }),
  createSeq: integer("create_seq").notNull(),
  changeSeq: integer("change_seq").notNull(),
  revision: integer("revision").notNull(),
  committedAtMs: integer("committed_at_ms").notNull(),
}, (t) => [primaryKey({ columns: [t.taskId, t.actorId, t.clientRequestId] })]);

export const taskCommentAttention = sqliteTable("task_comment_attention", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull().unique(),
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  recipientId: text("recipient_id").notNull(),
  commentId: text("comment_id").notNull().references(() => comments.id, { onDelete: "cascade" }),
  sourceRevision: integer("source_revision").notNull(),
  rootId: text("root_id"),
  createSeq: integer("create_seq").notNull(),
  reasonBits: integer("reason_bits").notNull(),
  seenAtMs: integer("seen_at_ms"),
}, (t) => [
  uniqueIndex("task_comment_attention_source_recipient").on(t.taskId, t.recipientId, t.commentId),
  index("task_comment_attention_recipient").on(t.recipientId, t.seenAtMs, t.createSeq),
]);

export const taskCommentOutbox = sqliteTable("task_comment_outbox", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull().unique(),
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  recipientId: text("recipient_id").notNull(),
  commentId: text("comment_id").notNull().references(() => comments.id, { onDelete: "cascade" }),
  sourceRevision: integer("source_revision").notNull(),
  audienceEpoch: integer("audience_epoch").notNull(),
  state: text("state").$type<"pending" | "leased" | "delivered" | "dropped">().notNull().default("pending"),
  attemptCount: integer("attempt_count").notNull().default(0),
  nextAttemptAt: integer("next_attempt_at"),
  leaseUntil: integer("lease_until"),
  leaseToken: text("lease_token"),
  lastErrorCode: text("last_error_code"),
  createdAtMs: integer("created_at_ms").notNull(),
}, (t) => [
  uniqueIndex("task_comment_outbox_source_recipient").on(t.taskId, t.recipientId, t.commentId),
  index("task_comment_outbox_claim").on(t.state, t.nextAttemptAt),
]);

export const taskCommentMigrationReport = sqliteTable("task_comment_migration_report", {
  commentId: text("comment_id").primaryKey(),
  disposition: text("disposition").$type<"quarantined">().notNull(),
  reason: text("reason").$type<"missing_task_tenant" | "missing_author" | "tenant_mismatch">().notNull(),
  recordedAtMs: integer("recorded_at_ms").notNull(),
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"project" | "dm">().notNull(),
  lifecycle: text("lifecycle").$type<"active" | "archived">().notNull().default("active"),
  audienceEpoch: integer("audience_epoch").notNull().default(1),
  nextCreateSeq: integer("next_create_seq").notNull().default(1),
  nextChangeSeq: integer("next_change_seq").notNull().default(1),
  dmLowUserId: text("dm_low_user_id"),
  dmHighUserId: text("dm_high_user_id"),
  pairState: text("pair_state").$type<"pending" | "active" | "declined" | "blocked" | "left" | "membership_lost" | "rejoin_pending">(),
  dmRequesterId: text("dm_requester_id"),
  dmBlockedByUserId: text("dm_blocked_by_user_id"),
  dmStateBeforeBlock: text("dm_state_before_block").$type<"pending" | "active" | "declined" | "left" | "membership_lost" | "rejoin_pending">(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  uniqueIndex("conversations_one_project_room").on(t.workspaceId).where(sql`${t.kind} = 'project'`),
  uniqueIndex("conversations_one_dm_pair").on(t.workspaceId, t.dmLowUserId, t.dmHighUserId).where(sql`${t.kind} = 'dm'`),
  check("conversations_kind_check", sql`${t.kind} IN ('project', 'dm')`),
  check("conversations_lifecycle_check", sql`${t.lifecycle} IN ('active', 'archived')`),
  check("conversations_audience_epoch_check", sql`${t.audienceEpoch} >= 1`),
  check("conversations_next_create_seq_check", sql`${t.nextCreateSeq} >= 1`),
  check("conversations_next_change_seq_check", sql`${t.nextChangeSeq} >= 1`),
  check("conversations_shape_check", sql`(
    (${t.kind} = 'project' AND ${t.dmLowUserId} IS NULL AND ${t.dmHighUserId} IS NULL AND ${t.pairState} IS NULL)
    OR (${t.kind} = 'dm' AND ${t.dmLowUserId} IS NOT NULL AND ${t.dmHighUserId} IS NOT NULL
      AND ${t.dmLowUserId} < ${t.dmHighUserId} AND ${t.pairState} IS NOT NULL)
  )`),
  check("conversations_pair_state_check", sql`${t.pairState} IS NULL OR ${t.pairState} IN ('pending', 'active', 'declined', 'blocked', 'left', 'membership_lost', 'rejoin_pending')`),
]);

export const conversationParticipants = sqliteTable("conversation_participants", {
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: text("status").$type<"active" | "removed" | "membership_lost" | "rejoin_pending">().notNull(),
  consented: integer("consented", { mode: "boolean" }).notNull().default(false),
  retainsHistory: integer("retains_history", { mode: "boolean" }).notNull().default(false),
  reopenConfirmed: integer("reopen_confirmed", { mode: "boolean" }).notNull().default(false),
}, (t) => [
  primaryKey({ columns: [t.conversationId, t.userId] }),
  check("conversation_participants_status_check", sql`${t.status} IN ('active', 'removed', 'membership_lost', 'rejoin_pending')`),
]);

export const conversationDmReceipts = sqliteTable("conversation_dm_receipts", {
  actorId: text("actor_id").notNull(),
  clientRequestId: text("client_request_id").notNull(),
  operation: text("operation").$type<"request" | "accept" | "decline" | "block" | "unblock" | "leave" | "reopen">().notNull(),
  payloadHash: text("payload_hash").notNull(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  resultingState: text("resulting_state").$type<"pending" | "active" | "declined" | "blocked" | "left" | "membership_lost" | "rejoin_pending">().notNull(),
  committedAt: integer("committed_at").notNull(),
}, (t) => [primaryKey({ columns: [t.actorId, t.clientRequestId] })]);

export const conversationMessages = sqliteTable("conversation_messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => users.id),
  clientRequestId: text("client_request_id"),
  requestHash: text("request_hash"),
  rootId: text("root_id"),
  createSeq: integer("create_seq").notNull(),
  revision: integer("revision").notNull(),
  body: text("body"),
  createdAt: integer("created_at").notNull(),
  editedAt: integer("edited_at"),
  deletedAt: integer("deleted_at"),
}, (t) => [
  uniqueIndex("conversation_messages_request").on(t.conversationId, t.authorId, t.clientRequestId),
  uniqueIndex("conversation_messages_sequence").on(t.conversationId, t.createSeq),
  index("conversation_messages_root").on(t.conversationId, t.rootId, t.createSeq),
  check("conversation_messages_create_seq_check", sql`${t.createSeq} >= 1`),
  check("conversation_messages_revision_check", sql`${t.revision} >= 1`),
  check("conversation_messages_tombstone_check", sql`((${t.deletedAt} IS NULL AND ${t.body} IS NOT NULL) OR (${t.deletedAt} IS NOT NULL AND ${t.body} IS NULL))`),
]);

export const conversationChanges = sqliteTable("conversation_changes", {
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  changeSeq: integer("change_seq").notNull(),
  kind: text("kind").$type<"create" | "edit" | "delete" | "audience">().notNull(),
  messageId: text("message_id"),
  revision: integer("revision"),
  audienceEpoch: integer("audience_epoch").notNull(),
  happenedAt: integer("happened_at").notNull(),
}, (t) => [
  primaryKey({ columns: [t.conversationId, t.changeSeq] }),
  check("conversation_changes_sequence_check", sql`${t.changeSeq} >= 1`),
  check("conversation_changes_kind_check", sql`${t.kind} IN ('create', 'edit', 'delete', 'audience')`),
  check("conversation_changes_audience_epoch_check", sql`${t.audienceEpoch} >= 1`),
  check("conversation_changes_shape_check", sql`(
    (${t.kind} = 'audience' AND ${t.messageId} IS NULL AND ${t.revision} IS NULL)
    OR (${t.kind} <> 'audience' AND ${t.messageId} IS NOT NULL AND ${t.revision} IS NOT NULL)
  )`),
]);

export const conversationReceipts = sqliteTable("conversation_receipts", {
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  actorId: text("actor_id").notNull(),
  clientRequestId: text("client_request_id").notNull(),
  operation: text("operation").$type<"send" | "edit" | "delete">().notNull(),
  payloadHash: text("payload_hash").notNull(),
  messageId: text("message_id").notNull().references(() => conversationMessages.id, { onDelete: "cascade" }),
  createSeq: integer("create_seq").notNull(),
  changeSeq: integer("change_seq").notNull(),
  revision: integer("revision").notNull(),
  committedAt: integer("committed_at").notNull(),
}, (t) => [primaryKey({ columns: [t.conversationId, t.actorId, t.clientRequestId] })]);

export const conversationAttention = sqliteTable("conversation_attention", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  recipientId: text("recipient_id").notNull(),
  messageId: text("message_id").notNull(),
  rootId: text("root_id"),
  createSeq: integer("create_seq").notNull(),
  reasonBits: integer("reason_bits").notNull().default(1),
  observedAt: integer("observed_at"),
}, (t) => [
  uniqueIndex("conversation_attention_source_recipient").on(t.conversationId, t.recipientId, t.messageId),
  index("conversation_attention_recipient").on(t.recipientId, t.observedAt, t.createSeq),
]);

/** Reader-private coverage of ordinary conversation roots and opened replies. */
export const messageReadCoverage = sqliteTable("message_read_coverage", {
  userId: text("user_id").notNull(),
  sourceKind: text("source_kind").$type<"conversation" | "task_discussion">().notNull(),
  scopeId: text("scope_id").notNull(),
  rootKey: text("root_key").notNull().default(""),
  rangeStart: integer("range_start").notNull(),
  rangeEnd: integer("range_end").notNull(),
  observedAtMs: integer("observed_at_ms").notNull(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.sourceKind, t.scopeId, t.rootKey, t.rangeStart, t.rangeEnd] }),
  index("message_read_coverage_scope").on(t.userId, t.sourceKind, t.scopeId, t.rootKey, t.rangeStart, t.rangeEnd),
]);

export const conversationOutbox = sqliteTable("conversation_outbox", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id").notNull(),
  recipientId: text("recipient_id").notNull(),
  messageId: text("message_id").notNull(),
  sourceRevision: integer("source_revision").notNull().default(1),
  audienceEpoch: integer("audience_epoch").notNull().default(1),
  state: text("state").$type<"pending" | "leased" | "delivered" | "dropped">().notNull().default("pending"),
  attemptCount: integer("attempt_count").notNull().default(0),
  nextAttemptAt: integer("next_attempt_at"),
  leaseUntil: integer("lease_until"),
  leaseToken: text("lease_token"),
  lastErrorCode: text("last_error_code"),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  uniqueIndex("conversation_outbox_source_recipient").on(t.conversationId, t.recipientId, t.messageId),
  index("conversation_outbox_claim").on(t.state, t.nextAttemptAt),
]);

/** Body-free provenance for a canonical task created from reviewed conversation work. */
export const workLinks = sqliteTable("work_links", {
  id: text("id").primaryKey(),
  sourceProjectId: text("source_project_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  sourceConversationId: text("source_conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  sourceMessageId: text("source_message_id").notNull().references(() => conversationMessages.id, { onDelete: "cascade" }),
  sourceRevision: integer("source_revision").notNull(),
  sourceAudienceEpoch: integer("source_audience_epoch").notNull(),
  destinationProjectId: text("destination_project_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  taskId: text("task_id").notNull().unique().references(() => tasks.id, { onDelete: "cascade" }),
  createdBy: text("created_by").notNull().references(() => users.id),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  index("work_links_source").on(t.sourceConversationId, t.sourceMessageId),
  check("work_links_revision_check", sql`${t.sourceRevision} >= 1`),
  check("work_links_epoch_check", sql`${t.sourceAudienceEpoch} >= 1`),
]);

export const workOperationReceipts = sqliteTable("work_operation_receipts", {
  actorId: text("actor_id").notNull(),
  clientRequestId: text("client_request_id").notNull(),
  operation: text("operation").$type<"conversation_task">().notNull(),
  payloadHash: text("payload_hash").notNull(),
  sourceProjectId: text("source_project_id").notNull(),
  sourceConversationId: text("source_conversation_id"),
  destinationProjectId: text("destination_project_id").notNull(),
  taskId: text("task_id").notNull(),
  workLinkId: text("work_link_id").notNull(),
  committedAt: integer("committed_at").notNull(),
}, (t) => [
  primaryKey({ columns: [t.actorId, t.clientRequestId, t.operation] }),
  check("work_operation_receipts_operation_check", sql`${t.operation} = 'conversation_task'`),
]);

// Compile-time contract, flags drift between schema and the
// hand-written client `Task` type in src/lib/data.ts. `comments`,
// `subtaskCount`, and `subtaskDone` are excluded because they are derived
// counts populated by the query layer, not persisted columns.
type _SchemaCoversTask = keyof Omit<
  Task,
  "comments" | "subtaskCount" | "subtaskDone"
> extends keyof typeof tasks.$inferSelect
  ? true
  : never;
const _checkTask: _SchemaCoversTask = true;
void _checkTask;

// authorName is resolved via LEFT JOIN users at query time, not a column.
type _SchemaCoversComment = keyof Omit<Comment, "authorName"> extends keyof typeof comments.$inferSelect
  ? true
  : never;
const _checkComment: _SchemaCoversComment = true;
void _checkComment;

export const activities = sqliteTable("activities", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id"),
  taskId: text("task_id")
    .notNull()
    .references(() => tasks.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  kind: text("kind").$type<ActivityKind>().notNull(),
  payload: text("payload", { mode: "json" })
    .$type<ActivityPayload>()
    .notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
}, (t) => [
  // Mirror drizzle/0003_hot_indexes.sql. 0003 wrote created_at DESC;
  // drizzle 0.45 can't express index-column direction, so these are
  // plain, SQLite reverse-scans an ASC index for ORDER BY ... DESC
  // just as cheaply. push recreates the prod index without the DESC
  // qualifier once (harmless; see 0009 note).
  index("idx_activities_task_created").on(t.taskId, t.createdAt),
  index("idx_activities_ws_created").on(t.workspaceId, t.createdAt),
]);

// authorName is resolved via LEFT JOIN users at query time, not a column.
type _SchemaCoversActivity =
  keyof Omit<Activity, "authorName"> extends keyof typeof activities.$inferSelect ? true : never;
const _checkActivity: _SchemaCoversActivity = true;
void _checkActivity;

/**
 * Tiny key/value workspace metadata. Currently stores `activeDomain`
 * (set by `seedDomainAction`) so the app header can render the
 * domain-flavored workspace title alongside the seeded tasks.
 */
export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Anti-notification: only @mentions and direct blocks land here as
 * INSTANT items (rendered in the Inbox). Everything else (creates,
 * lane moves, simple updates) is intentionally NOT inserted, the
 * daily digest is the only "broadcast" channel for that activity.
 */
export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id"),
  userId: text("user_id").notNull(),
  kind: text("kind").$type<NotificationKind>().notNull(),
  /** Optional FK to the originating task. Cascades when the task is
   *  deleted so we don't leak orphan notifications. */
  taskId: text("task_id").references(() => tasks.id, {
    onDelete: "cascade",
  }),
  payload: text("payload", { mode: "json" })
    .$type<NotificationPayload>()
    .notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  /** Null = unread. */
  readAt: integer("read_at", { mode: "timestamp" }),
}, (t) => [
  // Mirror drizzle/0003_hot_indexes.sql. Inbox loads a user's
  // notifications newest-first; task delete cascades by task_id.
  index("idx_notifications_user_created").on(t.userId, t.createdAt),
  index("idx_notifications_task_id").on(t.taskId),
]);

type _SchemaCoversNotification =
  keyof Notification extends keyof typeof notifications.$inferSelect
    ? true
    : never;
const _checkNotification: _SchemaCoversNotification = true;
void _checkNotification;

/**
 * Bulk comp codes, one row per minted gift. Admin mints; users
 * redeem via /redeem/[code]. Each redemption decrements `quantity`
 * and inserts an `entitlements` row for the redeeming user.
 */
export const compCodes = sqliteTable("comp_codes", {
  code: text("code").primaryKey(),
  tier: text("tier").$type<EntitlementTier>().notNull(),
  durationDays: integer("duration_days").notNull(),
  quantity: integer("quantity").notNull(),
  redeemed: integer("redeemed").notNull().default(0),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  expiresAt: integer("expires_at", { mode: "timestamp" }),
});

type _SchemaCoversCompCode =
  keyof CompCode extends keyof typeof compCodes.$inferSelect ? true : never;
const _checkCompCode: _SchemaCoversCompCode = true;
void _checkCompCode;

/**
 * Per-user entitlements log. One user can have multiple rows over
 * time (free baseline, then a Pro purchase, then an .edu re-up).
 * Resolution = pick the highest-tier non-expired row.
 */
export const entitlements = sqliteTable("entitlements", {
  id: text("id").primaryKey(),
  /** Workspace-scoped entitlement. Pricing is per-workspace, so the
   *  same Clerk user can hold a Pro entitlement on workspace A and
   *  free baseline on workspace B. Nullable during cutover. */
  workspaceId: text("workspace_id"),
  userId: text("user_id").notNull(),
  tier: text("tier").$type<EntitlementTier>().notNull(),
  source: text("source").$type<EntitlementSource>().notNull(),
  startedAt: integer("started_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  expiresAt: integer("expires_at", { mode: "timestamp" }),
  notes: text("notes"),
  reachedBoardAt: integer("reached_board_at", { mode: "timestamp" }),
}, (t) => [
  // Mirror drizzle/0003_hot_indexes.sql. Entitlement resolution +
  // Analytics cross-repo read key off (user_id, workspace_id).
  // NB: 0003 also created idx_entitlements_notes on the free-text
  // `notes` column, deliberately NOT mirrored; it's never queried, so
  // letting push drop it is a cleanup (recorded in 0009).
  index("idx_entitlements_user_workspace").on(t.userId, t.workspaceId),
]);

type _SchemaCoversEntitlement =
  keyof Entitlement extends keyof typeof entitlements.$inferSelect
    ? true
    : never;
const _checkEntitlement: _SchemaCoversEntitlement = true;
void _checkEntitlement;

/**
 * Per-user notification preferences. One row per user; settings page
 * upserts. Stored as discrete columns rather than a JSON blob so the
 * digest cron can filter on `dailyDigest` directly without parsing.
 *
 * Defaults match the user-facing copy in the settings UI:
 *   - daily digest at 9am: ON
 *   - mention pings:        ON
 *   - non-mention comments: OFF (the anti-spam stance)
 */
export const notificationPrefs = sqliteTable("notification_prefs", {
  userId: text("user_id").primaryKey(),
  /** "Daily digest at 9am" toggle. */
  dailyDigest: integer("daily_digest", { mode: "boolean" })
    .notNull()
    .default(true),
  /** "Mention notifications" toggle, direct @-mentions and blocks. */
  mentions: integer("mentions", { mode: "boolean" }).notNull().default(true),
  /** "Comment notifications without @-mention", off by default; opt-in
   *  noise if the user is the kind who wants every reply. */
  commentReplies: integer("comment_replies", { mode: "boolean" })
    .notNull()
    .default(false),
  /** "Human nudge notifications" — allow in-app + email nudges from
   *  teammates. On by default. When 0, the sender's nudge action still
   *  records the activity row (audit trail) but skips writing a
   *  notifications row and skips the email.
   *
   *  MIGRATION REQUIRED: drizzle/0018_notification_prefs_nudges.sql */
  nudges: integer("nudges", { mode: "boolean" })
    .notNull()
    .default(true),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * User-level preferences for cross-product email cadence. Owned by
 * the new /settings/notifications surface, separate from
 * `notification_prefs` (which is in-app workspace-internal noise
 * policy). One row per user; settings page upserts. Plan-change /
 * expiry notices are always-on and not stored here.
 */
export const userPreferences = sqliteTable("user_preferences", {
  userId: text("user_id").primaryKey(),
  /** Controls sponsored-use measurement only; access is independent. */
  sponsorMeasurementEnabled: integer("sponsor_measurement_enabled", { mode: "boolean" }).notNull().default(true),
  /** Signal daily briefing email cadence. */
  dailySignalCadence: text("daily_signal_cadence")
    .$type<"off" | "weekdays" | "daily">()
    .notNull()
    .default("off"),
  /** Weekly summary email. */
  weeklySummary: text("weekly_summary")
    .$type<"off" | "mondays">()
    .notNull()
    .default("off"),
  /** IANA tz string. Optional, falls back to UTC when null. */
  timeZone: text("time_zone"),
  /** UI colour-scheme preference. Null resolves to "system".
   *  D-013: only "system" and "light" are selectable; "dark" is
   *  designed-not-shipped (operator gate). The server action enforces
   *  this allow-list so a crafted payload cannot enable dark mode. */
  themeMode: text("theme_mode"),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Read-only "magic link" share tokens. A guest with the URL
 * `/share/<token>` can view the workspace at the chosen view
 * (board/list/timeline/calendar) without signing in. Any edit or
 * comment attempt raises the progressive auth modal.
 *
 * Now extended with: time-limited expiry, mode (what guests can do),
 * a friendly label for the manage-links UI, and a redemption counter.
 */
export const shareLinks = sqliteTable("share_links", {
  /**
   * Primary key, and the stable handle the manage-links UI and the visit
   * log key off.
   *
   * E08.06 / R-033 changed what this column HOLDS, not its type or its role.
   * Rows minted from migration 0027 onward store an opaque, non-secret public
   * id (`sl_…`); the guest's secret lives only in the URL and only its sha256
   * is stored, in `tokenHash`. Rows minted before 0027 still hold the raw
   * secret here until the backfill runs — `tokenScheme` says which, per row.
   * Never render this value as a share URL.
   */
  token: text("token").primaryKey(),
  /**
   * sha256 (hex) of the guest's secret, under a unique index. Nullable only
   * for the duration of the cutover: `plaintext`-scheme rows have not been
   * backfilled yet. Once every row reads `sha256` this becomes the only way a
   * link resolves.
   */
  tokenHash: text("token_hash"),
  /**
   * Which of the two shapes above this row uses. `plaintext` = pre-0027,
   * `token` holds the secret and `tokenHash` is null. `sha256` = current.
   * The resolver reads both; the backfill script moves rows one way only.
   */
  tokenScheme: text("token_scheme")
    .$type<"plaintext" | "sha256">()
    .notNull()
    .default("plaintext"),
  /** Per-tenant boundary. Resolves which workspace the guest sees. */
  workspaceId: text("workspace_id"),
  /** Default view shown when the guest opens the link. */
  view: text("view").$type<"board" | "list" | "timeline" | "calendar">().notNull(),
  /** What guests can do at the link. `view` shows tasks; `comment`
   *  lets guests post comments; `edit` lets them mutate fields too.
   *
   *  D-020: 'comment' and 'edit' have no enforced write path — the share
   *  surface is always read-only regardless of this value. createShareLinkAction
   *  clamps new links to 'view' until a dedicated write-capability guard exists.
   *  The column is preserved so the type contract survives future implementation. */
  mode: text("mode")
    .$type<"view" | "comment" | "edit">()
    .notNull()
    .default("view"),
  /** Optional human label for the manage-links UI ("Mom's preview",
   *  "Wedding photographer"). */
  label: text("label"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  /** Optional revocation timestamp. Null = active. */
  revokedAt: integer("revoked_at", { mode: "timestamp" }),
  /** Optional time-based expiry. Null = no expiry. */
  expiresAt: integer("expires_at", { mode: "timestamp" }),
  /** Counter incremented each time the link is opened. */
  visits: integer("visits").notNull().default(0),
}, (t) => [
  // Mirror drizzle/0003_hot_indexes.sql, manage-links UI lists a
  // workspace's share links.
  index("idx_share_links_workspace_id").on(t.workspaceId),
  // Mirror drizzle/0027_share_link_token_hash.sql. UNIQUE at the index
  // level, not in arithmetic: two links can never resolve to one hash even
  // under a concurrent mint. SQLite permits many NULLs in a unique index,
  // which is what lets the not-yet-backfilled rows coexist during cutover.
  uniqueIndex("uq_share_links_token_hash").on(t.tokenHash),
]);

/**
 * Per-visit log for share links. The fast `share_links.visits`
 * counter answers "how many?"; this table answers "when?", feeds
 * the 7-day sparkline and "last visited" timestamp in the manage
 * popover. Cascades on link delete so we don't keep orphan visits.
 *
 * `userAgentHint` stores only the first 60 chars of the UA, enough
 * to coarsely tell phone-vs-desktop later without holding a full
 * fingerprint.
 */
export const shareLinkVisits = sqliteTable("share_link_visits", {
  id: text("id").primaryKey(),
  token: text("token")
    .notNull()
    .references(() => shareLinks.token, { onDelete: "cascade" }),
  visitedAt: integer("visited_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  userAgentHint: text("user_agent_hint"),
}, (t) => [
  // Mirror drizzle/0003_hot_indexes.sql, 7-day sparkline scans a
  // token's visits newest-first.
  index("idx_share_link_visits_token_at").on(t.token, t.visitedAt),
]);

/**
 * Stripe webhook idempotency. Stripe re-delivers events on transient
 * failures (every 30s for up to 3 days), and our handler is non-
 * idempotent, a re-delivered `checkout.session.completed` would
 * grant a second entitlement row. Before doing any work, the route
 * INSERTs the event id here; if the id already exists, the route
 * bails as a no-op and returns 200 (Stripe stops retrying on 200).
 *
 * The `event_id` is Stripe's stable id; the table doubles as an
 * audit log of what we've seen.
 */
export const processedWebhooks = sqliteTable("processed_webhooks", {
  /** Stripe's `evt_…` id. Primary key by stable identifier. */
  eventId: text("event_id").primaryKey(),
  /** Stripe event type for the audit log (e.g. "checkout.session.completed"). */
  eventType: text("event_type").notNull(),
  processedAt: integer("processed_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Pending workspace invites. The cycle 17 stub `inviteMemberByEmailAction`
 * enforced the member cap but didn't actually mint tokens or send
 * email; this table closes that loop. Cycle 25 wires the real flow:
 * mint a token → INSERT a row → send via Resend → user clicks
 * `/invite/{token}` → action accepts the invite, creates a
 * `workspace_members` row, deletes the pending row.
 *
 * Tokens are URL-safe random strings; expiry is 7 days from mint.
 */
/**
 * File attachments, one row per uploaded file bound to a task. The
 * actual bytes live on disk under `<repo>/.data/uploads/...` (outside
 * `public/` so the Next static handler never streams them); this row
 * stores the metadata needed to re-locate, authorize, and render the
 * file in the detail panel. Cascade on task delete drops the row;
 * the disk file is unlinked best-effort by the delete action and on
 * a periodic sweep TODO. Workspace id is denormalized for the same
 * reasons it is on `comments` / `activities`: it lets the auth check
 * in the download route filter without joining tasks.
 */
export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  /** Per-tenant boundary. Nullable during the cutover for parity with
   *  other tables that haven't been backfilled yet. */
  workspaceId: text("workspace_id"),
  taskId: text("task_id")
    .notNull()
    .references(() => tasks.id, { onDelete: "cascade" }),
  uploaderUserId: text("uploader_user_id")
    .notNull()
    .references(() => users.id),
  /** User-visible filename. Sanitized on upload but preserved for
   *  display + Content-Disposition on download. */
  filename: text("filename").notNull(),
  /** Server-relative path under `<repo>/.data/uploads/...`. Never
   *  exposed to the client, the download route streams the bytes
   *  through `/api/attachments/[id]` after re-checking auth. */
  storedPath: text("stored_path").notNull(),
  mimeType: text("mime_type").notNull(),
  /** Hard-cap 25 MB enforced server-side in the upload action. */
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

type _SchemaCoversAttachment =
  keyof Attachment extends keyof typeof attachments.$inferSelect ? true : never;
const _checkAttachment: _SchemaCoversAttachment = true;
void _checkAttachment;

/**
 * A person's durable grant to an external storage provider. Project Drive
 * asks only for Drive's `drive.file` scope, so `providerAccountId` stores the
 * stable `about.user.permissionId` returned by Drive itself. It deliberately
 * does not depend on an OpenID `sub`, which would widen the OAuth scope set.
 *
 * Refresh tokens are AES-256-GCM envelopes bound to this row's id. Access
 * tokens are request-local and must never reach this table.
 */
export const providerConnections = sqliteTable(
  "provider_connections",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    provider: text("provider").$type<"google_drive">().notNull(),
    /** Drive User.permissionId. Email is display-only and never identity. */
    providerAccountId: text("provider_account_id").notNull(),
    providerAccountEmail: text("provider_account_email"),
    /** The unshared `Signal Studio` folder created under this grant. */
    rootFolderId: text("root_folder_id").notNull(),
    refreshTokenCipher: text("refresh_token_cipher").notNull(),
    keyVersion: integer("key_version").notNull().default(1),
    scopes: text("scopes", { mode: "json" }).$type<string[]>().notNull(),
    status: text("status")
      .$type<"active" | "needs_reauth" | "revoked">()
      .notNull()
      .default("active"),
    /** One current credential generation per person/provider; history stays. */
    isCurrent: integer("is_current", { mode: "boolean" })
      .notNull()
      .default(true),
    connectedAt: integer("connected_at", { mode: "timestamp" }).notNull(),
    lastUsedAt: integer("last_used_at", { mode: "timestamp" }),
    lastErrorAt: integer("last_error_at", { mode: "timestamp" }),
    /** Local retirement is immediate; provider revocation is a separate fact. */
    revokeRequestedAt: integer("revoke_requested_at", { mode: "timestamp" }),
    revokeConfirmedAt: integer("revoke_confirmed_at", { mode: "timestamp" }),
    /** One bounded provider attempt per credential generation at a time. */
    revokeAttemptId: text("revoke_attempt_id"),
    revokeAttemptedAt: integer("revoke_attempted_at", { mode: "timestamp" }),
  },
  (t) => [
    index("idx_provider_connections_user_provider").on(
      t.userId,
      t.provider,
    ),
    uniqueIndex("idx_provider_connections_current")
      .on(t.userId, t.provider)
      .where(sql`${t.isCurrent} = 1`),
    foreignKey({
      name: "provider_connections_user_fk",
      columns: [t.userId],
      foreignColumns: [users.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    check(
      "provider_connections_key_version_check",
      sql`${t.keyVersion} >= 1`,
    ),
    check(
      "provider_connections_scopes_json_check",
      sql`json_valid(${t.scopes})`,
    ),
    check(
      "provider_connections_status_check",
      sql`${t.status} IN ('active','needs_reauth','revoked')`,
    ),
    check(
      "provider_connections_is_current_check",
      sql`${t.isCurrent} IN (0,1)`,
    ),
  ],
);

/**
 * One immutable folder generation for a workspace. Its own id — not the
 * credential id — is the generation identity, because the same owner can
 * receive a replacement folder and can leave then return. A handover inserts
 * a new row and retires the old one; it never rewrites historical identity.
 */
export const workspaceStorage = sqliteTable(
  "workspace_storage",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    connectionId: text("connection_id").notNull(),
    /** The one board folder this generation may write into. */
    folderId: text("folder_id").notNull(),
    folderWebViewLink: text("folder_web_view_link").notNull(),
    state: text("state")
      .$type<"active" | "needs_reauth" | "folder_missing" | "quota_full">()
      .notNull()
      .default("active"),
    isCurrent: integer("is_current", { mode: "boolean" })
      .notNull()
      .default(true),
  },
  (t) => [
    uniqueIndex("idx_workspace_storage_current")
      .on(t.workspaceId)
      .where(sql`${t.isCurrent} = 1`),
    // Parent key for the grant table's workspace/generation consistency FK.
    uniqueIndex("idx_workspace_storage_generation_workspace").on(
      t.id,
      t.workspaceId,
    ),
    index("idx_workspace_storage_workspace_id").on(t.workspaceId),
    index("idx_workspace_storage_connection_id").on(t.connectionId),
    foreignKey({
      name: "workspace_storage_workspace_fk",
      columns: [t.workspaceId],
      foreignColumns: [workspaces.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    foreignKey({
      name: "workspace_storage_connection_fk",
      columns: [t.connectionId],
      foreignColumns: [providerConnections.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    check(
      "workspace_storage_state_check",
      sql`${t.state} IN ('active','needs_reauth','folder_missing','quota_full')`,
    ),
    check(
      "workspace_storage_is_current_check",
      sql`${t.isCurrent} IN (0,1)`,
    ),
  ],
);

/**
 * The exact Drive permission Signal created for one member on one folder
 * generation. The generation id stays distinct even for owner A → B → A or a
 * replacement folder under the same connection.
 */
/** Immediate-child creation custody. Never reuse the root provisioning journal. */
export const projectDriveSubfolders = sqliteTable("project_drive_subfolders", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  actorUserId: text("actor_user_id").notNull(),
  storageGenerationId: text("storage_generation_id").notNull(),
  connectionId: text("connection_id").notNull(),
  providerAccountId: text("provider_account_id").notNull(),
  parentId: text("parent_id").notNull(),
  folderName: text("folder_name").notNull(),
  status: text("status").$type<"pending" | "running" | "unknown" | "complete" | "attention">().notNull(),
  attemptId: text("attempt_id"),
  leaseUntil: integer("lease_until", { mode: "timestamp_ms" }),
  createStarted: integer("create_started", { mode: "boolean" }).notNull().default(false),
  folderId: text("folder_id"),
  folderUrl: text("folder_url"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  providerDiagnostics: text("provider_diagnostics", { mode: "json" }).$type<Array<{ stage: string; outcome: string; durationMs: number }>>().notNull().default(sql`'[]'`),
  providerCallCount: integer("provider_call_count").notNull().default(0),
  providerDurationMs: integer("provider_duration_ms").notNull().default(0),
}, (t) => [
  uniqueIndex("idx_project_drive_subfolder_name").on(t.storageGenerationId, t.folderName),
  index("idx_project_drive_subfolder_workspace").on(t.workspaceId),
  foreignKey({ columns: [t.workspaceId], foreignColumns: [workspaces.id] }).onDelete("restrict"),
  foreignKey({ columns: [t.storageGenerationId, t.workspaceId], foreignColumns: [workspaceStorage.id, workspaceStorage.workspaceId] }).onDelete("restrict"),
  foreignKey({ columns: [t.connectionId], foreignColumns: [providerConnections.id] }).onDelete("restrict"),
  check("project_drive_subfolder_status", sql`${t.status} IN ('pending','running','unknown','complete','attention')`),
  check("project_drive_subfolder_name", sql`length(${t.folderName}) BETWEEN 1 AND 100 AND ${t.folderName} = trim(${t.folderName})`),
  check("project_drive_subfolder_started", sql`${t.createStarted} IN (0,1)`),
  check("project_drive_subfolder_diagnostics", sql`json_valid(${t.providerDiagnostics}) AND json_type(${t.providerDiagnostics}) = 'array'`),
  check("project_drive_subfolder_receipt", sql`(${t.status} != 'complete' OR (${t.folderId} IS NOT NULL AND ${t.folderUrl} IS NOT NULL)) AND ((${t.folderId} IS NULL) = (${t.folderUrl} IS NULL))`),
]);

export const driveFolderGrants = sqliteTable(
  "drive_folder_grants",
  {
    storageGenerationId: text("storage_generation_id").notNull(),
    workspaceId: text("workspace_id").notNull(),
    userId: text("user_id").notNull(),
    permissionId: text("permission_id").notNull(),
    grantedEmail: text("granted_email").notNull(),
    role: text("role").$type<"writer" | "reader">().notNull(),
    grantedAt: integer("granted_at", { mode: "timestamp" }).notNull(),
    revokePending: integer("revoke_pending", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (t) => [
    primaryKey({ columns: [t.storageGenerationId, t.userId] }),
    index("idx_drive_folder_grants_workspace_generation").on(
      t.workspaceId,
      t.storageGenerationId,
    ),
    foreignKey({
      name: "drive_folder_grants_storage_fk",
      columns: [t.storageGenerationId, t.workspaceId],
      foreignColumns: [workspaceStorage.id, workspaceStorage.workspaceId],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    foreignKey({
      name: "drive_folder_grants_user_fk",
      columns: [t.userId],
      foreignColumns: [users.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    check(
      "drive_folder_grants_role_check",
      sql`${t.role} IN ('writer','reader')`,
    ),
    check(
      "drive_folder_grants_revoke_pending_check",
      sql`${t.revokePending} IN (0,1)`,
    ),
  ],
);

export type ProjectDriveOperationKind =
  | "folder_provision"
  | "grant_create"
  | "folder_rename"
  | "project_delete"
  | "storage_handover";

export type ProjectDriveOperationStatus =
  | "pending"
  | "running"
  | "retry_wait"
  | "manual_attention"
  | "succeeded"
  | "cancelled";

export type ProjectDriveOperationErrorCode =
  | "ambiguous_provider_result"
  | "cannot_invite_non_google_user"
  | "connection_not_current"
  | "folder_missing"
  | "grant_not_found"
  | "network_error"
  | "permission_denied"
  | "provider_conflict"
  | "provider_unavailable"
  | "quota_full"
  | "rate_limited"
  | "reauth_required"
  | "repair_incomplete"
  | "workspace_changed";

/**
 * Durable intent and recovery receipts for split database/Drive operations.
 * The row exists before a provider call; it stores only stable provider ids
 * and normalized error codes afterwards. Tokens, provider response bodies and
 * resumable-upload session URLs must never be written here.
 *
 * `targetStorageGenerationId` deliberately has no FK. It reserves the next
 * immutable generation before Drive returns a folder id, when the required
 * `workspaceStorage` row cannot exist yet. `storageGenerationId` names an
 * already-created generation and is workspace-coupled by a composite FK.
 *
 * Grant revoke repair is not duplicated here: `driveFolderGrants` already
 * owns the exact permission id and `revokePending` is its single queue. A
 * project-delete operation is likewise intent, not a lasting tombstone. Once
 * all provider/grant work succeeds, delete that row in the same final database
 * transaction that deletes the workspace; its RESTRICT FK forces that order.
 */
export const projectDriveOperations = sqliteTable(
  "project_drive_operations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    operationKind: text("operation_kind")
      .$type<ProjectDriveOperationKind>()
      .notNull(),
    status: text("status")
      .$type<ProjectDriveOperationStatus>()
      .notNull()
      .default("pending"),
    /** SHA-256 of a versioned, operation-specific canonical tuple. */
    dedupeKey: text("dedupe_key").notNull(),
    /** Target credential for folder provision or handover. */
    connectionId: text("connection_id"),
    /** Existing generation for a grant, rename, or handover source. */
    storageGenerationId: text("storage_generation_id"),
    /** Reserved generation created before its workspaceStorage row. */
    targetStorageGenerationId: text("target_storage_generation_id"),
    subjectUserId: text("subject_user_id"),
    granteeEmail: text("grantee_email"),
    grantRole: text("grant_role").$type<"writer" | "reader">(),
    workspaceRevision: integer("workspace_revision"),
    /** Stable folder receipt; never an access capability. */
    providerFolderId: text("provider_folder_id"),
    providerFolderWebViewLink: text("provider_folder_web_view_link"),
    /** Exact permission receipt required for grant recovery/revocation. */
    providerPermissionId: text("provider_permission_id"),
    /** Also serves as the fencing token for a claimed attempt. */
    attemptCount: integer("attempt_count").notNull().default(0),
    lastAttemptAt: integer("last_attempt_at", { mode: "timestamp" }),
    nextAttemptAt: integer("next_attempt_at", { mode: "timestamp" }),
    leaseExpiresAt: integer("lease_expires_at", { mode: "timestamp" }),
    lastErrorCode: text("last_error_code").$type<ProjectDriveOperationErrorCode>(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (t) => [
    uniqueIndex("idx_project_drive_operations_dedupe").on(t.dedupeKey),
    uniqueIndex("idx_project_drive_operations_target_generation")
      .on(t.targetStorageGenerationId)
      .where(sql`${t.targetStorageGenerationId} IS NOT NULL`),
    index("idx_project_drive_operations_workspace_status").on(
      t.workspaceId,
      t.status,
      t.operationKind,
    ),
    index("idx_project_drive_operations_ready")
      .on(t.status, t.nextAttemptAt, t.leaseExpiresAt, t.createdAt)
      .where(sql`${t.status} IN ('pending','running','retry_wait')`),
    index("idx_project_drive_operations_connection")
      .on(t.connectionId)
      .where(sql`${t.connectionId} IS NOT NULL`),
    index("idx_project_drive_operations_storage")
      .on(t.storageGenerationId, t.workspaceId)
      .where(sql`${t.storageGenerationId} IS NOT NULL`),
    index("idx_project_drive_operations_subject_user")
      .on(t.subjectUserId)
      .where(sql`${t.subjectUserId} IS NOT NULL`),
    foreignKey({
      name: "project_drive_operations_workspace_fk",
      columns: [t.workspaceId],
      foreignColumns: [workspaces.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    foreignKey({
      name: "project_drive_operations_connection_fk",
      columns: [t.connectionId],
      foreignColumns: [providerConnections.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    foreignKey({
      name: "project_drive_operations_storage_fk",
      columns: [t.storageGenerationId, t.workspaceId],
      foreignColumns: [workspaceStorage.id, workspaceStorage.workspaceId],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    foreignKey({
      name: "project_drive_operations_subject_user_fk",
      columns: [t.subjectUserId],
      foreignColumns: [users.id],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    check(
      "project_drive_operations_kind_check",
      sql`${t.operationKind} IN ('folder_provision','grant_create','folder_rename','project_delete','storage_handover')`,
    ),
    check(
      "project_drive_operations_status_check",
      sql`${t.status} IN ('pending','running','retry_wait','manual_attention','succeeded','cancelled')`,
    ),
    check(
      "project_drive_operations_dedupe_key_check",
      sql`length(${t.dedupeKey}) = 64 AND ${t.dedupeKey} = lower(${t.dedupeKey}) AND ${t.dedupeKey} NOT GLOB '*[^0-9a-f]*'`,
    ),
    check(
      "project_drive_operations_error_code_check",
      sql`${t.lastErrorCode} IS NULL OR ${t.lastErrorCode} IN ('ambiguous_provider_result','cannot_invite_non_google_user','connection_not_current','folder_missing','grant_not_found','network_error','permission_denied','provider_conflict','provider_unavailable','quota_full','rate_limited','reauth_required','repair_incomplete','workspace_changed')`,
    ),
    check(
      "project_drive_operations_attempt_check",
      sql`typeof(${t.attemptCount}) = 'integer'
        AND ${t.attemptCount} >= 0
        AND ((${t.attemptCount} = 0 AND ${t.lastAttemptAt} IS NULL)
          OR (${t.attemptCount} > 0 AND ${t.lastAttemptAt} IS NOT NULL))
        AND (${t.lastAttemptAt} IS NULL OR ${t.lastAttemptAt} >= ${t.createdAt})
        AND (${t.nextAttemptAt} IS NULL OR ${t.nextAttemptAt} >= ${t.lastAttemptAt})
        AND (${t.leaseExpiresAt} IS NULL OR ${t.leaseExpiresAt} >= ${t.lastAttemptAt})`,
    ),
    check(
      "project_drive_operations_integer_type_check",
      sql`typeof(${t.createdAt}) = 'integer' AND ${t.createdAt} >= 0
        AND typeof(${t.updatedAt}) = 'integer' AND ${t.updatedAt} >= 0
        AND (${t.lastAttemptAt} IS NULL OR
          (typeof(${t.lastAttemptAt}) = 'integer' AND ${t.lastAttemptAt} >= 0))
        AND (${t.nextAttemptAt} IS NULL OR
          (typeof(${t.nextAttemptAt}) = 'integer' AND ${t.nextAttemptAt} >= 0))
        AND (${t.leaseExpiresAt} IS NULL OR
          (typeof(${t.leaseExpiresAt}) = 'integer' AND ${t.leaseExpiresAt} >= 0))
        AND (${t.completedAt} IS NULL OR
          (typeof(${t.completedAt}) = 'integer' AND ${t.completedAt} >= 0))`,
    ),
    check(
      "project_drive_operations_status_time_check",
      sql`(${t.status} = 'pending'
          AND ${t.leaseExpiresAt} IS NULL
          AND ${t.nextAttemptAt} IS NULL
          AND ${t.completedAt} IS NULL)
        OR (${t.status} = 'running'
          AND ${t.attemptCount} > 0
          AND ${t.leaseExpiresAt} IS NOT NULL
          AND ${t.nextAttemptAt} IS NULL
          AND ${t.completedAt} IS NULL)
        OR (${t.status} = 'retry_wait'
          AND ${t.attemptCount} > 0
          AND ${t.leaseExpiresAt} IS NULL
          AND ${t.nextAttemptAt} IS NOT NULL
          AND ${t.lastErrorCode} IS NOT NULL
          AND ${t.completedAt} IS NULL)
        OR (${t.status} = 'manual_attention'
          AND ${t.attemptCount} > 0
          AND ${t.leaseExpiresAt} IS NULL
          AND ${t.nextAttemptAt} IS NULL
          AND ${t.lastErrorCode} IS NOT NULL
          AND ${t.completedAt} IS NULL)
        OR (${t.status} IN ('succeeded','cancelled')
          AND (${t.status} = 'cancelled' OR ${t.attemptCount} > 0)
          AND ${t.leaseExpiresAt} IS NULL
          AND ${t.nextAttemptAt} IS NULL
          AND ${t.completedAt} IS NOT NULL)`,
    ),
    check(
      "project_drive_operations_timestamp_check",
      sql`${t.updatedAt} >= ${t.createdAt}
        AND (${t.completedAt} IS NULL OR ${t.completedAt} >= ${t.createdAt})`,
    ),
    check(
      "project_drive_operations_folder_receipt_check",
      sql`(${t.providerFolderId} IS NULL AND ${t.providerFolderWebViewLink} IS NULL)
        OR (${t.providerFolderId} IS NOT NULL
          AND length(trim(${t.providerFolderId})) > 0
          AND ${t.providerFolderWebViewLink} IS NOT NULL
          AND length(trim(${t.providerFolderWebViewLink})) > 0)`,
    ),
    check(
      "project_drive_operations_email_check",
      sql`${t.granteeEmail} IS NULL OR (
        length(${t.granteeEmail}) BETWEEN 3 AND 320
        AND ${t.granteeEmail} = lower(trim(${t.granteeEmail}))
        AND instr(${t.granteeEmail}, '@') > 1
        AND substr(${t.granteeEmail}, -1) <> '@')`,
    ),
    check(
      "project_drive_operations_grant_role_check",
      sql`${t.grantRole} IS NULL OR ${t.grantRole} IN ('writer','reader')`,
    ),
    check(
      "project_drive_operations_revision_check",
      sql`${t.workspaceRevision} IS NULL OR (
        typeof(${t.workspaceRevision}) = 'integer'
        AND ${t.workspaceRevision} >= 1)`,
    ),
    check(
      "project_drive_operations_kind_shape_check",
      sql`(${t.operationKind} = 'folder_provision'
          AND ${t.connectionId} IS NOT NULL
          AND ${t.storageGenerationId} IS NULL
          AND ${t.targetStorageGenerationId} IS NOT NULL
          AND ${t.subjectUserId} IS NULL
          AND ${t.granteeEmail} IS NULL
          AND ${t.grantRole} IS NULL
          AND ${t.workspaceRevision} IS NULL
          AND ${t.providerPermissionId} IS NULL)
        OR (${t.operationKind} = 'grant_create'
          AND ${t.connectionId} IS NULL
          AND ${t.storageGenerationId} IS NOT NULL
          AND ${t.targetStorageGenerationId} IS NULL
          AND ${t.subjectUserId} IS NOT NULL
          AND ${t.granteeEmail} IS NOT NULL
          AND ${t.grantRole} IS NOT NULL
          AND ${t.workspaceRevision} IS NULL
          AND ${t.providerFolderId} IS NULL
          AND ${t.providerFolderWebViewLink} IS NULL)
        OR (${t.operationKind} = 'folder_rename'
          AND ${t.connectionId} IS NULL
          AND ${t.storageGenerationId} IS NOT NULL
          AND ${t.targetStorageGenerationId} IS NULL
          AND ${t.subjectUserId} IS NULL
          AND ${t.granteeEmail} IS NULL
          AND ${t.grantRole} IS NULL
          AND ${t.workspaceRevision} IS NOT NULL
          AND ${t.providerFolderId} IS NULL
          AND ${t.providerFolderWebViewLink} IS NULL
          AND ${t.providerPermissionId} IS NULL)
        OR (${t.operationKind} = 'project_delete'
          AND ${t.connectionId} IS NULL
          AND ${t.storageGenerationId} IS NULL
          AND ${t.targetStorageGenerationId} IS NULL
          AND ${t.subjectUserId} IS NULL
          AND ${t.granteeEmail} IS NULL
          AND ${t.grantRole} IS NULL
          AND ${t.workspaceRevision} IS NULL
          AND ${t.providerFolderId} IS NULL
          AND ${t.providerFolderWebViewLink} IS NULL
          AND ${t.providerPermissionId} IS NULL)
        OR (${t.operationKind} = 'storage_handover'
          AND ${t.connectionId} IS NOT NULL
          AND ${t.storageGenerationId} IS NOT NULL
          AND ${t.targetStorageGenerationId} IS NOT NULL
          AND ${t.targetStorageGenerationId} <> ${t.storageGenerationId}
          AND ${t.subjectUserId} IS NULL
          AND ${t.granteeEmail} IS NULL
          AND ${t.grantRole} IS NULL
          AND ${t.workspaceRevision} IS NULL
          AND ${t.providerPermissionId} IS NULL)`,
    ),
    check(
      "project_drive_operations_terminal_receipt_check",
      sql`${t.status} <> 'succeeded'
        OR (${t.operationKind} IN ('folder_provision','storage_handover')
          AND ${t.providerFolderId} IS NOT NULL)
        OR (${t.operationKind} = 'grant_create'
          AND ${t.providerPermissionId} IS NOT NULL
          AND length(trim(${t.providerPermissionId})) > 0)
        OR ${t.operationKind} IN ('folder_rename','project_delete')`,
    ),
    check(
      "project_drive_operations_cancelled_receipt_check",
      sql`${t.status} <> 'cancelled' OR (
        ${t.providerFolderId} IS NULL
        AND ${t.providerFolderWebViewLink} IS NULL
        AND ${t.providerPermissionId} IS NULL)`,
    ),
  ],
);

/**
 * Unified resource model. Absorbs file attachments (kind='upload') and
 * external links (kind='link') into one read layer.
 *
 * Uploads keep writing `attachments` (unchanged upload path); this table
 * is backfilled from attachments at migration time and unified at the
 * read layer until Phase 9 retires attachments. New external links write
 * only here.
 *
 * No runtime FK cascade — libSQL over Turso stateless HTTP does not fire
 * them reliably. Cascade deletes are hand-wired in removeTaskAction,
 * account-erasure.ts, and removeResourceAction.
 */
export const resources = sqliteTable("resources", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  taskId: text("task_id").notNull(),
  /** 'upload' = file attachment; 'link' = external URL. */
  kind: text("kind").$type<"upload" | "link">().notNull(),
  /** Provider slug: 'file' | 'google_doc' | 'google_sheet' | 'google_slides'
   *  | 'drive' | 'figma' | 'github' | 'url'. */
  provider: text("provider").notNull(),
  /** Optional provider-native identifier (e.g. Figma file key). */
  externalId: text("external_id"),
  /** Which byte store owns this resource. Existing rows remain Signal-native. */
  storage: text("storage")
    .$type<"signal" | "drive">()
    .notNull()
    .default("signal"),
  /** Selects the immutable folder generation; the connection is derived. */
  storageGenerationId: text("storage_generation_id").references(
    () => workspaceStorage.id,
    { onDelete: "restrict", onUpdate: "cascade" },
  ),
  /** Provider/disk location when a resource needs one; never client-trusted. */
  storedPath: text("stored_path"),
  title: text("title").notNull(),
  url: text("url"),
  mimeType: text("mime_type"),
  sizeBytes: integer("size_bytes"),
  thumbnail: text("thumbnail"),
  addedByUserId: text("added_by_user_id"),
  /** Unix epoch seconds. Stored as integer to match the attachments
   *  created_at column type exactly (avoids mode mismatch in the union). */
  addedAt: integer("added_at").notNull(),
  refreshedAt: integer("refreshed_at"),
  /** 'ok' | 'legacy' | 'pending' | 'unavailable'. 'legacy' = backfilled
   *  upload whose cloud URL is not yet known; bytes may still exist on
   *  local disk. */
  accessState: text("access_state").notNull().default("ok"),
  /** 1 when the resource bytes count against the workspace storage quota. */
  countsAgainstStorage: integer("counts_against_storage").notNull().default(0),
}, (t) => [
  index("idx_resources_task_id").on(t.taskId),
  index("idx_resources_workspace_id").on(t.workspaceId),
  index("idx_resources_workspace_storage_generation")
    .on(t.workspaceId, t.storageGenerationId)
    .where(sql`${t.storageGenerationId} IS NOT NULL`),
  check(
    "resources_kind_check",
    sql`${t.kind} IN ('upload','link')`,
  ),
  check(
    "resources_storage_check",
    sql`${t.storage} IN ('signal','drive')`,
  ),
  check(
    "resources_storage_generation_check",
    sql`(${t.storage} = 'signal' AND ${t.storageGenerationId} IS NULL)
      OR (${t.storage} = 'drive' AND ${t.storageGenerationId} IS NOT NULL)`,
  ),
]);

export const pendingInvites = sqliteTable("pending_invites", {
  /** URL-safe random token, also the primary key. */
  token: text("token").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  /** Email the invite was sent to (lowercased). Used to validate
   *  the accepter's email matches at /invite/[token] redemption. */
  email: text("email").notNull(),
  /** User who minted the invite. */
  invitedByUserId: text("invited_by_user_id").notNull(),
  /** Role to grant the invitee on accept. Validated server-side and
   *  clamped to 'member' | 'owner'. Added in migration 0019 (D-018). */
  role: text("role").$type<"member" | "owner">().notNull().default("member"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  /** 7 days from createdAt. */
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  /** Unix epoch seconds of the last invite email send. Used to enforce
   *  the 1-per-hour resend cooldown. Added in migration 0019 (D-019). */
  lastSentAt: integer("last_sent_at"),
  /** Set when redeemed, keeps the row as an audit trail rather than
   *  deleting. Null = pending. */
  acceptedAt: integer("accepted_at", { mode: "timestamp" }),
  acceptedByUserId: text("accepted_by_user_id"),
});

/**
 * Workspace-scoped audit event log. Stores invite sent/accepted events and
 * future workspace-level actions. Added in migration 0019 (D-019).
 *
 * Rationale: activities.taskId is NOT NULL (a hot-path table invariant); it
 * cannot hold workspace-scoped events without a schema change that would
 * require a full table rebuild on the production hot path. This additive table
 * avoids that. See agent report phase2-opus-invite-security-review.md.
 */
export const workspaceEvents = sqliteTable("workspace_events", {
  /** CSPRNG UUID or nanoid, generated by the writer. */
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  /** Optional: the user who triggered the event. */
  userId: text("user_id"),
  /** Event type: 'inviteSent' | 'inviteAccepted' | future kinds. */
  kind: text("kind").notNull(),
  /** JSON payload. No PII in the payload (email addresses excluded).
   *  Payload shape per kind: inviteSent = {role}, inviteAccepted = {userId, role}. */
  payload: text("payload").notNull().default("{}"),
  /** Unix epoch seconds. Integer to stay consistent with the schema
   *  convention for audit timestamps on this database. */
  createdAt: integer("created_at").notNull(),
}, (t) => [
  index("idx_workspace_events_workspace_created").on(t.workspaceId, t.createdAt),
]);

// ── Venue console (ADR-009). No column references users: erasure is explicit and never blocked. ──
const DAY = "'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'";

export const organisations = sqliteTable("organisations", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"venue">().notNull().default("venue"),
  sponsorId: text("sponsor_id").notNull(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  environment: text("environment").$type<"internal_test" | "production">().notNull(),
  standing: text("standing").$type<"pilot" | "active" | "payment_due" | "cancelled">().notNull(),
  allowance: integer("allowance").notNull(),
  eligibilityKind: text("eligibility_kind").$type<"standard" | "founding" | "pilot">().notNull(),
  eligibilityStartsAt: integer("eligibility_starts_at").notNull(),
  eligibilityEndsAt: integer("eligibility_ends_at").notNull(),
  termsRevision: integer("terms_revision").notNull(),
  provisionHash: text("provision_hash").notNull(),
  joinedOn: text("joined_on").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, t => [
  uniqueIndex("organisations_sponsor_unique").on(t.sponsorId),
  uniqueIndex("organisations_slug_unique").on(t.slug),
  check("organisation_id_shape", sql.raw("id GLOB 'org_*' AND length(id)=28 AND substr(id,5) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_kind", sql.raw("length(kind) BETWEEN 1 AND 24 AND kind NOT GLOB '*[^a-z_]*'")),
  check("organisation_sponsor_id", sql.raw("length(sponsor_id) BETWEEN 1 AND 96 AND sponsor_id NOT GLOB '*[^A-Za-z0-9_-]*'")),
  check("organisation_slug", sql.raw("length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug NOT GLOB '-*' AND slug NOT GLOB '*-' AND slug NOT GLOB '*--*'")),
  check("organisation_name", sql.raw("length(name) BETWEEN 1 AND 160")),
  check("organisation_environment", sql.raw("environment IN ('internal_test','production')")),
  check("organisation_standing", sql.raw("standing IN ('pilot','active','payment_due','cancelled')")),
  check("organisation_allowance", sql.raw("allowance BETWEEN 0 AND 10000")),
  check("organisation_eligibility_kind", sql.raw("eligibility_kind IN ('standard','founding','pilot')")),
  check("organisation_eligibility_window", sql.raw("typeof(eligibility_starts_at)='integer' AND typeof(eligibility_ends_at)='integer' AND eligibility_starts_at > 0 AND eligibility_ends_at > eligibility_starts_at AND eligibility_ends_at <= 8000000000000000")),
  check("organisation_terms_revision", sql.raw("typeof(terms_revision)='integer' AND terms_revision BETWEEN 1 AND 2147483647")),
  check("organisation_provision_hash", sql.raw("length(provision_hash)=64 AND provision_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_joined_on", sql.raw(`joined_on GLOB ${DAY}`)),
  check("organisation_times", sql.raw("created_at > 0 AND updated_at >= created_at")),
]);

export const organisationMembers = sqliteTable("organisation_members", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  userId: text("user_id").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  createdAt: integer("created_at").notNull(),
}, t => [
  uniqueIndex("organisation_members_user_unique").on(t.userId),
  index("idx_organisation_members_organisation").on(t.organisationId, t.role),
  check("organisation_member_id_shape", sql.raw("id GLOB 'om_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_member_user", sql.raw("length(user_id) BETWEEN 1 AND 128")),
  check("organisation_member_role", sql.raw("role IN ('owner','coordinator','viewer')")),
  check("organisation_member_time", sql.raw("created_at > 0")),
]);

export const organisationInvitations = sqliteTable("organisation_invitations", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  email: text("email").notNull(),
  role: text("role").$type<"owner" | "coordinator" | "viewer">().notNull(),
  tokenHash: text("token_hash").notNull(),
  invitedByKind: text("invited_by_kind").$type<"member" | "hq">().notNull(),
  invitedByUserId: text("invited_by_user_id"),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  lastSentAt: integer("last_sent_at"),
  sendClaimedAt: integer("send_claimed_at"),
}, t => [
  uniqueIndex("organisation_invitations_token_unique").on(t.tokenHash),
  uniqueIndex("organisation_invitations_address_unique").on(t.organisationId, t.email),
  check("organisation_invitation_id_shape", sql.raw("id GLOB 'oi_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_invitation_email", sql.raw("length(email) BETWEEN 3 AND 254 AND email = lower(email) AND email LIKE '%_@_%' AND email NOT GLOB '*[ ]*'")),
  check("organisation_invitation_role", sql.raw("role IN ('owner','coordinator','viewer')")),
  check("organisation_invitation_token_hash", sql.raw("length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_invitation_inviter", sql.raw("invited_by_kind IN ('member','hq') AND (invited_by_user_id IS NULL OR invited_by_kind='member')")),
  check("organisation_invitation_times", sql.raw("created_at > 0 AND expires_at > created_at AND (last_sent_at IS NULL OR last_sent_at >= created_at)")),
  check("organisation_invitation_send_claim", sql.raw("send_claimed_at IS NULL OR send_claimed_at >= created_at")),
]);

export const organisationPlans = sqliteTable("organisation_plans", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  issuanceId: text("issuance_id").notNull(),
  licenceCodeId: text("licence_code_id").notNull(),
  requestKey: text("request_key").notNull(),
  requestOrdinal: integer("request_ordinal").notNull(),
  requestHash: text("request_hash").notNull(),
  label: text("label").notNull(),
  weddingDate: text("wedding_date"),
  delivery: text("delivery").$type<"email" | "code">().notNull(),
  recipientEmail: text("recipient_email"),
  sendState: text("send_state").$type<"none" | "sent" | "failed">().notNull().default("none"),
  sendAttemptId: text("send_attempt_id"),
  sendClaimedAt: integer("send_claimed_at"),
  lastSentAt: integer("last_sent_at"),
  sendFailedAt: integer("send_failed_at"),
  createdAt: integer("created_at").notNull(),
  withdrawnAt: integer("withdrawn_at"),
  startObservedAt: integer("start_observed_at"),
  startedOn: text("started_on"),
}, t => [
  uniqueIndex("organisation_plans_request_unique").on(t.organisationId, t.requestKey, t.requestOrdinal),
  uniqueIndex("organisation_plans_licence_code_unique").on(t.licenceCodeId),
  uniqueIndex("organisation_plans_issuance_unique").on(t.issuanceId),
  uniqueIndex("organisation_plans_scope_unique").on(t.organisationId, t.id),
  index("idx_organisation_plans_organisation").on(t.organisationId, t.createdAt),
  check("organisation_plan_id_shape", sql.raw("id GLOB 'op_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_plan_issuance_id", sql.raw("issuance_id GLOB 'vi-*' AND length(issuance_id)=35")),
  check("organisation_plan_licence_code_id", sql.raw("licence_code_id GLOB 'vlc-*' AND length(licence_code_id)=36")),
  check("organisation_plan_request_key", sql.raw("length(request_key) BETWEEN 16 AND 128 AND request_key NOT GLOB '*[^A-Za-z0-9_-]*'")),
  check("organisation_plan_request_ordinal", sql.raw("request_ordinal BETWEEN 0 AND 24")),
  check("organisation_plan_request_hash", sql.raw("length(request_hash)=64 AND request_hash NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_plan_label", sql.raw("length(label) BETWEEN 1 AND 80 AND upper(label) NOT GLOB '*VENUE-?????-?????*'")),
  check("organisation_plan_wedding_date", sql.raw(`wedding_date IS NULL OR wedding_date GLOB ${DAY}`)),
  check("organisation_plan_delivery", sql.raw("delivery IN ('email','code')")),
  check("organisation_plan_recipient", sql.raw("recipient_email IS NULL OR (delivery='email' AND length(recipient_email) BETWEEN 3 AND 254 AND recipient_email = lower(recipient_email) AND recipient_email LIKE '%_@_%')")),
  check("organisation_plan_send_state", sql.raw("send_state IN ('none','sent','failed') AND (delivery='email' OR send_state='none')")),
  check("organisation_plan_send_claim", sql.raw("(send_attempt_id IS NULL) = (send_claimed_at IS NULL)")),
  check("organisation_plan_started", sql.raw(`started_on IS NULL OR (start_observed_at IS NOT NULL AND started_on GLOB ${DAY})`)),
  check("organisation_plan_one_end", sql.raw("withdrawn_at IS NULL OR start_observed_at IS NULL")),
  check("organisation_plan_times", sql.raw("created_at > 0 AND (withdrawn_at IS NULL OR withdrawn_at >= created_at) AND (start_observed_at IS NULL OR start_observed_at >= created_at)")),
]);

export const organisationEvents = sqliteTable("organisation_events", {
  id: text("id").primaryKey(),
  organisationId: text("organisation_id").notNull().references(() => organisations.id),
  kind: text("kind").notNull(),
  actorKind: text("actor_kind").$type<"member" | "hq" | "system" | "couple">().notNull(),
  actorUserId: text("actor_user_id"),
  subjectUserId: text("subject_user_id"),
  planId: text("plan_id"),
  payload: text("payload").notNull().default("{}"),
  occurredOn: text("occurred_on"),
  createdAt: integer("created_at").notNull(),
}, t => [
  foreignKey({ name: "organisation_event_plan_scope", columns: [t.organisationId, t.planId], foreignColumns: [organisationPlans.organisationId, organisationPlans.id] }),
  index("idx_organisation_events_organisation").on(t.organisationId, t.createdAt, t.id),
  index("idx_organisation_events_plan").on(t.planId),
  uniqueIndex("organisation_events_started_unique").on(t.planId).where(sql.raw("kind='plan_redeemed'")),
  uniqueIndex("organisation_events_withdrawn_unique").on(t.planId).where(sql.raw("kind='plan_withdrawn'")),
  check("organisation_event_id_shape", sql.raw("id GLOB 'oe_*' AND length(id)=27 AND substr(id,4) NOT GLOB '*[^0-9a-f]*'")),
  check("organisation_event_kind", sql.raw("length(kind) BETWEEN 3 AND 32 AND kind NOT GLOB '*[^a-z_]*'")),
  check("organisation_event_actor", sql.raw("actor_kind IN ('member','hq','system','couple') AND (actor_user_id IS NULL OR actor_kind='member')")),
  check("organisation_event_couple", sql.raw("(actor_kind='couple') = (kind='plan_redeemed')")),
  check("organisation_event_subject", sql.raw("subject_user_id IS NULL OR kind IN ('staff_role_changed','staff_removed')")),
  check("organisation_event_plan", sql.raw("kind NOT GLOB 'plan_*' OR plan_id IS NOT NULL")),
  check("organisation_event_payload", sql.raw("json_valid(payload) AND json_type(payload)='object' AND length(payload) <= 69 AND payload NOT GLOB '*[^a-zA-Z0-9_{}\":,]*'")),
  check("organisation_event_day", sql.raw(`(occurred_on IS NULL) = (kind <> 'plan_redeemed') AND (occurred_on IS NULL OR occurred_on GLOB ${DAY})`)),
  check("organisation_event_time", sql.raw("created_at > 0")),
]);

/**
 * New Event checkout proof and its one immutable settlement outcome.
 * No historical adoption. A paid_undesignated receipt never grants authority.
 * Project deletion removes these facts. Purchaser erasure strips identifying
 * bindings and retains only the surviving project effect, never positive cover.
 */
export const eventPurchaseDesignations = sqliteTable("event_purchase_designations", {
  id: text("id").primaryKey(),
  purchaserUserId: text("purchaser_user_id").references(() => users.id, { onDelete: "set null" }),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  checkoutAuthorizedAt: integer("checkout_authorized_at", { mode: "timestamp" }),
  providerReference: text("provider_reference"),
  settledAt: integer("settled_at", { mode: "timestamp" }),
  originalExpiresAt: integer("original_expires_at", { mode: "timestamp" }),
  designation: text("designation").$type<"pending" | "designated" | "paid_undesignated">().notNull().default("pending"),
  reason: text("reason").$type<"owner_changed" | "membership_removed" | "project_archived" | "project_deleting">(),
  settlementAuthorizedAt: integer("settlement_authorized_at", { mode: "timestamp" }),
  revoked: integer("revoked", { mode: "boolean" }).notNull().default(false),
}, table => [
  uniqueIndex("event_purchase_reference_unique").on(table.providerReference).where(sql.raw("provider_reference IS NOT NULL")),
  index("event_purchase_project_idx").on(table.workspaceId),
  check("event_checkout_time", sql.raw("checkout_authorized_at > 0")),
  check("event_designation_state", sql.raw("designation IN ('pending','designated','paid_undesignated')")),
  check("event_designation_reason", sql.raw("reason IN ('owner_changed','membership_removed','project_archived','project_deleting')")),
  check("event_revoked_boolean", sql.raw("revoked IN (0,1)")),
  check("event_reference_shape", sql.raw("provider_reference IS NULL OR (provider_reference GLOB 'stripe:cs_*' AND length(provider_reference) <= 255)")),
  check("event_settlement_shape", sql.raw("(purchaser_user_id IS NULL AND id GLOB 'ered_*' AND designation = 'designated' AND provider_reference IS NULL AND checkout_authorized_at IS NULL AND settlement_authorized_at IS NULL AND reason IS NULL AND settled_at IS NOT NULL AND settled_at > 0 AND original_expires_at IS NOT NULL AND original_expires_at > settled_at) OR (purchaser_user_id IS NOT NULL AND checkout_authorized_at IS NOT NULL AND ( (designation = 'pending' AND settled_at IS NULL AND original_expires_at IS NULL AND reason IS NULL AND settlement_authorized_at IS NULL AND revoked = 0) OR (designation <> 'pending' AND provider_reference IS NOT NULL AND settled_at IS NOT NULL AND settled_at > 0 AND original_expires_at IS NOT NULL AND original_expires_at > settled_at AND ((designation = 'designated' AND reason IS NULL AND settlement_authorized_at IS NOT NULL AND settlement_authorized_at >= checkout_authorized_at) OR (designation = 'paid_undesignated' AND reason IS NOT NULL AND settlement_authorized_at IS NULL)))))")),
]);

/** Compact Ping commit facts, erased with their actor or Project. */
export const pingCommandReceipts = sqliteTable("ping_command_receipts", {
  actorId: text("actor_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  commandId: text("command_id").notNull(),
  projectId: text("project_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  planHash: text("plan_hash").notNull(),
  receiptJson: text("receipt_json").notNull(),
  committedAt: integer("committed_at").notNull(),
}, table => [primaryKey({ columns: [table.actorId, table.commandId] }),
  check("ping_receipt_json", sql`json_valid(${table.receiptJson})`)]);

// ── Wedding tools: guests (12 Oct 2026) ────────────────────────────────
// A household is one invitation; each guest in it replies for themselves.
// Both belong to the wedding's Project and go with it on deletion.
export const weddingHouseholds = sqliteTable("wedding_households", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  groupLabel: text("group_label"),
  invitedTo: text("invited_to").notNull().default("day"),
  invitation: text("invitation").notNull().default("not_sent"),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  index("idx_wedding_households_workspace").on(table.workspaceId),
  check("wedding_household_invited_to", sql`${table.invitedTo} IN ('day', 'evening')`),
  check("wedding_household_invitation", sql`${table.invitation} IN ('not_sent', 'sent')`),
  check("wedding_household_name", sql`length(${table.name}) BETWEEN 1 AND 120`),
]);

export const weddingGuests = sqliteTable("wedding_guests", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  householdId: text("household_id").notNull().references(() => weddingHouseholds.id, { onDelete: "cascade" }),
  firstName: text("first_name"),
  lastName: text("last_name"),
  rsvp: text("rsvp").notNull().default("awaiting"),
  meal: text("meal").notNull().default("not_provided"),
  dietary: text("dietary"),
  isChild: integer("is_child", { mode: "boolean" }).notNull().default(false),
  plusOneOf: text("plus_one_of"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  index("idx_wedding_guests_workspace").on(table.workspaceId),
  index("idx_wedding_guests_household").on(table.householdId),
  check("wedding_guest_rsvp", sql`${table.rsvp} IN ('awaiting', 'attending', 'not_attending')`),
  check("wedding_guest_meal", sql`${table.meal} IN ('not_provided', 'no_preference', 'vegetarian', 'vegan', 'pescatarian', 'child')`),
  check("wedding_guest_named", sql`${table.firstName} IS NOT NULL OR ${table.plusOneOf} IS NOT NULL`),
]);

/** Private self-chat rows; no Project membership or shared-conversation link. */
export const personalChatMessages = sqliteTable("personal_chat_messages", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  clientRequestId: text("client_request_id").notNull(),
  requestHash: text("request_hash").notNull(),
  createdAt: integer("created_at").notNull(),
  editedAt: integer("edited_at"),
}, table => [
  uniqueIndex("idx_personal_chat_owner_request").on(table.ownerId, table.clientRequestId),
  index("idx_personal_chat_owner_created").on(table.ownerId, table.createdAt, table.id),
  check("personal_chat_request_hash", sql`length(${table.requestHash}) = 64`),
]);

/** Private file claims retain exact cleanup custody after owner erasure. */
export const personalChatAttachments = sqliteTable("personal_chat_attachments", {
  id: text("id").primaryKey(), ownerId: text("owner_id").notNull(), messageId: text("message_id"), position: integer("position"),
  clientRequestId: text("client_request_id").notNull(), requestHash: text("request_hash").notNull(),
  filename: text("filename").notNull(), mimeType: text("mime_type").notNull(), sizeBytes: integer("size_bytes").notNull(),
  backend: text("backend").$type<"disk" | "blob">().notNull(), storeIdentity: text("store_identity").notNull(), storageKey: text("storage_key").notNull(), storedPath: text("stored_path"),
  state: text("state").$type<"uploading" | "ready" | "bound" | "cleanup" | "deleted">().notNull(),
  writerSettled: integer("writer_settled").notNull().default(0), custodyUntil: integer("custody_until").notNull(),
  expiresAt: integer("expires_at").notNull(), createdAt: integer("created_at").notNull(),
}, table => [
  uniqueIndex("idx_personal_chat_attachment_request").on(table.ownerId, table.clientRequestId),
  index("idx_personal_chat_attachment_owner").on(table.ownerId, table.state, table.createdAt),
  index("idx_personal_chat_attachment_message").on(table.ownerId, table.messageId, table.position),
  check("personal_chat_attachment_state", sql`${table.state} IN ('uploading','ready','bound','cleanup','deleted')`),
  check("personal_chat_attachment_backend", sql`${table.backend} IN ('disk','blob')`),
  check("personal_chat_attachment_bytes", sql`${table.sizeBytes} > 0 AND ${table.sizeBytes} <= 2097152`),
  check("personal_chat_attachment_hash", sql`length(${table.requestHash})=64`),
  check("personal_chat_attachment_binding", sql`(${table.state}='bound' AND ${table.messageId} IS NOT NULL AND ${table.position} IS NOT NULL) OR ${table.state}!='bound'`),
]);
