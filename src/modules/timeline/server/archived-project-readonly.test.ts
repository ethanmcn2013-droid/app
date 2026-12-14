/**
 * WP4 · F6. An archived Project's Timeline is read-only, and revoke is not.
 *
 * ── THE DEFECT ─────────────────────────────────────────────────────────────
 * `resolveCanonicalTimeline` returns `archived` — it has since WP1 — and
 * `resolveTimelineContext` dropped the word on the floor. The plan page then
 * rendered the full edit surface for an archived Project, and every control in
 * it worked, because `upsertNodeOverlayAction`, `createManualMilestoneAction`
 * and `reorderNodesAction` checked local Timeline ownership and nothing else.
 * ADR 0001 §5 says archived is read-only for every Project-scoped operation.
 *
 * ── THE ASYMMETRY THAT MATTERS ─────────────────────────────────────────────
 * ADR 0001 §5 also says, in as many words: *existing bearer links remain
 * manageable and revocable; new publishing is disabled.* An owner who finds a
 * leaked link must be able to kill it whether or not the Project is archived.
 * So publish/create/rotate are refused and revoke/unpublish are untouched, and
 * that is asserted here rather than left to a comment.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";

const OWNER_CLERK = "user_couple";
const OWNER_TASKS_ID = "u_1";
const ACTIVE_PROJECT = "ws_active";
const ARCHIVED_PROJECT = "ws_archived";

const SCRATCH_DIR = mkdtempSync(join(tmpdir(), "wp4-archived-"));
/**
 * Repository files are read against the repository root, never the process
 * cwd. A relative read is one `cd` away from asserting nothing at all, and a
 * CI checkout does not necessarily run from where a developer runs.
 *
 * The marker check is not ceremony: an off-by-one in the `../` walk resolves
 * to a directory that exists, so without it a wrong root fails later as a
 * confusing ENOENT inside a test rather than here, as a wrong root.
 */
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
if (!existsSync(join(REPO_ROOT, "package.json"))) {
  throw new Error(`test root does not look like the repository: ${REPO_ROOT}`);
}
const readRepositoryFile = (relativePath: string) =>
  readFileSync(join(REPO_ROOT, relativePath), "utf8");

const TIMELINE_URL = pathToFileURL(join(SCRATCH_DIR, "timeline.db")).href;
const TASKS_URL = pathToFileURL(join(SCRATCH_DIR, "tasks.db")).href;
process.env.TIMELINE_DATABASE_URL = TIMELINE_URL;
delete process.env.TIMELINE_AUTH_TOKEN;
process.env.TASKS_DATABASE_URL = TASKS_URL;
process.env.TASKS_AUTH_TOKEN = "test-token";

let loaded: Readonly<{
  readBoundProjectArchiveState: typeof import("@/modules/timeline/server/archived-project-policy")["readBoundProjectArchiveState"];
  requireFreshAudienceMutationAuthority: typeof import("@/modules/timeline/server/audience-authority")["requireFreshAudienceMutationAuthority"];
}> | null = null;

async function load() {
  if (!loaded) {
    const [policy, authority] = await Promise.all([
      import("@/modules/timeline/server/archived-project-policy"),
      import("@/modules/timeline/server/audience-authority"),
    ]);
    loaded = {
      readBoundProjectArchiveState: policy.readBoundProjectArchiveState,
      requireFreshAudienceMutationAuthority:
        authority.requireFreshAudienceMutationAuthority,
    };
  }
  return loaded;
}

async function resetTimeline(client: Client) {
  await client.executeMultiple(`
    DROP TABLE IF EXISTS projects;
    DROP TABLE IF EXISTS workspaces;
  `);
  const wanted = /^CREATE (TABLE|UNIQUE INDEX|INDEX) `?(projects|workspaces|uq_workspaces_suite_workspace_id|idx_workspaces_owner)`?/;
  await client.executeMultiple(
    readRepositoryFile("drizzle-timeline/0000_timeline_baseline.sql")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => wanted.test(statement))
      .join(";\n") + ";",
  );
  for (const [slug, suiteId] of [
    ["live-plan", ACTIVE_PROJECT],
    ["archived-plan", ARCHIVED_PROJECT],
    ["manual-plan", null],
  ] as const) {
    await client.execute({
      sql: "INSERT INTO workspaces (slug, name, owner_user_id, suite_workspace_id) VALUES (?, ?, ?, ?)",
      args: [slug, slug, OWNER_CLERK, suiteId],
    });
  }
}

async function resetTasks(client: Client) {
  await client.executeMultiple(`
    DROP TABLE IF EXISTS workspace_members;
    DROP TABLE IF EXISTS workspaces;
    DROP TABLE IF EXISTS users;
    CREATE TABLE users (id TEXT PRIMARY KEY, clerk_id TEXT);
    CREATE TABLE workspaces (
      id TEXT PRIMARY KEY,
      slug TEXT,
      name TEXT,
      owner_user_id TEXT,
      planning_period_id TEXT,
      active_domain TEXT,
      archived_at INTEGER,
      created_at INTEGER DEFAULT 0
    );
    CREATE TABLE workspace_members (workspace_id TEXT, user_id TEXT, role TEXT);
  `);
  await client.execute({
    sql: "INSERT INTO users VALUES (?, ?)",
    args: [OWNER_TASKS_ID, OWNER_CLERK],
  });
  for (const [id, archivedAt] of [
    [ACTIVE_PROJECT, null],
    [ARCHIVED_PROJECT, 1_786_000_000],
  ] as const) {
    await client.execute({
      sql: `INSERT INTO workspaces (id, slug, name, owner_user_id, planning_period_id, active_domain, archived_at)
            VALUES (?, ?, ?, ?, NULL, NULL, ?)`,
      args: [id, id, id, OWNER_TASKS_ID, archivedAt],
    });
    await client.execute({
      sql: "INSERT INTO workspace_members VALUES (?, ?, 'owner')",
      args: [id, OWNER_TASKS_ID],
    });
  }
}

async function harness(t: { after: (fn: () => void) => void }) {
  const timeline = createClient({ url: TIMELINE_URL });
  const tasks = createClient({ url: TASKS_URL });
  t.after(() => {
    timeline.close();
    tasks.close();
  });
  await resetTimeline(timeline);
  await resetTasks(tasks);
  return { timeline, tasks, ...(await load()) };
}

test.after(() => {
  try {
    rmSync(SCRATCH_DIR, { recursive: true, force: true });
  } catch {
    /* left for the OS */
  }
});

test("the archive state is proved, denied, or explicitly unknown", async (t) => {
  const h = await harness(t);

  assert.deepEqual(
    await h.readBoundProjectArchiveState(OWNER_CLERK, { suiteWorkspaceId: ARCHIVED_PROJECT }),
    { kind: "archived" },
  );
  assert.deepEqual(
    await h.readBoundProjectArchiveState(OWNER_CLERK, { suiteWorkspaceId: ACTIVE_PROJECT }),
    { kind: "active" },
  );
  // A Timeline bound to nothing has no Project to be archived. That is not a
  // failure and must not read as one.
  assert.deepEqual(
    await h.readBoundProjectArchiveState(OWNER_CLERK, { suiteWorkspaceId: null }),
    { kind: "unknown", reason: "unbound" },
  );
  // Someone who is not a member cannot prove anything about the Project.
  assert.deepEqual(
    await h.readBoundProjectArchiveState("user_stranger", { suiteWorkspaceId: ACTIVE_PROJECT }),
    { kind: "unknown", reason: "not-a-member" },
  );
});

test("an unreachable Tasks database is unknown, never a silent 'active'", async (t) => {
  const h = await harness(t);
  const original = process.env.TASKS_DATABASE_URL;
  process.env.TASKS_DATABASE_URL = pathToFileURL(join(SCRATCH_DIR, "missing.db")).href;
  try {
    const state = await h.readBoundProjectArchiveState(OWNER_CLERK, {
      suiteWorkspaceId: ARCHIVED_PROJECT,
    });
    assert.equal(state.kind, "unknown");
    // Reporting `active` here would let an outage quietly re-open an archived
    // Project for editing; reporting `archived` would take every live Timeline
    // read-only for the length of it. Neither is true, so neither is said.
    assert.notEqual(state.kind, "active");
    assert.notEqual(state.kind, "archived");
  } finally {
    process.env.TASKS_DATABASE_URL = original;
  }
});

test("publishing is refused on an archived Project, and revoke does not come through this gate", async (t) => {
  const h = await harness(t);

  await assert.rejects(
    () => h.requireFreshAudienceMutationAuthority(OWNER_CLERK, {
      slug: "archived-plan",
      ownerUserId: OWNER_CLERK,
      suiteWorkspaceId: ARCHIVED_PROJECT,
    }),
    /archived, so no new shared link can be made/,
  );

  // The same owner, the same act, on a live Project: allowed.
  assert.deepEqual(
    await h.requireFreshAudienceMutationAuthority(OWNER_CLERK, {
      slug: "live-plan",
      ownerUserId: OWNER_CLERK,
      suiteWorkspaceId: ACTIVE_PROJECT,
    }),
    { kind: "tasks", sourceWorkspaceId: ACTIVE_PROJECT },
  );

  // And the refusal reaches every action that can mint a link or keep one
  // alive. Turning sharing off must not: an owner has to be able
  // to switch a leaked link off whatever state the Project is in.
  const actions = readRepositoryFile("src/modules/timeline/server/actions/audience-timeline.ts");
  const bodyOf = (name: string) => {
    const start = actions.indexOf(`export async function ${name}(`);
    assert.notEqual(start, -1, `${name} must exist`);
    return actions.slice(start, actions.indexOf("\nexport ", start + 1));
  };
  for (const minting of [
    "sharePlanAction",
    "copyShareLinkAction",
    "newShareLinkAction",
    "setShareLinkEndAction",
  ]) {
    assert.match(
      bodyOf(minting),
      /withFreshAudienceMutationAuthority\(/,
      `${minting} mints a bearer link and must pass the archived gate`,
    );
  }
  for (const reachable of [
    "unpublishAudiencePublicationAction",
    "turnOffSharingAction",
  ]) {
    assert.ok(
      !bodyOf(reachable).includes("withFreshAudienceMutationAuthority("),
      `${reachable} must stay reachable on an archived Project — that is a ` +
        "security property, not a nicety",
    );
  }
});

test("the curation actions refuse a proved archive and the page stops offering edit", () => {
  // The three writes are the enforcement; the page is the label. Both are
  // asserted, because a page that hides a control while the action still
  // accepts it is not read-only, and an action that refuses while the page
  // still offers the control is a broken surface.
  const actions = readRepositoryFile("src/modules/timeline/server/actions/workspaces.ts");
  for (const name of [
    "upsertNodeOverlayAction",
    "createManualMilestoneAction",
    "reorderNodesAction",
  ]) {
    const start = actions.indexOf(`export async function ${name}(`);
    assert.notEqual(start, -1, `${name} must exist`);
    const body = actions.slice(start, actions.indexOf("\nexport ", start + 1));
    assert.match(
      body,
      /const archived = await refuseArchivedCuration\(userId, workspace\);\s*\n\s*if \(archived\) return archived;/,
      `${name} must refuse a proved archive before it writes`,
    );
  }
  assert.match(
    actions,
    /state\.kind === "archived" \? \{ error: ARCHIVED_PROJECT_REFUSAL \} : null/,
    "only a PROVED archive refuses; an unreachable Tasks database does not",
  );

  // One plan page, no modes. The page is still the label on the refusal: a
  // proved archive gets no edit, add or keys, no publish, and keeps both
  // "Just for you" and "switch every link off".
  const page = readRepositoryFile("src/modules/timeline/app/plan/[projectSlug]/page.tsx");
  assert.doesNotMatch(page, /requested\.mode|searchParams[^;]*\bmode\b/, "`?mode=edit` is not a permission: the page never reads it");
  assert.match(page, /canEdit: !archived && owns,/, "nothing can be changed while archived");
  assert.match(page, /canHide: owns,/, "taking a date away from guests is never gated on archive state");
  assert.match(page, /healBigDay: !archived && owns && !isDemoMode\(\) \? bigDayKind : null,/);
  assert.match(page, /canPublish: !archived,/, "publishing is disabled while archived");
  assert.match(page, /autoSync: !archived && !isDemoMode\(\),/, "an archived Project does not refresh from Tasks");
  const ownerView = readRepositoryFile("src/modules/timeline/app/plan/[projectSlug]/_components/m4-owner-view.tsx");
  assert.match(ownerView, /const canChange = dates\.canEdit;/, "every edit path keys off one flag");
  assert.match(ownerView, /onAddDate=\{canChange \? card\.openAdd : null\}/);
  assert.match(ownerView, /onPutBack: canChange \? card\.putBack : null/);
  assert.match(ownerView, /\}, canChange && card\.openId === null && !card\.adding && !open\);/, "the N key refuses too");
  const dateCard = readRepositoryFile("src/modules/timeline/components/m4/m4-date-card.tsx");
  assert.match(dateCard, /const edit = plan\.canEdit;/);
  assert.match(dateCard, /\{edit \? <button[^>]*onClick=\{open\.remove\}/, "no Remove while archived");
  assert.match(dateCard, /plan\.canHide \? <WhoSeesIt visible=\{open\.visible\} shared=\{shared\} canShow=\{edit\}/, "hide only, never show");
  assert.ok(
    !/canRevoke/.test(page),
    "revoke is never gated on archive state, so there is no prop for it",
  );

  const sheet = readRepositoryFile("src/modules/timeline/components/share/share-sheet.tsx");
  // Sharing, a new link and an update are withdrawn when archived; switching links off is not gated.
  assert.match(sheet, /\{canPublish \? <button[^>]*data-share-asks="new"/, "no new link while archived");
  assert.match(sheet, /\} else if \(canManage && canPublish && !paused && /, "no Share while archived");
  assert.match(sheet, /\{canPublish \? \(\s*<button[^>]*onClick=\{\(\) => void sharing\.update\(\)\}/, "no update while archived");
  assert.equal(sheet.match(/sharing\.(?:turnOn|update)\(/g)?.length, 2, "each is pressed from one place only");
  assert.match(sheet, /\} else if \(canManage && shared\) \{/, "the quiet row is not gated on archive state");
  assert.match(sheet, /: null\}\n\s*<button[^>]*data-share-asks="off"/, "turning sharing off stays reachable");
  assert.match(sheet, /\{canManage && sharing\.olderLinks\.length > 0 \? \(/, "older links can always be turned off");
  const older = sheet.slice(sheet.indexOf("sharing.olderLinks.length > 0"));
  assert.ok(older.includes("data-share-asks={`older-") && !/canPublish|paused/.test(older));
  assert.match(sheet, /disabled=\{!row\.visible && !dates\.canShow\}/, "hide only, never show");
  assert.match(ownerView, /canShow: canChange,/);
  // A date just made private can never go out: Share waits for every switch first.
  const share = readRepositoryFile("src/modules/timeline/components/share/use-share.ts");
  const settled = share.indexOf("if (!(await settled())) return");
  assert.ok(settled !== -1 && settled < share.indexOf("await sharePlanAction("));
});
