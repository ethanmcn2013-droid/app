import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PROJECT_PAGE_PATH } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";

const require = createRequire(import.meta.url);
function load(file: URL, boundaries: Record<string, unknown>) {
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const exports: Record<string, unknown> = {};
  vm.runInNewContext(code, { exports, require: (id: string) => {
    if (Object.hasOwn(boundaries, id)) return boundaries[id];
    if (["react", "react/jsx-runtime", "next/link"].includes(id)) return require(id);
    throw Error(`Unexpected fixture import ${id}`);
  } });
  return exports;
}
/** Named here, not in the page's own folder: a test runner reads its brackets as a pattern. */
const TASKS_PAGE = new URL("../../app/(signed-in)/[wedding]/tasks/page.tsx", import.meta.url);
const project = { id: "project-exact", name: "Aoife & Conor", capabilities: {}, completedAt: null };
const WeddingLink = ({ page, ...props }: { page: string }) => createElement("a", { ...props, href: weddingUrl(project, page) });
const ProjectUnavailable = () => createElement("div", null, "unavailable");
const welcome = load(new URL("./venue-welcome-card.tsx", import.meta.url), {
  "@/lib/use-hydrated": { useHydrated: () => true },
  "@/lib/product-urls": { PROJECT_PAGE_PATH },
  "@/components/app/wedding-link": { WeddingLink },
});

for (const canManage of [true, false]) for (const weddingDate of [null, "2029-06-01"]) {
  test(`actual Tasks strip and hydrated welcome: manager=${canManage}, date=${weddingDate}`, async () => {
    const actors: string[] = [];
    const boundaries = {
      "@/lib/product-urls": { PROJECT_PAGE_PATH }, "@/lib/projects/wedding-address": { weddingUrl },
      "@/server/db/sponsored-wedding-date": { readSponsoredWeddingDate: async (_db: unknown, scope: { actorUserId: string }) => {
        actors.push(`date:${scope.actorUserId}`); return { canManage, weddingDate };
      } },
      "@/server/db": { db: {} },
      "@/lib/access-mode": { isDemoMode: () => false },
      "@/server/db/venue-welcome": { detectVenueWelcome: async (actor: string) => {
        actors.push(`venue:${actor}`); return { sponsorName: "Synthetic venue", sponsorSlug: "synthetic", code: "SYNTHETIC" };
      }, markVenueEntitlementReached: async (actor: string) => { actors.push(`mark:${actor}`); } },
      "@/components/welcome/venue-welcome-card": welcome,
      "@/components/hybrid/hybrid-workspace": { HybridWorkspace: () => null },
      "@/components/app/tasks-runtime-mount": { TasksRuntimePageMount: ({ children }: { children: React.ReactNode }) => createElement("div", null, children) },
      "@/components/app/templated-toast": { TemplatedToast: () => null },
      "@/components/app/project/project-unavailable": { ProjectUnavailable },
      "@/server/projects/wedding-route": { openWedding: async () => ({ kind: "ready", workspaceId: project.id, project, actorUserId: "mapped-internal-actor" }) },
      "@/server/demo/tasks-demo": {},
    };
    const { default: Page } = load(TASKS_PAGE, boundaries);
    const tree = await (Page as (props: unknown) => Promise<ReturnType<typeof createElement>>)({ params: Promise.resolve({ wedding: "aoife-and-conor-texact" }), searchParams: Promise.resolve({ welcome: "venue" }) });
    const html = renderToStaticMarkup(tree);
    assert.deepEqual(actors, ["date:mapped-internal-actor", "venue:mapped-internal-actor", "mark:mapped-internal-actor"]);
    assert.equal((html.match(/href="\/aoife-and-conor-texact\/overview#wedding-date"/g) ?? []).length, 2);
    if (canManage) {
      assert.match(html, /Add or update your wedding date/);
      assert.ok(html.includes(weddingDate ? "View or update wedding date" : "Add your wedding date"));
    } else {
      assert.equal((html.match(/>View wedding date<\/a>/g) ?? []).length, 2);
      assert.doesNotMatch(html, /Add your wedding date|Add or update your wedding date|View or update wedding date/);
      assert.match(html, /Someone who can manage this project can add the wedding date/);
    }
  });
}

test("Tasks refusal stops before wedding or venue reads", async () => {
  const forbidden = () => { throw Error("refused route crossed a private read"); };
  const { default: Page } = load(TASKS_PAGE, {
    "@/lib/product-urls": { PROJECT_PAGE_PATH }, "@/lib/projects/wedding-address": { weddingUrl },
    "@/server/db/sponsored-wedding-date": { readSponsoredWeddingDate: forbidden },
    "@/server/db": { db: {} },
    "@/lib/access-mode": { isDemoMode: forbidden },
    "@/server/db/venue-welcome": { detectVenueWelcome: forbidden, markVenueEntitlementReached: forbidden },
    "@/components/welcome/venue-welcome-card": welcome,
    "@/components/hybrid/hybrid-workspace": { HybridWorkspace: forbidden },
    "@/components/app/tasks-runtime-mount": { TasksRuntimePageMount: forbidden },
    "@/components/app/templated-toast": { TemplatedToast: forbidden },
    "@/components/app/project/project-unavailable": { ProjectUnavailable },
    "@/server/projects/wedding-route": { openWedding: async () => null },
    "@/server/demo/tasks-demo": {},
  });
  const tree = await (Page as (props: unknown) => Promise<ReturnType<typeof createElement>>)(
    { params: Promise.resolve({ wedding: "not-mine-texact" }), searchParams: Promise.resolve({ welcome: "venue" }) });
  assert.equal(renderToStaticMarkup(tree), "<div>unavailable</div>");
});
