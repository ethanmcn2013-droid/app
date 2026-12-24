import assert from "node:assert/strict";
import test from "node:test";
import {
  activeDestinationId,
  crumbsForPath,
  FOOTER_DESTINATIONS,
  HOME_TABS,
  homeTabForPath,
  PRIMARY_DESTINATIONS,
  SIDEBAR_GROUPS,
  UTILITY_DESTINATIONS,
  WEDDING_DESTINATIONS,
  weddingHubRows,
} from "./shell-nav";

const labels = (rows: ReturnType<typeof weddingHubRows>) => rows.map((row) => row.label);

test("the Wedding hub names the three tools the same way in demo and real", () => {
  const demo = weddingHubRows({ demo: true, weddingId: null, hasGuests: false });
  const real = weddingHubRows({ demo: false, weddingId: "p-wedding", hasGuests: true });
  assert.deepEqual(labels(demo), ["Guests", "Money", "Seating"]);
  assert.deepEqual(labels(real), labels(demo));
});

test("real rows open the wedding Project they belong to", () => {
  const real = weddingHubRows({ demo: false, weddingId: "p wedding", hasGuests: true });
  assert.deepEqual(real.map((row) => row.href), WEDDING_DESTINATIONS.map((row) => `${row.href}?workspaceId=p%20wedding`));
  assert.deepEqual(real.map((row) => row.id), ["wedding-guests", "wedding-money", "wedding-seating"]);
});

test("Seating waits for the first guest; Guests and Money never wait", () => {
  assert.deepEqual(labels(weddingHubRows({ demo: false, weddingId: "p-wedding", hasGuests: false })), ["Guests", "Money"]);
});

test("with no wedding to open, the hub is one Guests row to the hub page", () => {
  const rows = weddingHubRows({ demo: false, weddingId: null, hasGuests: false });
  assert.deepEqual(labels(rows), ["Guests"]);
  assert.equal(rows[0]!.href, "/app/tools/wedding-planner");
});

test("the sidebar is Home, Tasks and Timeline, then the Wedding hub", () => {
  assert.deepEqual(PRIMARY_DESTINATIONS.map((row) => row.id), ["home", "tasks", "timeline"]);
  assert.deepEqual(SIDEBAR_GROUPS.map((group) => group.id), ["wedding-hub"]);
});

test("Home is the current row on each of its four tabs, and one tab is current", () => {
  for (const tab of HOME_TABS) {
    assert.equal(activeDestinationId(tab.href), "home", tab.href);
    assert.equal(homeTabForPath(tab.href), tab, tab.href);
  }
  assert.deepEqual(HOME_TABS.map((tab) => tab.href), ["/app/home", "/app/project", "/app/files", "/app/analytics"]);
  for (const elsewhere of ["/app/tasks", "/app/timeline", "/app/wedding/guests", "/app/settings"]) {
    assert.equal(homeTabForPath(elsewhere), null, elsewhere);
  }
});

test("the breadcrumb follows the tab, and Overview is Home itself", () => {
  const names = (pathname: string) => crumbsForPath(pathname).map((crumb) => crumb.label).slice(1);
  assert.deepEqual(names("/app/home"), ["Home"]);
  assert.deepEqual(names("/app/files"), ["Home", "Files"]);
  assert.deepEqual(names("/app/project"), ["Home", "Projects"]);
});

test("no list and no breadcrumb names Automations or the tools directory", () => {
  const listed = [...HOME_TABS, ...PRIMARY_DESTINATIONS, ...UTILITY_DESTINATIONS, ...WEDDING_DESTINATIONS, ...FOOTER_DESTINATIONS];
  for (const dropped of ["/app/automations", "/app/automations/rule-1", "/app/tools"]) {
    assert.equal(listed.some((entry) => entry.href === dropped), false, dropped);
    assert.equal(activeDestinationId(dropped), null, dropped);
    assert.equal(crumbsForPath(dropped).length, 1, dropped);
  }
});
