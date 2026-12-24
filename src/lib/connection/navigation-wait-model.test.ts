import { test } from "node:test";
import assert from "node:assert/strict";
import { waitingRouter } from "./navigation-wait-model";

function fakeRouter() {
  const calls: string[] = [];
  return {
    calls,
    router: {
      push: (href: string, options?: unknown) => calls.push(`push ${href}${options ? " " + JSON.stringify(options) : ""}`),
      replace: (href: string) => calls.push(`replace ${href}`),
      refresh: () => calls.push("refresh"),
      back: () => calls.push("back"),
    },
  };
}

test("push and replace run inside the transition, with their options", () => {
  const { calls, router } = fakeRouter();
  const starts: string[] = [];
  const r = waitingRouter(router, (navigate) => {
    starts.push("start");
    navigate();
  });
  r.push("/aoife-and-conor-3f2b8c/tasks", { scroll: false } as never);
  r.replace("/aoife-and-conor-3f2b8c");
  assert.deepEqual(starts, ["start", "start"]);
  assert.deepEqual(calls, ['push /aoife-and-conor-3f2b8c/tasks {"scroll":false}', "replace /aoife-and-conor-3f2b8c"]);
});

test("nothing navigates until the transition runs it", () => {
  const { calls, router } = fakeRouter();
  const held: (() => void)[] = [];
  const r = waitingRouter(router, (navigate) => held.push(navigate));
  r.push("/aoife-and-conor-3f2b8c/projects");
  assert.deepEqual(calls, []);
  held[0]();
  assert.deepEqual(calls, ["push /aoife-and-conor-3f2b8c/projects"]);
});

test("refresh and back are the router's own, with no wait", () => {
  const { calls, router } = fakeRouter();
  let started = 0;
  const r = waitingRouter(router, () => { started++; });
  r.refresh();
  r.back();
  assert.equal(started, 0);
  assert.deepEqual(calls, ["refresh", "back"]);
});
