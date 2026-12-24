import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allTimelinesUrl,
  timelineLinks,
  timelineUrl,
  toAuthorizedProjectOptions,
} from "./project-switcher-model";

const AOIFE = { id: "ws-11111111-1111-4111-8111-1111113f2b8c", name: "Aoife & Conor" };

describe("Timeline project switcher model", () => {
  it("gives the wedding's own timeline the plain address, and names only another one", () => {
    const hrefFor = timelineLinks(AOIFE, [{ slug: "our-day" }, { slug: "the hen" }]);
    assert.equal(hrefFor("our-day"), "/aoife-and-conor-3f2b8c/timeline");
    assert.equal(hrefFor(null), "/aoife-and-conor-3f2b8c/timeline");
    assert.equal(hrefFor("the hen"), "/aoife-and-conor-3f2b8c/timeline/the%20hen");
    assert.equal(hrefFor("our-day", "share"), "/aoife-and-conor-3f2b8c/timeline?share=open");
    assert.equal(hrefFor("the hen", "share"), "/aoife-and-conor-3f2b8c/timeline/the%20hen?share=open");
  });

  it("names every timeline from the wedding the reader is in, or from none", () => {
    assert.equal(allTimelinesUrl(AOIFE), "/aoife-and-conor-3f2b8c/timeline?scope=all");
    assert.equal(allTimelinesUrl(null), "/timeline?scope=all");
    assert.equal(timelineUrl(null, "spring"), "/timeline/spring");
  });

  it("exposes projects from the authorised workspace only", () => {
    const options = toAuthorizedProjectOptions(
      [
        { workspaceSlug: "allowed", slug: "a", name: "Project A" },
        { workspaceSlug: "other", slug: "private", name: "Private project" },
        { workspaceSlug: "allowed", slug: "b", name: "Project B" },
      ],
      "allowed",
    );

    assert.deepEqual(options, [
      { slug: "a", name: "Project A" },
      { slug: "b", name: "Project B" },
    ]);
  });
});
