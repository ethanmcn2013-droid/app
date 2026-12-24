/**
 * Share open on a wedding's timelines, which is where the old "Shared pages"
 * address goes (`old-addresses.ts`).
 *
 *   node --import tsx --import ./src/test/register-server-only.mjs --test \
 *     src/modules/timeline/app/audience/shared-pages-redirect.test.ts
 */
process.env.SIGNAL_ACCESS_MODE = "demo";
process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "demo";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as nodeModule from "node:module";
import test from "node:test";
import type { ReactElement } from "react";

// The pages import their styles, which mean nothing to Node.
type Load = (url: string, context: unknown, next: (url: string, context: unknown) => unknown) => unknown;
// Node 22 has this; the types here are Node 20's.
(nodeModule as unknown as { registerHooks: (hooks: { load: Load }) => void }).registerHooks({
  load: (url, context, next) =>
    url.endsWith(".css") ? { format: "commonjs", source: "module.exports = {};", shortCircuit: true } : next(url, context),
});

/** A review wedding with several timelines, where the shared one isn't the first. */
const WEDDING = { id: "wedding-planning", name: "Wedding planning" };
const AT = "/wedding-planning-anning";

/** Where a page sends the reader, "not found", or what it draws. */
async function opens(page: () => Promise<unknown>): Promise<unknown> {
  try {
    return await page();
  } catch (error) {
    const digest = String((error as { digest?: string }).digest);
    if (digest.startsWith("NEXT_REDIRECT;")) return digest.split(";")[2]!;
    if (digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return "not found";
    throw error;
  }
}

test("with no timeline named, Share opens on the one that is shared", async () => {
  const { default: TimelineHome } = await import("../page");
  const { getProjectsForWorkspace } = await import("@/modules/timeline/server/db/timeline-queries");
  const plans = await getProjectsForWorkspace(WEDDING.id);
  assert.ok(plans.length > 1 && plans[0]!.slug !== "mara-and-finn", "the fixture can tell the shared timeline from the first one");
  assert.equal(await opens(() => TimelineHome({ wedding: WEDDING, query: { share: "open" } })), `${AT}/timeline/mara-and-finn?share=open`);
  // Without Share, the wedding's own timeline is drawn where it is.
  const drawn = (await opens(() => TimelineHome({ wedding: WEDDING, query: {} }))) as ReactElement<{ planSlug: string }>;
  assert.equal(drawn.props.planSlug, plans[0]!.slug);
});

test("a timeline the reader does not have is not found", async () => {
  const { default: PlanPage } = await import("../plan/[projectSlug]/page");
  assert.equal(await opens(() => PlanPage({ wedding: WEDDING, projectSlug: "not-a-plan", query: {} })), "not found");
});

test("Page details goes back to its timeline, and to Share on it", async () => {
  const { default: DetailsPage } = await import("./[publicationId]/page");
  const { getOwnerAudiencePublications } = await import("@/modules/timeline/server/audience-timeline");
  const [shared] = await getOwnerAudiencePublications(WEDDING.id);
  const details = (await opens(() => DetailsPage({ wedding: WEDDING, publicationId: shared!.id }))) as ReactElement<{ planHref: string; shareHref: string }>;
  // It belongs to no wedding of its own, so its links name it.
  assert.equal(details.props.planHref, `${AT}/timeline/${shared!.projectSlug}`);
  assert.equal(details.props.shareHref, `${AT}/timeline/${shared!.projectSlug}?share=open`);
  assert.equal(await opens(() => DetailsPage({ wedding: WEDDING, publicationId: "not-a-page" })), "not found");
});

test("a timeline with no project can be connected to one, with dates or without, by its owner only", () => {
  // Without dates it has no page of its own, so it is connected from the reader's own list.
  const index = readFileSync(new URL("../page.tsx", import.meta.url), "utf8");
  assert.match(index, /\{plans\.length === 0 && !ref && !demo \? <ConnectProjectForm workspaceSlug=\{workspace\.slug\} \/> : null\}/);
  assert.match(index, /withProjectIdentities\(userId, await listedTimelineWorkspaces\(userId\)\)/);
  const plan = readFileSync(new URL("../plan/[projectSlug]/page.tsx", import.meta.url), "utf8");
  assert.match(plan, /connect=\{owns && !archived && !suiteProjectId && !isDemoMode\(\) \? <ConnectProjectForm workspaceSlug=\{workspace\.slug\} \/> : undefined\}/);
  const view = readFileSync(new URL("../plan/[projectSlug]/_components/m4-owner-view.tsx", import.meta.url), "utf8");
  // Offered whenever the page sends it: having dates already is no reason to hide it.
  assert.match(view, /suggestions=\{chips\.length > 0 \? <M4FirstDateChips [^\n]* \/> : connect\}/);
  // The page is drawn again afterwards, so a project connected here brings its day and dates with it.
  const actions = readFileSync(new URL("../../server/actions/audience-timeline.ts", import.meta.url), "utf8");
  const connect = actions.slice(actions.indexOf("export async function connectSuiteWorkspaceAction("), actions.indexOf("\nexport ", actions.indexOf("export async function connectSuiteWorkspaceAction(") + 1));
  assert.match(connect, /revalidatePath\(WEDDING_PAGES, "layout"\);/);
});
