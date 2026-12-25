import assert from "node:assert/strict";
import test from "node:test";
import { hubPages } from "./hub-pages";
import { weddingHubRows } from "./shell-nav";
import { weddingSegment, weddingUrl } from "@/lib/projects/wedding-address";

const WEDDING = { id: "ws-11111111-1111-4111-8111-1111113f2b8c", name: "Aoife & Conor" };
const OTHER = { id: "ws-22222222-2222-4222-8222-2222223f2b8c", name: "The new kitchen" };
const open = (page: string) => weddingUrl(OTHER, page);
const led = (hub: Parameters<typeof hubPages>[0]) => hubPages(hub, open).map((page) => [page.label, page.href]);

test("the search leads to the pages the sidebar's hub lists, on the wedding it opens", () => {
  const pages = weddingHubRows({ demo: false, hasWedding: true });
  assert.deepEqual(led({ demo: false, wedding: weddingSegment(WEDDING) }), pages.map((row) => [row.label, weddingUrl(WEDDING, row.page)]));
  // In demo mode with no list yet, they are the open wedding's.
  assert.deepEqual(led({ demo: true, wedding: null }), pages.map((row) => [row.label, open(row.page)]));
});

test("with no wedding the search has the hub itself, once, and says what it is", () => {
  const [hub, ...more] = hubPages({ demo: false, wedding: null }, open);
  assert.deepEqual([hub!.label, more.length], ["Wedding hub", 0]);
  assert.match(hub!.promise, /Guests, Money, Seating and Run sheet/);
});

test("somebody who types an ordinary word finds the tool that has it", () => {
  const found = (word: string) => hubPages({ demo: false, wedding: weddingSegment(WEDDING) }, open)
    .filter((page) => `${page.label} ${page.searchTerms}`.toLowerCase().split(/\s+/).some((term) => term.startsWith(word)))
    .map((page) => page.label);
  assert.deepEqual(found("guest"), ["Guests"]);
  assert.deepEqual(found("rsvp"), ["Guests"]);
  assert.deepEqual(found("budget"), ["Money"]);
  assert.deepEqual(found("payment"), ["Money"]);
  assert.deepEqual(found("table"), ["Seating"]);
  assert.deepEqual(found("order"), ["Run sheet"]);
  assert.deepEqual(found("wedding"), ["Guests", "Money", "Seating", "Run sheet"]);
});
