import { test } from "node:test";
import assert from "node:assert/strict";
import { floorProjectName, projectDisplayName } from "./floor-project-name";

test("the workspace name wins over a stale board-name override", () => {
  assert.equal(projectDisplayName({ workspaceName: "Personal", boardName: "Sept 1st Launch" }), "Personal");
  assert.equal(
    floorProjectName({ workspaceName: "Personal", boardName: "Sept 1st Launch", domainExample: "Q3 Launch" }),
    "Personal",
  );
});

test("the override stands in only when the workspace has no name", () => {
  assert.equal(projectDisplayName({ workspaceName: "  ", boardName: "Harbour Room" }), "Harbour Room");
  assert.equal(projectDisplayName({ workspaceName: null, boardName: null }), null);
  assert.equal(floorProjectName({ workspaceName: null, boardName: null, domainExample: "Q3 Launch" }), "Q3 Launch");
  assert.equal(floorProjectName({ workspaceName: null, boardName: null, domainExample: null }), "This project");
});
