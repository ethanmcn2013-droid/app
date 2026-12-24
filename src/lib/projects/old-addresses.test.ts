import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { isBarePage, readOldAddress } from "./old-addresses";

const ID = "ws-11111111-1111-4111-8111-1111113f2b8c";

/** Where an old address goes, with `{w}` for its wedding. */
function forward(address: string): string | null {
  const url = new URL(address, "https://app.example");
  const path = url.pathname.replace(/^\/app(?=\/|$)/, "").split("/").filter(Boolean);
  const query: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    const all = url.searchParams.getAll(key);
    query[key] = all.length === 1 ? all[0]! : all;
  }
  const old = readOldAddress(path, query);
  return old && `${old.id ?? "last"} ${old.page}${old.query}`;
}

test("every old address goes to exactly one new one", () => {
  for (const [old, page] of [
    ["/app", "/"],
    ["/app/home", "/"],
    ["/app/project", "/projects"],
    ["/app/projects", "/projects"],
    ["/app/files", "/files"],
    ["/app/analytics", "/analytics"],
    ["/app/tasks", "/tasks"],
    ["/app/tasks/list", "/tasks/list"],
    ["/app/tasks/calendar", "/tasks/calendar"],
    ["/app/task/t-91c2ab00", "/tasks/t-91c2ab00"],
    ["/app/my-tasks", "/my-tasks"],
    ["/app/your-work", "/my-tasks"],
    ["/app/archived", "/archived"],
    ["/app/import", "/import"],
    ["/app/timeline", "/timeline"],
    ["/app/timeline/our-day", "/timeline/our-day"],
    ["/app/timeline/our-day/preview", "/timeline/our-day?view=guest"],
    ["/app/timeline/our-day/current-preview", "/timeline/our-day/current-preview"],
    ["/app/timeline/audience", "/timeline?share=open"],
    ["/app/timeline/audience/pub-1", "/timeline/audience/pub-1"],
    ["/app/wedding", "/guests"],
    ["/app/wedding/guests", "/guests"],
    ["/app/wedding/money", "/money"],
    ["/app/wedding/seating", "/seating"],
    ["/app/project/overview", "/overview"],
    ["/app/settings", "/settings"],
    ["/app/tools", "/tools"],
    ["/app/tools/wedding-planner", "/tools/wedding-planner"],
    ["/app/automations", "/automations"],
    ["/app/automations/auto-1", "/automations/auto-1"],
    ["/print/board", "/print/board"],
    ["/print/list", "/print/list"],
    ["/print/calendar", "/print/calendar"],
    ["/print/summary", "/print/summary"],
    ["/print/timeline", "/print/board"],
    ["/app/signal", "/"],
    ["/app/signal/insights/deep", "/"],
    ["/app/home/briefing/today", "/"],
    ["/app/brief/today", "/"],
    ["/app/notes/n-1", "/"],
    ["/app/inbox", "/"],
    ["/app/messages/c-1", "/"],
    ["/app/board", "/tasks"],
    ["/app/tasks/board", "/tasks"],
    ["/app/tasks/timeline", "/tasks"],
    ["/app/list", "/tasks/list"],
    ["/app/calendar", "/tasks/calendar"],
    ["/app/plan", "/timeline"],
    ["/app/plan/our-day", "/timeline/our-day"],
    ["/tasks/list", "/tasks/list"],
    ["/guests", "/guests"],
    ["/overview", "/overview"],
    ["/summary", "/summary"],
  ] as const) {
    assert.equal(forward(old), `last ${page}`, old);
    assert.equal(forward(`${old}?workspaceId=${ID}`), `${ID} ${page}`, `${old} with a wedding`);
  }
  assert.equal(forward(`/app/projects/${ID}/summary`), `${ID} /summary`);
  assert.equal(forward(`/app?contextVersion=2&workspaceId=${ID}&planningPeriodId=p-1`), `${ID} /my-tasks`);
});

test("only view state survives, and it survives whole", () => {
  assert.equal(
    forward(`/app/tasks?project=aoife-and-conor&workspaceId=${ID}&task=t-1&sourceProduct=tasks&contextVersion=2&planningPeriodId=p-1&projectId=x&_rsc=1`),
    `${ID} /tasks?task=t-1`,
  );
  assert.equal(forward(`/app/analytics?workspaceId=${ID}&range=90&view=projects&sort=name`), `${ID} /analytics?range=90&view=projects&sort=name`);
  assert.equal(forward(`/app/timeline?open=project&workspaceId=${ID}&zoom=month`), `${ID} /timeline?zoom=month`);
  assert.equal(forward("/app/signal?scope=team&range=7"), "last /");
});

test("a wedding named twice, or in the wrong shape, was not named", () => {
  assert.equal(forward(`/app/tasks?workspaceId=${ID}&workspaceId=ws-other`), "last /tasks");
  assert.equal(forward("/app/tasks?workspaceId=../../etc"), "last /tasks");
  assert.equal(forward("/app/tasks?workspaceId="), "last /tasks");
});

test("a task or a timeline is carried, so its own wedding can be found", () => {
  assert.equal(readOldAddress(["task", "t-1"], {})?.task, "t-1");
  assert.equal(readOldAddress(["tasks"], { task: "t-1" })?.task, "t-1");
  assert.equal(readOldAddress(["timeline", "our-day"], {})?.plan, "our-day");
  assert.equal(readOldAddress(["timeline"], { projectSlug: "our-day" })?.plan, "our-day");
});

test("anything else is not ours, and can't leave the site", () => {
  for (const path of [
    ["nope"], ["tasks", "t-1", "more"], ["task", "%2e%2e"], ["timeline", "a%2Fb"], ["timeline", "//evil.example"],
    ["timeline", "our-day", "nope"], ["projects", ID], ["projects", "%2F%2Fevil", "summary"], ["wedding", "nope"],
    ["automations", "a", "b"], ["timeline", "audience", "a", "b"], ["print", "nope", "x"],
  ]) {
    assert.equal(readOldAddress(path, {}), null, path.join("/"));
  }
});

test("bare pages are the app's own words, and never the account settings", () => {
  for (const path of ["/tasks", "/tasks/list", "/guests", "/print/board"]) assert.equal(isBarePage(path), true, path);
  for (const path of ["/", "/settings", "/settings/profile", "/sign-in", "/task", "/taskss", "/aoife-3f2b8c/tasks", "/s/abc"]) {
    assert.equal(isBarePage(path), false, path);
  }
});

/**
 * An old address still opens, so a page that writes one doesn't look broken.
 * It costs an extra step on every press and forgets which wedding it was on.
 */
test("no page writes an old address", () => {
  const src = new URL("../../", import.meta.url);
  // The gate forwards them, crawlers are kept off them, and Home with no wedding is one.
  const allowed = new Set(["proxy.ts", "app/robots.ts", "lib/projects/wedding-address.ts"]);
  const files = readdirSync(src, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|fixture/.test(file) && !allowed.has(file));
  assert.ok(files.length > 1000, "the whole source was read");
  const found = files.flatMap((file) => {
    const code = readFileSync(new URL(encodeURI(file).replaceAll("#", "%23"), src), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|\s)\/\/.*$/gm, "$1");
    return /["'`}]\/app[/"'`?#]|[?&](?:workspaceId|project)=|URLSearchParams\(\{[^}]*\b(?:workspaceId|project)\b/.test(code) ? [file] : [];
  });
  assert.deepEqual(found, []);
});
