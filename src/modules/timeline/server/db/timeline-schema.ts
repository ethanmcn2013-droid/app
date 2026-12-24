/**
 * DERIVED, schema mirrored from
 * ~/Projects/personal/tasks/src/server/roadmap-db/schema.ts.
 * Source of truth lives in Tasks. Edit there, then sync here.
 *
 * Cycle 3, schema gained workspaceSlug + workspaces + project_sources
 * for multi-tenant Roadmap product (Deliverable 3 of Roadmap brief).
 */

/**
 * Canonical roadmap schema, SQLite via libSQL / Turso.
 * Lifted from portfolio repo in Cycle 46 (Phase B).
 * Canonicalized here in Cycle 48 (Phase D), Tasks is now
 * the source of truth for this schema.
 *
 * Cycle 50, gained workspace multi-tenancy:
 *   - nullable workspaceSlug column on projects/tasks/subtasks/comments
 *   - new workspaces table (slug PK, ownerUserId, plan)
 *   - new project_sources table (composite PK, raw markdown source storage)
 * Migration is additive, legacy rows keep workspaceSlug=null and remain
 * visible to the portfolio home page. Roadmap product queries scope by
 * workspaceSlug so legacy rows are invisible to multi-tenant surfaces.
 *
 * Cycle 7 (Roadmap), composite PK + hardening:
 *   - projects.slug promoted from sole PK → composite PK (workspaceSlug, slug)
 *   - workspaceSlug made NOT NULL on projects/tasks/subtasks/comments
 *   - workspaces gained nullable description column
 *   - Legacy null-workspace project rows: backfill to "legacy" workspace
 *     or delete (see production runbook). No legacy rows expected in prod.
 */

import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * Roadmap PM schema, public-facing internal project management
 * surface for the personal portfolio. Mirrors the cycle vocabulary
 * the practice already uses: projects, tasks, subtasks, with
 * status/assignee/phase/tier as first-class fields.
 *
 * SQLite via libSQL, works locally as a file (libsql:./roadmap.db)
 * and on Turso in production with the same client, no code changes.
 */

/** Projects in the personal portfolio. Tasks, Luminary Studio,
 *  and the wrapper project ("portfolio"). Multi-tenant projects have
 *  workspaceSlug set; legacy global projects leave it null.
 *
 *  Composite PK on (workspaceSlug, slug), two tenants can each have
 *  a project named "blog" without collision. workspaceSlug is NOT NULL
 *  for all new rows; legacy null rows from the personal-portfolio era
 *  were backfilled to workspace "legacy" or deleted (see runbook). */
export const projects = sqliteTable(
  "projects",
  {
    /** Workspace this project belongs to. Part of composite PK. */
    workspaceSlug: text("workspace_slug").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    oneLiner: text("one_liner").notNull(),
    accent: text("accent").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    // shareToken + isPublic removed 2026-05-12, Phase 10.1.
    // "No private workspaces in v1" is a locked product refusal at the time.
    // Migration: 0001_drop_isPublic_shareToken.sql
    //
    // published_at reinstated 2026-05-18, operator-confirmed reversal
    // (SEAMLESS_ECOSYSTEM_PLAN.md). NULL = draft; set = published.
    // Existing rows backfilled to published in migration 0004.
    // Migration: 0004_add_published_at.sql
    publishedAt: integer("published_at", { mode: "timestamp" }),
    /** Immutable Tasks workspace id this project syncs milestones from.
     *  NULL = manual-only (D5 escape hatch, never auto-synced).
     *  Non-null = sync target; set on first milestone promote.
     *  Stores Tasks `workspaces.id` (UUID), not a name/slug, rename-safe.
     *  Migration: 0005_add_source_tasks_workspace_id.sql (additive) */
    sourceTasksWorkspaceId: text("source_tasks_workspace_id"),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceSlug, t.slug] }),
    /** Plan §6.2: the legacy mirror is read by every reconciliation pass and
     *  by the inventory, both of which scan by Tasks Project id. Unindexed it
     *  was a full table scan; it is kept and dual-written for at least two
     *  stable releases, so it is worth indexing rather than tolerating. */
    index("idx_projects_source_tasks_workspace").on(t.sourceTasksWorkspaceId),
  ],
);

/**
 * Statuses follow the cycle vocabulary. Order matters for UI
 * grouping: in-flight first, then next, then shipped, refused at
 * the bottom (because what we won't do is part of the roadmap).
 */
/**
 * 2026-06-06 (R·21): `blocked` renamed to `waiting` across the data layer.
 * Migration 0006 backfills existing rows. Display label was already
 * "Waiting" since R·19; this cycle aligns the persisted enum so the word
 * a stakeholder reads is the same word stored in the database.
 */
export type Status =
  | "in-flight"
  | "next"
  | "shipped"
  | "refused"
  | "waiting";

/** Phases anchor every task to the 12-month plan. */
export type Phase = "A" | "B" | "C" | "D";

/** Tiers within a phase, must / should / nice. */
export type Tier = "1" | "2" | "3";

/**
 * Assignees. Two shapes:
 *   - "ethan", human action required (purchasing, posting, outreach)
 *   - role personas (creative-director, senior-engineer, qa, pm,
 *     architect, tech-writer, researcher, program-manager), agent
 *     shapes the work; Claude Code does the lifting under that role
 *   - "claude-code", generic agent ownership when no specific
 *     persona fits
 */
export type AssigneeKind =
  | "ethan"
  | "creative-director"
  | "senior-engineer"
  | "qa"
  | "pm"
  | "architect"
  | "tech-writer"
  | "researcher"
  | "program-manager"
  | "claude-code";

/**
 * Roadmap kinds. The Tasks GTM roadmap, action-items, and blocker
 * shapes all collapse into this same tasks table; `kind` lets the
 * UI route them to the right surface (calendar row vs blocker card
 * vs checklist row).
 */
export type Kind =
  | "cycle"
  | "post"
  | "asset"
  | "press"
  | "paid"
  | "launch"
  | "kpi"
  | "milestone"
  | "action"
  | "blocker"
  | "refusal";

export type Priority = "P0" | "P1" | "P2";

/** Tasks are the unit of roadmap work. Project-scoped. */
export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    /** Project slug portion of the composite FK to projects(workspaceSlug, slug).
     *  Drizzle's .references() helper is single-column only, so there is no
     *  DB-level cascade here. Project/workspace deletion is not a shipped
     *  code path in v1 (no deleteProject / deleteWorkspace exists); if one
     *  is added it MUST delete the dependent tasks rows itself, since the
     *  DB will not. The composite index on (workspaceSlug, projectSlug)
     *  keeps the scoped reads fast. */
    projectSlug: text("project_slug").notNull(),
    /** Workspace slug. Together with projectSlug forms the logical FK to
     *  projects(workspaceSlug, slug). Denormalized for fast workspace-scoped
     *  queries without a join. */
    workspaceSlug: text("workspace_slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    status: text("status").$type<Status>().notNull().default("next"),
    phase: text("phase").$type<Phase>(),
    tier: text("tier").$type<Tier>(),
    assignee: text("assignee").$type<AssigneeKind>().notNull().default("claude-code"),
    cycleLabel: text("cycle_label"),
    targetDate: text("target_date"),
    sortOrder: integer("sort_order").notNull().default(0),

    /** Roadmap surface kind, drives which UI section renders this row. */
    kind: text("kind").$type<Kind>().notNull().default("cycle"),
    /** Display category (e.g. "Domain & DNS" for action items, "purchase"
     *  for blockers, "Week 1 · Foundation" for grouping). */
    category: text("category"),
    /** Priority for action-items (P0 / P1 / P2). */
    priority: text("priority").$type<Priority>(),
    /** When set, this task is gated by the referenced blocker row's id. */
    blockerId: text("blocker_id"),
    /** For blockers: count of items they gate ("affects N items"). */
    unblocks: integer("unblocks"),
    /** Week heading for GTM rows (e.g. "Week 1 · Foundation"). */
    weekHeading: text("week_heading"),
    /** Posting channel (X, Bluesky, HN, PH) for roadmap rows. */
    channel: text("channel"),
    /** Bolded launch beats from the GTM markdown. Drives the inline
     *  "launch" badge. */
    isLaunch: integer("is_launch", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Day-of-week ("Mon", "Tue") for GTM calendar rows. */
    day: text("day"),
    /** Posting time ("9am", "3:01am PT"). */
    postingTime: text("posting_time"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (t) => [
    index("idx_tasks_project_status").on(t.projectSlug, t.status),
    index("idx_tasks_assignee").on(t.assignee),
    index("idx_tasks_phase").on(t.phase),
    index("idx_tasks_kind").on(t.kind),
    index("idx_tasks_blocker").on(t.blockerId),
    index("idx_tasks_workspace_project").on(t.workspaceSlug, t.projectSlug),
  ],
);

/**
 * Subtasks, checklist-style items under a parent task. Same shape
 * as tasks (status/assignee), but constrained to live under exactly
 * one parent task. One level of nesting only.
 */
export const subtasks = sqliteTable(
  "subtasks",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    /** Multi-tenancy: workspace this subtask belongs to. Denormalized
     *  for fast workspace-scoped queries without join. */
    workspaceSlug: text("workspace_slug").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").$type<Status>().notNull().default("next"),
    assignee: text("assignee").$type<AssigneeKind>().notNull().default("claude-code"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (t) => [index("idx_subtasks_task").on(t.taskId)],
);

/**
 * Activity log, every status flip, assignee change, note addition,
 * AND every cycle ship (written by ~/Projects/personal/tasks/scripts/log-cycle.ts
 * which is the cross-repo writer that the 2026-05-12 in-repo grep missed).
 *
 * Multi-tenant: every row has workspaceSlug. Queries MUST filter by
 * workspaceSlug to avoid cross-tenant reads (Phase 1.2 fix, 2026-05-12).
 */
export const activity = sqliteTable(
  "activity",
  {
    id: text("id").primaryKey(),
    /** Multi-tenancy: workspace this activity belongs to. */
    workspaceSlug: text("workspace_slug").notNull(),
    /** "task" or "subtask", which entity changed. */
    entityKind: text("entity_kind").notNull(),
    entityId: text("entity_id").notNull(),
    /** Free-form action verb: "status-change", "assignee-change",
     *  "subtask-add", "subtask-toggle", "created", "cycle-logged", etc. */
    action: text("action").notNull(),
    /** JSON payload describing the change. Schema-light by design;
     *  the activity feed renders generic "X did Y to Z" copy. */
    payload: text("payload").notNull().default("{}"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("idx_activity_entity").on(t.entityKind, t.entityId)],
);

export type Activity = typeof activity.$inferSelect;

/**
 * Comments, flat thread per task. Anyone visiting the public site
 * can leave a comment (no auth, by design, the portfolio is fully
 * public). Author field is whatever the visitor types; defaults to
 * "Ethan" when authored from the editor surface.
 *
 * Immutable in v1, no delete, no edit. If a comment turns out to
 * be wrong, leave a follow-up. The brand voice is "decisions are
 * legible if you can see the no's"; the same applies to the
 * conversation history.
 */
export const comments = sqliteTable(
  "comments",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    /** Multi-tenancy: workspace this comment belongs to. */
    workspaceSlug: text("workspace_slug").notNull(),
    body: text("body").notNull(),
    author: text("author").notNull().default("Ethan"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("idx_comments_task").on(t.taskId)],
);

/**
 * Workspaces, the multi-tenant unit of the Roadmap product.
 * Each workspace is owned by one Clerk user and contains N projects.
 * The portfolio's personal projects are NOT in workspaces (workspaceSlug=null
 * on their rows). New customer projects belong to a workspace.
 */
export const workspaces = sqliteTable(
  "workspaces",
  {
    slug: text("slug").primaryKey(),
    name: text("name").notNull(),
    /** Optional public subhead shown on the workspace hero. Falls back to
     *  "Where ${name} is going." when null. */
    description: text("description"),
    ownerUserId: text("owner_user_id").notNull(), // Clerk userId
    /** Immutable Signal Tasks workspace id. Slugs and labels remain display
     * data; this id is the only suite-wide workspace join key. Nullable while
     * legacy Timeline workspaces are connected deliberately. Migration 0007. */
    suiteWorkspaceId: text("suite_workspace_id"),
    /** Display name of the workspace owner, surfaced on public guest views
     *  as "Shared by ${ownerName}". Captured from Clerk at workspace-
     *  creation time so the public render stays a single DB query, never
     *  a Clerk API call. Nullable: pre-Sprint-2 workspaces don't have it
     *  until the owner sets one (via a future settings cycle) or runs a
     *  backfill. When null, the public render just shows the last-updated
     *  line without an attribution. Sprint 2 cycle 10.2, 2026-05-12. */
    ownerName: text("owner_name"),
    /** Owner's email, surfaced on the shared update page as the reply-
     *  to address. Captured from Clerk at workspace-creation time
     *  alongside ownerName. The reply gesture is a mailto link, no
     *  Resend, no comment-thread infrastructure (locked refusal in
     *  PRODUCT.md). Nullable for pre-Sprint-2 workspaces; when null
     *  the invited-by bar omits the reply gesture entirely rather than
     *  faking it. Sprint 2 cycle 10.3, 2026-05-12. */
    ownerEmail: text("owner_email"),
    plan: text("plan")
      .$type<"free" | "pro" | "studio">()
      .notNull()
      .default("free"),
    /** Canonical workspace template id this workspace was created from
     *  (e.g. "wedding-planning-workspace"). Null = workspace created
     *  from scratch. Roadmap reads this on first visit to lazily seed
     *  projects and items from the canonical template slice. Strategy:
     *  studio/docs/TEMPLATES_STRATEGY.md (T-2.1). */
    templateId: text("template_id"),
    /** When true this workspace is a seeded demonstration workspace and
     *  the public viewer shows a "You're viewing a public demo workspace"
     *  banner. Replaces the former reserved-slug check (`slug === "tasks"`)
     *  which tied the demo detection to an arbitrary slug value and would
     *  silently break if the demo workspace were ever renamed or migrated.
     *  Set to true in the seed script; false by default for all real
     *  customer workspaces. Migration: 0003_workspace_is_demo.sql. */
    isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_workspaces_owner").on(t.ownerUserId),
    uniqueIndex("uq_workspaces_suite_workspace_id").on(t.suiteWorkspaceId),
  ],
);

/**
 * ProjectSources, raw markdown source for each project within a workspace.
 * Supports the "paste your markdown" onboarding flow: user supplies a .md
 * file, we parse it to tasks, and store the raw source for re-parsing.
 *
 * Composite PK on (projectSlug, workspaceSlug), one source per project
 * per workspace. Parse errors are stored non-destructively so the user can
 * fix and re-submit.
 */
export const projectSources = sqliteTable(
  "project_sources",
  {
    projectSlug: text("project_slug").notNull(),
    workspaceSlug: text("workspace_slug").notNull(),
    rawMarkdown: text("raw_markdown").notNull(),
    lastParsedAt: integer("last_parsed_at", { mode: "timestamp" }),
    parseError: text("parse_error"),
  },
  (t) => [
    primaryKey({ columns: [t.projectSlug, t.workspaceSlug] }),
    index("idx_sources_workspace").on(t.workspaceSlug),
  ],
);

/**
 * NodeOverlays, curation layer for synced milestone nodes.
 *
 * Tasks owns EXISTENCE (milestone flag + un-flag), Roadmap owns PRESENTATION.
 * This table stores per-node human-layer overrides: hidden, relabelled,
 * date/lane/sort overrides. Public render = generated LEFT JOIN overlays,
 * effective = COALESCE(overlay, generated). ARCH_SPEC §1.5.
 *
 * Conflict rules:
 *   (1) task un-flagged in Tasks → generated row removed on re-sync,
 *       overlay orphaned (not deleted, safe; query filters by existing nodes)
 *   (2) Tasks changes an overridden field → overlay wins display,
 *       generated still stored, quiet "source changed" affordance shown
 *   (3) non-overridden fields → generated flows through
 *
 * nodeId format: `ms-{tasksWorkspaceId}-{tasksTaskId}` (deterministic).
 * source="manual" nodes also get overlay rows (they ARE the source of truth).
 *
 * Migration: 0005_add_nodeOverlays_sourceTasksWorkspaceId.sql
 */
export const nodeOverlays = sqliteTable(
  "node_overlays",
  {
    workspaceSlug: text("workspace_slug").notNull(),
    nodeId: text("node_id").notNull(),
    /** When true, the node is hidden from all renders. Row is kept for curation. */
    hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
    /** Human-authored label override. NULL = use generated title. */
    labelOverride: text("label_override"),
    /** Lane override (display string). NULL = use generated lane. */
    laneOverride: text("lane_override"),
    /** Date override (ISO YYYY-MM-DD). NULL = use generated targetDate. */
    dateOverride: text("date_override"),
    /** Float sort position (gap-list, e.g. 1.5 between 1 and 2). NULL = generated sortOrder. */
    sortOverride: integer("sort_override"),
    /** "synced" | "manual", manual nodes were created via the D5 structured form,
     *  not promoted from Tasks. Manual nodes have no generated counterpart. */
    source: text("source").$type<"synced" | "manual">().notNull().default("synced"),
    /** For manual nodes: title, status, targetDate are stored here (no generated row).
     *  These are the "generated" values, they just happen to be authored here. */
    manualTitle: text("manual_title"),
    manualStatus: text("manual_status").$type<Status>(),
    manualTargetDate: text("manual_target_date"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceSlug, t.nodeId] }),
    index("idx_node_overlays_workspace").on(t.workspaceSlug),
  ],
);

export type AudienceKind = "class" | "module" | "couple";
export type AudiencePublicationState = "draft" | "published" | "unpublished";
export type AudienceItemState =
  | "covered"
  | "now"
  | "next"
  | "later"
  | "cancelled";
export type AudienceShareState = "active" | "revoked" | "expired" | "rotated";

/**
 * Frozen, audience-safe projection owned by Timeline.
 *
 * Source identifiers and digests are deliberately internal. The public DTO
 * builder selects only the allowlisted presentation columns, so these values
 * can never cross the /s/[token] boundary by accidental object spreading.
 */
export const timelinePublications = sqliteTable(
  "timeline_publications",
  {
    id: text("id").primaryKey(),
    workspaceSlug: text("workspace_slug").notNull(),
    sourceWorkspaceId: text("source_workspace_id").notNull(),
    sourceObjectId: text("source_object_id"),
    sourceRevision: integer("source_revision").notNull().default(1),
    sourceDigest: text("source_digest").notNull(),
    label: text("label").notNull(),
    primaryDateLabel: text("primary_date_label"),
    primaryDate: text("primary_date"),
    audienceKind: text("audience_kind").$type<AudienceKind>().notNull(),
    /** IANA timezone used to derive the viewer's calendar-day "Today". */
    timezone: text("timezone").notNull(),
    ownerDisplayLabel: text("owner_display_label"),
    state: text("state")
      .$type<AudiencePublicationState>()
      .notNull()
      .default("draft"),
    lastUpdatedAt: integer("last_updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    unpublishedAt: integer("unpublished_at", { mode: "timestamp" }),
    /** Qualified, human-visible sessions aggregated across every link version. */
    qualifiedViewCount: integer("qualified_view_count").notNull().default(0),
    lastQualifiedViewAt: integer("last_qualified_view_at", { mode: "timestamp" }),
  },
  (t) => [
    index("idx_timeline_publications_workspace").on(t.workspaceSlug),
    index("idx_timeline_publications_source_workspace").on(t.sourceWorkspaceId),
    index("idx_timeline_publications_state").on(t.state),
  ],
);

export const timelinePublicationItems = sqliteTable(
  "timeline_publication_items",
  {
    publicId: text("public_id").primaryKey(),
    publicationId: text("publication_id")
      .notNull()
      .references(() => timelinePublications.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    calendarDate: text("calendar_date"),
    state: text("state").$type<AudienceItemState>().notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    sourceRelation: text("source_relation").notNull(),
    sourceDigest: text("source_digest").notNull(),
    copiedAt: integer("copied_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    unpublishedAt: integer("unpublished_at", { mode: "timestamp" }),
    divergedAt: integer("diverged_at", { mode: "timestamp" }),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_timeline_publication_items_publication").on(
      t.publicationId,
      t.sortOrder,
    ),
    index("idx_timeline_publication_items_source").on(t.sourceRelation),
  ],
);

export const audienceShares = sqliteTable(
  "audience_shares",
  {
    id: text("id").primaryKey(),
    publicationId: text("publication_id")
      .notNull()
      .references(() => timelinePublications.id, { onDelete: "cascade" }),
    /** SHA-256 hex digest only. The 256-bit raw token is returned once. */
    tokenHash: text("token_hash").notNull(),
    state: text("state").$type<AudienceShareState>().notNull().default("active"),
    version: integer("version").notNull().default(1),
    expiresAt: integer("expires_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    rotatedAt: integer("rotated_at", { mode: "timestamp" }),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),
    lastAccessAt: integer("last_access_at", { mode: "timestamp" }),
    visitCount: integer("visit_count").notNull().default(0),
  },
  (t) => [
    uniqueIndex("uq_audience_shares_token_hash").on(t.tokenHash),
    index("idx_audience_shares_publication").on(t.publicationId, t.state),
    index("idx_audience_shares_expiry").on(t.expiresAt),
  ],
);

/**
 * Short-lived deduplication receipts for qualified public views.
 *
 * The session digest is publication-scoped and derived from a browser-generated
 * random UUID. No raw session, token, IP, referrer, or user-agent is retained.
 * Receipts expire after 30 minutes; the publication aggregate remains.
 */
export const audienceViewReceipts = sqliteTable(
  "audience_view_receipts",
  {
    publicationId: text("publication_id")
      .notNull()
      .references(() => timelinePublications.id, { onDelete: "cascade" }),
    sessionHash: text("session_hash").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.publicationId, t.sessionHash] }),
    index("idx_audience_view_receipts_expiry").on(t.expiresAt),
  ],
);

/**
 * The normalized Tasks Project ↔ Timeline binding (plan §6.2).
 *
 * ── WHY A TABLE AND NOT TWO COLUMNS ────────────────────────────────────────
 * The binding lived in two nullable mirrors — `workspaces.suite_workspace_id`
 * and `projects.source_tasks_workspace_id` — which can disagree with each
 * other, carry no state, no provenance, and no way to say "this row is
 * ambiguous, do not act on it". Every question the reconciliation has to
 * answer ("is this binding confirmed?", "was it proved or guessed?", "is its
 * Tasks Project gone?") had no column to answer from.
 *
 * ── WHAT IT MAY CONTAIN ────────────────────────────────────────────────────
 * CONFIRMED BINDINGS ONLY. Ambiguous legacy candidates never land here: they
 * would consume the Tasks-id primary key or the Timeline-workspace unique
 * index, which is exactly the one-way door the reconciliation refuses to walk
 * through on a guess. They live in the operator manifest instead, and the
 * owner chooses (plan §6.3).
 *
 * ── THE MIRRORS STAY ───────────────────────────────────────────────────────
 * Both legacy columns are kept and dual-written for at least two stable
 * releases, so a rollback resolves the same exact rows. This wave does not
 * clear or drop either of them.
 */
export const suiteProjectBindings = sqliteTable(
  "suite_project_bindings",
  {
    /** Tasks `workspaces.id`. The only suite Project join key (ADR 0001 §1). */
    tasksWorkspaceId: text("tasks_workspace_id").primaryKey(),
    /** The hidden Timeline workspace this Project owns. */
    timelineWorkspaceSlug: text("timeline_workspace_slug").notNull(),
    /** The one primary Timeline inside it that may synchronize from Tasks. */
    primaryTimelineSlug: text("primary_timeline_slug").notNull(),
    /** `orphaned` = the Tasks Project is gone; content and publications are
     *  preserved and sync is disabled. `retired` = deliberately superseded
     *  under the reviewed lifecycle. Neither is a delete. */
    state: text("state")
      .$type<"active" | "orphaned" | "retired">()
      .notNull()
      .default("active"),
    /** How this row came to exist. `legacy_exact` is the only value the
     *  backfill may write without a human: exact, non-ambiguous evidence.
     *  `operator_confirmed` is a reviewed decision, never an inference. */
    provenance: text("provenance")
      .$type<"provisioned" | "legacy_exact" | "operator_confirmed">()
      .notNull(),
    mappingVersion: integer("mapping_version").notNull().default(1),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    /** One Timeline workspace may back at most one Project. Without this the
     *  same hidden workspace could be claimed by two Projects and every sync
     *  would fight over its children. */
    uniqueIndex("uq_suite_binding_timeline_workspace").on(
      t.timelineWorkspaceSlug,
    ),
    foreignKey({
      name: "fk_suite_binding_workspace",
      columns: [t.timelineWorkspaceSlug],
      foreignColumns: [workspaces.slug],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    /** RESTRICT, not CASCADE: a bound primary Timeline cannot be deleted out
     *  from under its Project. Retiring the binding first is the only route,
     *  and that is a reviewed act. */
    foreignKey({
      name: "fk_suite_binding_primary_timeline",
      columns: [t.timelineWorkspaceSlug, t.primaryTimelineSlug],
      foreignColumns: [projects.workspaceSlug, projects.slug],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    check("ck_suite_binding_state", sql`${t.state} IN ('active', 'orphaned', 'retired')`),
    check(
      "ck_suite_binding_provenance",
      sql`${t.provenance} IN ('provisioned', 'legacy_exact', 'operator_confirmed')`,
    ),
    check("ck_suite_binding_mapping_version", sql`${t.mappingVersion} > 0`),
  ],
);

/**
 * Volatile synchronization state for one binding's primary Timeline
 * (plan §6.2 / §6.5). Nothing here is user content; losing the whole table
 * costs one refresh.
 *
 * ── THE GENERATION / LEASE PAIR ────────────────────────────────────────────
 * Every refresh takes a new generation and a lease, and may commit only with a
 * compare-and-set proving it is still the current one. Without it, two
 * refreshes racing (a slow A1, then B, then a fast A2) let the SLOWER, OLDER
 * result land last and overwrite the newer snapshot — the TOCTOU window WP1
 * left open, and the reason a stale Timeline could reappear after a correct
 * sync had already fixed it.
 *
 * `status` distinguishes the outcomes the source can prove; `empty` is a
 * complete authorized zero and is the only one of them that may have removed
 * every synchronized node.
 */
export const timelineSourceSyncState = sqliteTable(
  "timeline_source_sync_state",
  {
    tasksWorkspaceId: text("tasks_workspace_id")
      .primaryKey()
      .references(() => suiteProjectBindings.tasksWorkspaceId, {
        onUpdate: "cascade",
        onDelete: "restrict",
      }),
    timelineWorkspaceSlug: text("timeline_workspace_slug").notNull(),
    timelineSlug: text("timeline_slug").notNull(),
    status: text("status")
      .$type<
        | "never"
        | "syncing"
        | "complete"
        | "empty"
        | "partial"
        | "error"
        | "unauthorized"
      >()
      .notNull()
      .default("never"),
    /** Monotonic. A commit whose generation is not the current one is refused. */
    generation: integer("generation").notNull().default(0),
    /** Nullable PAIR: a lease is either held with an expiry or not held. One
     *  without the other is a lease that can never be released or never
     *  expires, so the CHECK below refuses the half-state. */
    leaseToken: text("lease_token"),
    leaseExpiresAt: integer("lease_expires_at", { mode: "timestamp" }),
    /** What the source said it had; `imported_count` is what actually landed.
     *  They differ on a truncated read, and the difference is what the UI
     *  needs in order to say "showing the first N" honestly. */
    sourceCount: integer("source_count"),
    importedCount: integer("imported_count"),
    snapshotDigest: text("snapshot_digest"),
    lastAttemptAt: integer("last_attempt_at", { mode: "timestamp" }),
    lastSuccessAt: integer("last_success_at", { mode: "timestamp" }),
    errorCode: text("error_code"),
  },
  (t) => [
    uniqueIndex("uq_timeline_sync_state_timeline").on(
      t.timelineWorkspaceSlug,
      t.timelineSlug,
    ),
    foreignKey({
      name: "fk_sync_state_primary_timeline",
      columns: [t.timelineWorkspaceSlug, t.timelineSlug],
      foreignColumns: [projects.workspaceSlug, projects.slug],
    })
      .onUpdate("cascade")
      .onDelete("restrict"),
    check(
      "ck_sync_state_status",
      sql`${t.status} IN ('never', 'syncing', 'complete', 'empty', 'partial', 'error', 'unauthorized')`,
    ),
    check("ck_sync_state_generation", sql`${t.generation} >= 0`),
    check(
      "ck_sync_state_lease_pair",
      sql`(${t.leaseToken} IS NULL) = (${t.leaseExpiresAt} IS NULL)`,
    ),
    check(
      "ck_sync_state_counts",
      sql`(${t.sourceCount} IS NULL OR ${t.sourceCount} >= 0) AND (${t.importedCount} IS NULL OR ${t.importedCount} >= 0)`,
    ),
  ],
);

export type Project = typeof projects.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Subtask = typeof subtasks.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type Workspace = typeof workspaces.$inferSelect;
export type ProjectSource = typeof projectSources.$inferSelect;
export type NodeOverlay = typeof nodeOverlays.$inferSelect;
export type TimelinePublication = typeof timelinePublications.$inferSelect;
export type TimelinePublicationItem = typeof timelinePublicationItems.$inferSelect;
export type AudienceShare = typeof audienceShares.$inferSelect;
export type AudienceViewReceipt = typeof audienceViewReceipts.$inferSelect;
export type SuiteProjectBinding = typeof suiteProjectBindings.$inferSelect;
export type TimelineSourceSyncState =
  typeof timelineSourceSyncState.$inferSelect;

/** Explicit current-plan settings. Source node keys remain private; projections copy only presentation values. */
export const timelineProjectPresentation = sqliteTable('timeline_project_presentation', {
 workspaceSlug: text('workspace_slug').notNull(), projectSlug: text('project_slug').notNull(),
 settingsJson: text('settings_json',{mode:'json'}).$type<import('../../lib/master3-presentation').Master3ProjectSettings>().notNull(),
 updatedAt: integer('updated_at',{mode:'timestamp'}).notNull().default(sql`(unixepoch())`),
}, t=>[primaryKey({columns:[t.workspaceSlug,t.projectSlug]}),foreignKey({columns:[t.workspaceSlug,t.projectSlug],foreignColumns:[projects.workspaceSlug,projects.slug]}).onDelete('cascade')]);
/** Immutable-on-source-change public settings snapshot, keyed only by publication public item ids. */
export const timelinePublicationPresentation = sqliteTable('timeline_publication_presentation', {
 publicationId:text('publication_id').primaryKey().references(()=>timelinePublications.id,{onDelete:'cascade'}),
 settingsJson:text('settings_json',{mode:'json'}).$type<import('../../lib/master3-presentation').Master3ProjectSettings>().notNull(),
 updatedAt:integer('updated_at',{mode:'timestamp'}).notNull().default(sql`(unixepoch())`),
});
export const timelineGuestSubscriptions = sqliteTable('timeline_guest_subscriptions', {
 id:text('id').primaryKey(),publicationId:text('publication_id').notNull().references(()=>timelinePublications.id,{onDelete:'cascade'}),
 shareTokenHash:text('share_token_hash').notNull(),email:text('email').notNull(),emailHash:text('email_hash').notNull(),
 state:text('state').$type<'pending'|'confirmed'|'unsubscribed'>().notNull().default('pending'),
 confirmationTokenHash:text('confirmation_token_hash'),confirmationExpiresAt:integer('confirmation_expires_at',{mode:'timestamp'}),
 unsubscribeTokenHash:text('unsubscribe_token_hash'),undoTokenHash:text('undo_token_hash'),undoUntil:integer('undo_until',{mode:'timestamp'}),
 confirmedAt:integer('confirmed_at',{mode:'timestamp'}),lastConfirmationSentAt:integer('last_confirmation_sent_at',{mode:'timestamp'}),
 deliveryState:text('delivery_state').$type<'pending'|'sending'|'sent'|'failed'|'unknown'>().notNull().default('pending'),
 deliveryAttemptId:text('delivery_attempt_id'),providerMessageId:text('provider_message_id'),
 createdAt:integer('created_at',{mode:'timestamp'}).notNull().default(sql`(unixepoch())`),updatedAt:integer('updated_at',{mode:'timestamp'}).notNull().default(sql`(unixepoch())`),
},t=>[uniqueIndex('timeline_guest_share_email').on(t.shareTokenHash,t.emailHash),uniqueIndex('timeline_guest_confirmation').on(t.confirmationTokenHash),uniqueIndex('timeline_guest_unsubscribe').on(t.unsubscribeTokenHash),uniqueIndex('timeline_guest_undo').on(t.undoTokenHash),index('timeline_guest_publication').on(t.publicationId),check('timeline_guest_state',sql`${t.state} IN ('pending','confirmed','unsubscribed')`),check('timeline_guest_delivery_state',sql`${t.deliveryState} IN ('pending','sending','sent','failed','unknown')`)]);
export const timelineGuestDeliveries = sqliteTable('timeline_guest_deliveries', {
 id:text('id').primaryKey(),subscriptionId:text('subscription_id').notNull().references(()=>timelineGuestSubscriptions.id,{onDelete:'cascade'}),
 publicationId:text('publication_id').notNull().references(()=>timelinePublications.id,{onDelete:'cascade'}),
 kind:text('kind').$type<'update'|'date_change'|'photos'|'final30'|'final7'|'final1'|'foryou7'|'postfinal7'>().notNull(),dedupeKey:text('dedupe_key').notNull(),
 dueAt:integer('due_at',{mode:'timestamp'}).notNull(),status:text('status').$type<'pending'|'sending'|'sent'|'failed'|'unknown'|'suppressed'>().notNull().default('pending'),
 createdAt:integer('created_at',{mode:'timestamp'}).notNull().default(sql`(unixepoch())`),claimedAt:integer('claimed_at',{mode:'timestamp'}),sentAt:integer('sent_at',{mode:'timestamp'}),failedAt:integer('failed_at',{mode:'timestamp'}),
 attemptId:text('attempt_id'),lastErrorCode:text('last_error_code'),providerMessageId:text('provider_message_id'),
},t=>[uniqueIndex('timeline_guest_delivery_dedupe').on(t.dedupeKey),uniqueIndex('timeline_guest_delivery_attempt').on(t.attemptId),index('timeline_guest_delivery_due').on(t.status,t.dueAt),check('timeline_guest_delivery_kind',sql`${t.kind} IN ('update','date_change','photos','final30','final7','final1','foryou7','postfinal7')`),check('timeline_guest_delivery_status',sql`${t.status} IN ('pending','sending','sent','failed','unknown','suppressed')`)]);

/* ── Live share, guest news and date photos (0003_live_share_photos) ─────────
 * Three tables that may not exist yet. The application ships before the
 * migration runs, so every query on them goes through
 * `server/live-share-schema.ts`. They are tables of their own, rather than
 * columns on existing ones, because a new column would break every `select()`
 * on that table until the migration had run. */

export type GuestNewsKind = "date" | "photos";
export type GuestNewsState = "open" | "sent" | "dismissed";
export type DatePhotoState = "pending" | "ready" | "removing";

/**
 * An encrypted copy of one share link, so the owner can copy it again.
 * `audience_shares` keeps only the hash, and guests still resolve by that hash:
 * losing a row here means a new link has to be made, never a broken page.
 */
export const timelineShareLinks = sqliteTable(
  "timeline_share_links",
  {
    shareId: text("share_id")
      .primaryKey()
      .references(() => audienceShares.id, { onDelete: "cascade" }),
    /** Output of `seal` in `src/server/crypto/secret-box.ts`. Never a raw token. */
    sealedToken: text("sealed_token").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
);

/**
 * Something guests could be told about a shared page. A row is an offer to the
 * owner, not a message: `open` sends nothing, and only the owner's press makes
 * it `sent`.
 */
export const timelineGuestNews = sqliteTable(
  "timeline_guest_news",
  {
    id: text("id").primaryKey(),
    publicationId: text("publication_id")
      .notNull()
      .references(() => timelinePublications.id, { onDelete: "cascade" }),
    /** Internal node id, never sent to guests. News about the whole page uses
     *  an empty string: NULL would slip past the one-open-offer index. */
    nodeId: text("node_id").notNull(),
    kind: text("kind").$type<GuestNewsKind>().notNull(),
    title: text("title").notNull(),
    /** Calendar days, YYYY-MM-DD. */
    fromDate: text("from_date"),
    toDate: text("to_date"),
    state: text("state").$type<GuestNewsState>().notNull().default("open"),
    /** What was sent, kept once the owner presses send. */
    subject: text("subject"),
    body: text("body"),
    recipientCount: integer("recipient_count"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    sentAt: integer("sent_at", { mode: "timestamp" }),
  },
  (t) => [
    uniqueIndex("uq_timeline_guest_news_open")
      .on(t.publicationId, t.nodeId, t.kind)
      .where(sql`state = 'open'`),
    index("idx_timeline_guest_news_publication").on(t.publicationId, t.state),
    check("ck_timeline_guest_news_kind", sql`${t.kind} IN ('date', 'photos')`),
    check(
      "ck_timeline_guest_news_state",
      sql`${t.state} IN ('open', 'sent', 'dismissed')`,
    ),
    check(
      "ck_timeline_guest_news_sent_at",
      sql`(${t.state} = 'sent') = (${t.sentAt} IS NOT NULL)`,
    ),
    check(
      "ck_timeline_guest_news_recipients",
      sql`${t.recipientCount} IS NULL OR ${t.recipientCount} >= 0`,
    ),
  ],
);

/**
 * One photo on one date. The bytes live in private storage under keys derived
 * from `id`, so this row is the only way to find them.
 *
 * That is why there is deliberately no foreign key to `projects`: a cascade
 * would drop the row and strand the bytes. Deleting a plan leaves the row for
 * the cleanup job, which removes the bytes first.
 */
export const timelineDatePhotos = sqliteTable(
  "timeline_date_photos",
  {
    id: text("id").primaryKey(),
    workspaceSlug: text("workspace_slug").notNull(),
    projectSlug: text("project_slug").notNull(),
    nodeId: text("node_id").notNull(),
    /** Only `ready` is ever served. */
    state: text("state").$type<DatePhotoState>().notNull().default("pending"),
    /** Pixel size of the large version. */
    width: integer("width"),
    height: integer("height"),
    bytesLarge: integer("bytes_large"),
    bytesSmall: integer("bytes_small"),
    /** Set when the date is removed; the cleanup job deletes after this time. */
    deleteAfter: integer("delete_after", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    /**
     * From 0004. Which of a date's three places a ready photo holds, so the
     * database itself keeps a date to three. Chosen when the photo becomes
     * ready and never renumbered. Says nothing about order.
     *
     * Code that may run before 0004 must not name this or `sortOrder`:
     * insert through raw SQL and ask `datePhotoSetsAvailable` first.
     */
    slot: integer("slot").notNull().default(0),
    /** From 0004. A date's photos are shown by this, then `createdAt`, then `id`. The first is the cover. */
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    uniqueIndex("uq_timeline_date_photos_slot")
      .on(t.workspaceSlug, t.nodeId, t.slot)
      .where(sql`state = 'ready'`),
    index("idx_timeline_date_photos_date").on(t.workspaceSlug, t.nodeId, t.state, t.sortOrder),
    index("idx_timeline_date_photos_plan").on(t.workspaceSlug, t.projectSlug),
    index("idx_timeline_date_photos_cleanup").on(t.state, t.deleteAfter),
    check(
      "ck_timeline_date_photos_state",
      sql`${t.state} IN ('pending', 'ready', 'removing')`,
    ),
    /** COALESCE, because a CHECK that evaluates to NULL passes. */
    check("ck_timeline_date_photos_slot", sql`${t.slot} BETWEEN 0 AND 2`),
    check(
      "ck_timeline_date_photos_ready",
      sql`${t.state} <> 'ready' OR (COALESCE(${t.width}, 0) > 0 AND COALESCE(${t.height}, 0) > 0 AND COALESCE(${t.bytesLarge}, 0) > 0 AND COALESCE(${t.bytesSmall}, 0) > 0)`,
    ),
  ],
);

export type TimelineShareLink = typeof timelineShareLinks.$inferSelect;
export type TimelineGuestNews = typeof timelineGuestNews.$inferSelect;
export type TimelineDatePhoto = typeof timelineDatePhotos.$inferSelect;
