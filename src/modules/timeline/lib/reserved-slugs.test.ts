import assert from "node:assert/strict";
import test from "node:test";

import { RESERVED_SLUGS, isValidSlug, planSlugFor } from "./reserved-slugs";

test("static Timeline routes stay reserved for workspace and project slugs", () => {
  for (const slug of ["lab", "waitlist", "the-wedding"]) {
    assert.equal(RESERVED_SLUGS.has(slug), true, `${slug} must be reserved`);
    assert.equal(isValidSlug(slug), false, `${slug} must not validate as a user slug`);
  }
});

test("ordinary shareable slugs remain valid", () => {
  assert.equal(isValidSlug("summer-wedding"), true);
  assert.equal(isValidSlug("venue-2027"), true);
});

test("a Project's first plan takes a valid slug from its name, with no naming step", () => {
  assert.equal(planSlugFor("Harbour Room wedding"), "harbour-room-wedding");
  assert.equal(planSlugFor("Q4"), "q4-plan");
  assert.equal(planSlugFor("lab"), "lab-plan");
  assert.equal(planSlugFor("Ceol agus Cáca"), "ceol-agus-c-ca");
  assert.equal(planSlugFor("日本"), "project-plan");
  assert.equal(planSlugFor("An extremely long project name that runs on and on"), "an-extremely-long-project-name-t");
  for (const name of ["Q4", "lab", "日本", "--", "A very long name ending in a hyphen at char 32-"]) {
    assert.equal(isValidSlug(planSlugFor(name)), true, name);
  }
});
