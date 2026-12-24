import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProjectId } from "@/lib/projects/project-ref";
import {
  PROJECT_DESTINATION_SURFACES,
  buildProjectUrl,
  parseProjectDestination,
  projectPageUrl,
  projectSummaryUrl,
  type ProjectDestination,
} from "@/lib/projects/project-url";

const AOIFE = { id: "ws-11111111-1111-4111-8111-1111113f2b8c", name: "Aoife & Conor" };

test("every place a switch may land has one address, on the wedding it is for", () => {
  const addresses: [ProjectDestination, string][] = [
    [{ surface: "tasks" }, "/aoife-and-conor-3f2b8c/tasks"],
    [{ surface: "tasks", view: "board" }, "/aoife-and-conor-3f2b8c/tasks"],
    [{ surface: "tasks", view: "list" }, "/aoife-and-conor-3f2b8c/tasks/list"],
    [{ surface: "tasks", view: "calendar" }, "/aoife-and-conor-3f2b8c/tasks/calendar"],
    [{ surface: "timeline" }, "/aoife-and-conor-3f2b8c/timeline"],
    // One Project's page, and the list of every Project, are different places.
    [{ surface: "project" }, "/aoife-and-conor-3f2b8c/overview"],
    [{ surface: "projects" }, "/aoife-and-conor-3f2b8c/projects"],
    [{ surface: "settings" }, "/aoife-and-conor-3f2b8c/settings"],
    [{ surface: "home" }, "/aoife-and-conor-3f2b8c"],
  ];
  assert.deepEqual(
    [...new Set(addresses.map(([{ surface }]) => surface))].sort(),
    [...PROJECT_DESTINATION_SURFACES].sort(),
    "every allowlisted surface must be exercised here",
  );
  for (const [destination, address] of addresses) assert.equal(buildProjectUrl(destination, AOIFE), address);
  assert.equal(projectPageUrl(AOIFE, "#wedding-date"), "/aoife-and-conor-3f2b8c/overview#wedding-date");
  assert.equal(projectSummaryUrl(AOIFE), "/aoife-and-conor-3f2b8c/summary");
});

test("the destination allowlist refuses anything it does not name", () => {
  for (const value of [
    null,
    "/tasks",
    { surface: "admin" },
    { surface: "tasks", view: "gantt" },
    // Schedule is retired: /{wedding}/timeline is the Timeline product.
    { surface: "tasks", view: "timeline" },
    { surface: "notes", view: "inbox" },
    { returnTo: "https://evil.example" },
  ]) assert.equal(parseProjectDestination(value), null, JSON.stringify(value));
  // Only what it names is kept, so nothing else can ride along.
  assert.deepEqual(parseProjectDestination({ surface: "timeline", timelineSlug: "../../evil" }), { surface: "timeline" });
  assert.deepEqual(parseProjectDestination({ surface: "settings", tab: "danger" }), { surface: "settings" });
  assert.deepEqual(parseProjectDestination({ surface: "tasks", view: "board" }), { surface: "tasks", view: "board" });
});

test("parseProjectId refuses the shapes a Project id can never have", () => {
  assert.equal(parseProjectId(undefined), null);
  assert.equal(parseProjectId(null), null);
  assert.equal(parseProjectId(""), null);
  assert.equal(parseProjectId("-leading-hyphen"), null);
  assert.equal(parseProjectId("has space"), null);
  assert.equal(parseProjectId("a".repeat(129)), null);
  assert.equal(parseProjectId(["ws-a", "ws-b"]), null);
  assert.equal(parseProjectId("ws-a"), "ws-a");
});
