import { test } from "node:test";
import assert from "node:assert/strict";
import { attemptProjectSwitch, type SwitchFailureReason } from "@/lib/projects/project-switch-attempt";

/**
 * The retry rule behind "Couldn't open B. You're still in the current
 * project." (live QA P1): one retry, after a session refresh, only on the
 * outcomes an expired session produces.
 */

const REDIRECT = Object.assign(new Error("NEXT_REDIRECT"), { expected: true });
const isExpectedRedirect = (error: unknown) => (error as { expected?: boolean })?.expected === true;

function script(...steps: Array<{ reason: SwitchFailureReason } | "redirect-resolve" | "redirect-throw" | "throw">) {
  const calls: string[] = [];
  let index = 0;
  const run = async () => {
    const step = steps[index++];
    calls.push(typeof step === "string" ? step : step!.reason);
    if (step === "redirect-resolve") return undefined;
    if (step === "redirect-throw") throw REDIRECT;
    if (step === "throw") throw new Error("An unexpected response was received from the server.");
    return step!;
  };
  return { run, calls };
}

test("an expired session that answers unavailable is refreshed and retried once", async () => {
  const { run, calls } = script({ reason: "unavailable" }, "redirect-throw");
  let refreshed = 0;
  const outcome = await attemptProjectSwitch({ run, isExpectedRedirect, refreshSession: async () => { refreshed += 1; }, isCurrent: () => true });
  assert.deepEqual(outcome, { kind: "redirected" });
  assert.equal(refreshed, 1);
  assert.deepEqual(calls, ["unavailable", "redirect-throw"]);
});

test("a non-redirect throw (the proxy's sign-in redirect read as HTML) is retried once", async () => {
  const { run, calls } = script("throw", "redirect-resolve");
  const outcome = await attemptProjectSwitch({ run, isExpectedRedirect, isCurrent: () => true });
  assert.deepEqual(outcome, { kind: "redirected" });
  assert.equal(calls.length, 2);
});

test("a second failure is reported, never a third attempt", async () => {
  const { run, calls } = script({ reason: "unavailable" }, "throw", "redirect-resolve");
  const outcome = await attemptProjectSwitch({ run, isExpectedRedirect, isCurrent: () => true });
  assert.deepEqual(outcome, { kind: "failed", reason: "unavailable", attempts: 2 });
  assert.equal(calls.length, 2);
});

test("deterministic refusals are reported at once, without a refresh", async () => {
  for (const reason of ["archived", "disabled", "invalid-project", "invalid-destination"] as const) {
    const { run, calls } = script({ reason });
    let refreshed = 0;
    const outcome = await attemptProjectSwitch({ run, isExpectedRedirect, refreshSession: async () => { refreshed += 1; }, isCurrent: () => true });
    assert.deepEqual(outcome, { kind: "failed", reason, attempts: 1 });
    assert.equal(calls.length, 1);
    assert.equal(refreshed, 0);
  }
});

test("a first-time redirect needs no retry", async () => {
  const { run, calls } = script("redirect-throw");
  assert.deepEqual(await attemptProjectSwitch({ run, isExpectedRedirect, isCurrent: () => true }), { kind: "redirected" });
  assert.equal(calls.length, 1);
});

test("a failed refresh still retries, and the retry decides", async () => {
  const { run } = script({ reason: "unavailable" }, "redirect-resolve");
  const outcome = await attemptProjectSwitch({ run, isExpectedRedirect, refreshSession: async () => { throw new Error("offline"); }, isCurrent: () => true });
  assert.deepEqual(outcome, { kind: "redirected" });
});

test("a selection superseded during the refresh does not retry or report", async () => {
  const { run, calls } = script({ reason: "unavailable" }, "redirect-resolve");
  let current = true;
  const outcome = await attemptProjectSwitch({ run, isExpectedRedirect, refreshSession: async () => { current = false; }, isCurrent: () => current });
  assert.deepEqual(outcome, { kind: "superseded" });
  assert.equal(calls.length, 1);
});
