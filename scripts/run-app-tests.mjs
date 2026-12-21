import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const stages = JSON.parse(readFileSync(new URL("./app-test-stages.json", import.meta.url), "utf8"));

/**
 * CI runs the stages as n parallel slices; `pnpm test` still runs them all in
 * order. Slice k of n takes every n-th stage, so the slices together are the
 * whole list, each stage in exactly one slice.
 */
export function selectShard(list, spec) {
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(spec ?? "");
  if (!match) throw new Error("Shard must look like 2/3");
  const [index, total] = [Number(match[1]), Number(match[2])];
  if (index > total || total > list.length) throw new Error("Shard is out of range");
  return list.filter((_, position) => position % total === index - 1);
}

/** Run the existing stages directly, avoiding cmd.exe's 8191-character limit. */
export function runAppTests({ commands = stages, execute = spawnSync, env = process.env, write = console.log } = {}) {
  for (const [index, stage] of commands.entries()) {
    if (!Array.isArray(stage) || !["node", "pnpm"].includes(stage[0]) || stage.length < 2 ||
        stage.some(arg => typeof arg !== "string" || !arg || /[\r\n\0]/.test(arg))) throw new Error("Invalid App test stage");
    const [tool, ...args] = stage;
    if (tool === "pnpm" && !env.npm_execpath) throw new Error("Run the App suite with pnpm test so its locked package manager is available");
    write(`App test stage ${index + 1}/${commands.length}: ${tool} ${args[0]}`);
    const result = execute(process.execPath, tool === "node" ? args : [env.npm_execpath, ...args], {
      cwd: fileURLToPath(new URL("..", import.meta.url)), env, stdio: "inherit", shell: false, windowsHide: true,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) return result.status ?? 1;
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf("--shard");
  const extra = process.argv.slice(2).filter((arg, position, all) => arg !== "--shard" && all[position - 1] !== "--shard");
  if (extra.length || (flag !== -1 && !process.argv[flag + 1])) throw new Error("Usage: run-app-tests.mjs [--shard k/n]");
  process.exitCode = runAppTests(flag === -1 ? {} : { commands: selectShard(stages, process.argv[flag + 1]) });
}
