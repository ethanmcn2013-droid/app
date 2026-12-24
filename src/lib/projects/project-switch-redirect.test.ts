import { test } from "node:test";
import assert from "node:assert/strict";
import { isExpectedProjectSwitchRedirect } from "./project-switch-redirect";

const destination = "/niamh-and-eoin-b7d4e1/tasks";

test("the selected Project's Next redirect awaits route verification", () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: `NEXT_REDIRECT;push;${destination};303;`,
  });
  assert.equal(isExpectedProjectSwitchRedirect(redirect, destination), true);
  // The server uses the name as it is now, which may be newer than the one on screen.
  const renamed = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/niamh-and-eoin-byrne-b7d4e1/tasks;303;" });
  assert.equal(isExpectedProjectSwitchRedirect(renamed, destination), true);
});

test("an unrelated redirect or ordinary error cannot settle a Project switch", () => {
  const otherProject = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;push;/niamh-and-eoin-3f2b8c/tasks;303;",
  });
  assert.equal(isExpectedProjectSwitchRedirect(otherProject, destination), false);
  assert.equal(isExpectedProjectSwitchRedirect(new Error("network failure"), destination), false);
  assert.equal(isExpectedProjectSwitchRedirect({ digest: `NEXT_REDIRECT;push;${destination};invalid;` }, destination), false);
});
