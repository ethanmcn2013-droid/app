/**
 * The old "Shared pages" address opens the plan with Share open.
 *
 *   node --import tsx --import ./src/test/register-server-only.mjs --test \
 *     src/modules/timeline/app/audience/shared-pages-redirect.test.ts
 */
process.env.SIGNAL_ACCESS_MODE = "demo";
process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "demo";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

type Asked = { workspaceId?: string; planningPeriodId?: string; project?: string };

/** Where the page sends the reader, or "not found". */
async function opens(asked: Asked): Promise<string> {
  const { default: Page } = await import("./page");
  try {
    await Page({ searchParams: Promise.resolve(asked) });
  } catch (error) {
    const digest = String((error as { digest?: string }).digest);
    if (digest.startsWith("NEXT_REDIRECT;")) return digest.split(";")[2]!;
    if (digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return "not found";
    throw error;
  }
  throw new Error("the page must send the reader somewhere");
}

test("the plan asked for opens with Share open, in the same Project", async () => {
  assert.equal(
    await opens({ workspaceId: "wedding-planning", project: "mara-and-finn" }),
    "/app/timeline/mara-and-finn?workspaceId=wedding-planning&share=open",
  );
});

test("with no plan named, the one that is shared opens", async () => {
  const { getProjectsForWorkspace } = await import("@/modules/timeline/server/db/timeline-queries");
  const plans = await getProjectsForWorkspace("wedding-planning");
  assert.ok(plans.length > 1 && plans[0]!.slug !== "mara-and-finn", "the fixture can tell the shared plan from the first one");
  assert.equal(
    await opens({ workspaceId: "wedding-planning" }),
    "/app/timeline/mara-and-finn?workspaceId=wedding-planning&share=open",
  );
});

test("a plan or a Project the reader does not have is not found", async () => {
  assert.equal(await opens({ workspaceId: "wedding-planning", project: "not-a-plan" }), "not found");
  assert.equal(await opens({ workspaceId: "not-a-project" }), "not found");
});

test("Page details goes back to its plan, and to Share on it", () => {
  const details = readFileSync(new URL("./[publicationId]/page.tsx", import.meta.url), "utf8");
  assert.match(details, /planHref=\{buildTimelineProjectHref\(plan\?\.slug \?\? null, planContext\)\}/);
  assert.match(details, /shareHref=\{buildTimelineProjectHref\(plan\?\.slug \?\? null, \{ \.\.\.planContext, share: true \}\)\}/);
  const studio = readFileSync(new URL("./artifact-studio.tsx", import.meta.url), "utf8");
  assert.match(studio, /<Link className=\{styles\.back\} href=\{planHref\}>/);
  assert.match(studio, /href=\{shareHref\}>Manage sharing<\/Link>/);
});

test("a timeline with no project can be connected to one, with dates or without, by its owner only", () => {
  const index = readFileSync(new URL("../page.tsx", import.meta.url), "utf8");
  assert.match(index, /\{workspace\.ownerUserId === userId && !isDemoMode\(\) \? <ConnectProjectForm workspaceSlug=\{workspace\.slug\} \/> : null\}/);
  const plan = readFileSync(new URL("../plan/[projectSlug]/page.tsx", import.meta.url), "utf8");
  assert.match(plan, /connect=\{owns && !archived && !suiteProjectId && !isDemoMode\(\) \? <ConnectProjectForm workspaceSlug=\{workspace\.slug\} \/> : undefined\}/);
  const view = readFileSync(new URL("../plan/[projectSlug]/_components/m4-owner-view.tsx", import.meta.url), "utf8");
  // Offered whenever the page sends it: having dates already is no reason to hide it.
  assert.match(view, /suggestions=\{chips\.length > 0 \? <M4FirstDateChips [^\n]* \/> : connect\}/);
  // The page is drawn again afterwards, so a project connected here brings its day and dates with it.
  const actions = readFileSync(new URL("../../server/actions/audience-timeline.ts", import.meta.url), "utf8");
  const connect = actions.slice(actions.indexOf("export async function connectSuiteWorkspaceAction("), actions.indexOf("\nexport ", actions.indexOf("export async function connectSuiteWorkspaceAction(") + 1));
  assert.match(connect, /revalidatePath\("\/app\/timeline", "layout"\);/);
});
