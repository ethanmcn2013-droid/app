import assert from "node:assert/strict";
import { test } from "node:test";

process.env.SIGNAL_ACCESS_MODE = "demo";
process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "demo";

test("the calendar file opens, and is sent fresh each time", async () => {
  const { GET } = await import("./[workspaceId]/route");
  const { DEMO_WORKSPACE_ID } = await import("@/server/demo/tasks-demo");
  const response = await GET(new Request("https://app.example.test/"), {
    params: Promise.resolve({ workspaceId: DEMO_WORKSPACE_ID }),
  });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /^BEGIN:VCALENDAR/);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});
