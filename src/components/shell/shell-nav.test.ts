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
import { weddingUrl } from "@/lib/projects/wedding-address";

const labels = (rows: ReturnType<typeof weddingHubRows>) => rows.map((row) => row.label);
/** A page as the address bar has it. */
const on = (page: string) => weddingUrl({ id: "ws-11111111-1111-4111-8111-1111113f2b8c", name: "Aoife & Conor" }, page);

test("the Wedding hub names the three tools the same way in demo and real", () => {
  const demo = weddingHubRows({ demo: true, hasWedding: false, hasGuests: false });
  const real = weddingHubRows({ demo: false, hasWedding: true, hasGuests: true });
  assert.deepEqual(labels(demo), ["Guests", "Money", "Seating"]);
  assert.deepEqual(labels(real), labels(demo));
  assert.deepEqual(real.map((row) => row.page), ["/guests", "/money", "/seating"]);
});

test("Seating waits for the first guest; Guests and Money never wait", () => {
  assert.deepEqual(labels(weddingHubRows({ demo: false, hasWedding: true, hasGuests: false })), ["Guests", "Money"]);
});

test("with no wedding to open, the hub is one Guests row to the hub page", () => {
  const rows = weddingHubRows({ demo: false, hasWedding: false, hasGuests: false });
  assert.deepEqual(labels(rows), ["Guests"]);
  assert.equal(rows[0]!.page, "/tools/wedding-planner");
});

test("the sidebar is Home, Tasks and Timeline, then the Wedding hub", () => {
  assert.deepEqual(PRIMARY_DESTINATIONS.map((row) => row.id), ["home", "tasks", "timeline"]);
  assert.deepEqual(SIDEBAR_GROUPS.map((group) => group.id), ["wedding-hub"]);
});

test("Home is the current row on each of its four tabs, and one tab is current", () => {
  for (const tab of HOME_TABS) {
    assert.equal(activeDestinationId(on(tab.page)), "home", tab.page);
    assert.equal(homeTabForPath(on(tab.page)), tab, tab.page);
  }
  assert.deepEqual(HOME_TABS.map((tab) => tab.page), ["/", "/projects", "/files", "/analytics"]);
  for (const elsewhere of ["/tasks", "/timeline", "/guests", "/settings"]) {
    assert.equal(homeTabForPath(on(elsewhere)), null, elsewhere);
  }
});

test("the breadcrumb follows the tab, and Overview is Home itself", () => {
  const names = (page: string) => crumbsForPath(on(page)).map((crumb) => crumb.label).slice(1);
  assert.deepEqual(names("/"), ["Home"]);
  assert.deepEqual(names("/files"), ["Home", "Files"]);
  assert.deepEqual(names("/projects"), ["Home", "Projects"]);
});

test("no list and no breadcrumb names Automations or the tools directory", () => {
  const listed = [...HOME_TABS, ...PRIMARY_DESTINATIONS, ...UTILITY_DESTINATIONS, ...WEDDING_DESTINATIONS, ...FOOTER_DESTINATIONS];
  for (const dropped of ["/automations", "/automations/rule-1", "/tools"]) {
    assert.equal(listed.some((entry) => entry.page === dropped), false, dropped);
    assert.equal(activeDestinationId(on(dropped)), null, dropped);
    assert.equal(crumbsForPath(on(dropped)).length, 1, dropped);
  }
});
