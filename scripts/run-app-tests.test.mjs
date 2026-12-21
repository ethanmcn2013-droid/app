import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runAppTests, selectShard, stages } from "./run-app-tests.mjs";

test("automatic Git deployments are disabled for every branch, including slash branches", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(config.git.deploymentEnabled, false,
    "Use the documented global boolean; a wildcard branch map can leave slash branches enabled");
});

test("ordered direct processes preserve arguments and stop on a failed gate", () => {
  const calls = [];
  const code = runAppTests({ commands: [["node", "--test", "path with spaces.test.mjs"], ["pnpm", "test:truth"], ["node", "never.mjs"]],
    env: { npm_execpath: "C:/package manager/pnpm.cjs" }, write: () => {}, execute: (executable, args, options) => {
      calls.push({ executable, args, options }); return { status: calls.length === 2 ? 7 : 0 };
    } });
  assert.equal(code, 7); assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args, ["--test", "path with spaces.test.mjs"]);
  assert.deepEqual(calls[1].args, ["C:/package manager/pnpm.cjs", "test:truth"]);
  assert.equal(calls[0].options.shell, false);
});

test("a signal or spawn failure cannot turn a failed gate into success", () => {
  assert.equal(runAppTests({ commands: [["node", "one.mjs"]], write: () => {}, execute: () => ({ status: null, signal: "SIGTERM" }) }), 1);
  assert.throws(() => runAppTests({ commands: [["node", "one.mjs"]], write: () => {}, execute: () => ({ error: new Error("unavailable") }) }), /unavailable/);
});

test("checked-in stages contain both domain and cross-boundary gates", () => {
  assert.ok(stages.some(stage => stage.includes("scripts/check-module-boundaries.mjs")));
  assert.ok(stages.some(stage => stage.includes("src/server/cross-tenant-isolation.test.mjs")));
  assert.ok(stages.some(stage => stage.includes("test:conversations")));
  assert.ok(stages.every(stage => stage[0] === "node" || stage[0] === "pnpm"));
});

test("the parallel slices together run every stage exactly once", () => {
  for (const total of [1, 2, 3, 4, 5]) {
    const slices = Array.from({ length: total }, (_, index) => selectShard(stages, `${index + 1}/${total}`));
    assert.equal(slices.flat().length, stages.length);
    assert.deepEqual(new Set(slices.flat()), new Set(stages));
    assert.ok(slices.every(slice => slice.length > 0));
  }
});

test("a malformed or out-of-range slice fails instead of running nothing", () => {
  for (const spec of [undefined, "", "0/3", "4/3", "1/0", "a/b", "1/3/5", "1/9999"]) assert.throws(() => selectShard(stages, spec));
});

test("the workflow runs every slice of the count it names", () => {
  const workflow = readFileSync(new URL("../.github/workflows/verify.yml", import.meta.url), "utf8");
  const listed = /shard: \[([^\]]+)\]/.exec(workflow)?.[1].split(",").map(item => item.trim().replace(/"/g, ""));
  assert.ok(listed?.length, "the test job must list its slices");
  assert.deepEqual(listed, listed.map((_, index) => `${index + 1}/${listed.length}`));
  assert.match(workflow, /run: pnpm test:shard --shard \$\{\{ matrix\.shard \}\}\n/);
});
