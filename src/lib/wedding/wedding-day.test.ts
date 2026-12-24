import assert from "node:assert/strict";
import { test } from "node:test";
import { projectOwnDay, projectTargetDay, weddingDay } from "./wedding-day";

const own = (primaryDate: string | null, primaryDateLabel: string | null = null) => ({ primaryDate, primaryDateLabel });

test("a wedding's date is read from whichever place has it", () => {
  assert.equal(weddingDay(own(null), "2027-09-18"), "2027-09-18");
  assert.equal(weddingDay(own("2027-09-18"), null), "2027-09-18");
  assert.equal(weddingDay(own("2027-09-18"), ""), "2027-09-18");
  assert.equal(weddingDay(own(null), undefined), null);
  // A day that doesn't exist is no date, so it never hides a real one.
  assert.equal(weddingDay(own("2027-02-30"), "2027-09-18"), "2027-09-18");
  assert.equal(weddingDay(own("2027-09-18", "Wedding date"), "soon"), "2027-09-18");
});

test("of two different days, one saved as the wedding date wins; one given at sign-up does not", () => {
  assert.equal(weddingDay(own("2027-06-12", "Wedding date"), "2027-09-18"), "2027-06-12");
  for (const label of ["Wedding", "The day", null]) assert.equal(weddingDay(own("2027-06-12", label), "2027-09-18"), "2027-09-18");
});

test("a Project that isn't a wedding keeps its own date and its target apart", () => {
  const project = { contextType: "project", activeDomain: "student", templateId: null, ...own("2027-05-10", "Exams") };
  assert.equal(projectOwnDay(project, "2027-06-01"), "2027-05-10");
  assert.equal(projectOwnDay({ ...project, primaryDate: null }, "2027-06-01"), null);
  assert.equal(projectTargetDay(project, " 2027-06-01 "), "2027-06-01");
  assert.equal(projectTargetDay(project, ""), null);
  for (const wedding of [{ contextType: "wedding" }, { activeDomain: "wedding" }, { templateId: "wedding-planning-workspace" }]) {
    assert.equal(projectOwnDay({ ...project, ...wedding, primaryDate: null }, "2027-06-01"), "2027-06-01");
    assert.equal(projectTargetDay({ ...project, ...wedding }, null), "2027-05-10");
  }
});
