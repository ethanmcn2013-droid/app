import assert from "node:assert/strict";
import test from "node:test";
import { WEDDING_DESTINATIONS, weddingHubRows } from "./shell-nav";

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
