/**
 * Project Finale contract guard, by source inspection (the established shape
 * for Tasks boundaries; see project-authz-contract.test.mjs). The behaviour
 * itself is proved against a real database in
 * src/server/projects/completion.persistence.test.ts.
 *
 * Pinned here:
 *  1. Every public entry point resolves the actor from the session, never
 *     from its arguments, and reaches the service that proves manageProject.
 *  2. Demo mode short-circuits before any tenant resolution.
 *  3. Share links and guest pages cannot reach complete or reopen: no public
 *     route imports the actions, and the service proves membership first.
 *  4. Completion is always enforced on task writes, under either archive policy.
 *
 * Run: node --test src/server/actions/project-completion-contract.test.mjs
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const actionsDir = dirname(fileURLToPath(import.meta.url));
const src = join(actionsDir, "..", "..");
const read = (...p) => readFileSync(join(src, ...p), "utf8");
const actions = read("server", "actions", "project-completion.ts");
const service = read("server", "projects", "completion.ts");
const authz = read("server", "actions", "project-authz.ts");
const capabilities = read("server", "projects", "capabilities.ts");

const body = (source, name) => {
  const start = source.indexOf(`export async function ${name}`);
  assert.ok(start >= 0, `${name} exists`);
  const next = source.indexOf("\nexport ", start + 10);
  return source.slice(start, next < 0 ? undefined : next);
};

test("each action takes the actor from the session and never from its input", () => {
  for (const name of ["completeProjectAction", "reopenProjectAction", "listProjectCompletionsAction"]) {
    const fn = body(actions, name);
    assert.match(fn, /await getCurrentUser\(\)/, `${name} resolves the session user`);
    assert.doesNotMatch(fn, /input\.actor|actorUserId:\s*input/, `${name} never trusts a caller-supplied actor`);
  }
  assert.match(body(actions, "completeProjectAction"), /completeProject\(\{ actorUserId,/);
  assert.match(body(actions, "reopenProjectAction"), /reopenProject\(\{ actorUserId,/);
});

test("demo mode returns before any tenant resolution", () => {
  for (const name of ["completeProjectAction", "reopenProjectAction", "listProjectCompletionsAction"]) {
    const fn = body(actions, name);
    assert.ok(fn.indexOf("isDemoMode()") >= 0 && fn.indexOf("isDemoMode()") < fn.indexOf("getCurrentUser()"), `${name} checks demo first`);
  }
});

test("complete and reopen prove manageProject, outside and again inside the writer transaction", () => {
  for (const name of ["completeProject", "reopenProject"]) {
    const fn = body(service, name);
    const proofs = fn.match(/proveProjectCapability\([^)]*"manageProject"/g) ?? [];
    assert.equal(proofs.length, 2, `${name} proves manageProject twice`);
    assert.ok(fn.indexOf(".transaction(") < fn.lastIndexOf('"manageProject"'), `${name} re-proves inside the transaction`);
    assert.match(fn, /behavior: "immediate"/);
  }
  const complete = body(service, "completeProject");
  assert.ok(complete.indexOf("idempotencyKey, input.idempotencyKey") < complete.indexOf("insert(projectCompletions)"), "a retry is answered before any write");
  assert.ok(complete.indexOf("eligibilityFingerprint(list) !== input.fingerprint") < complete.indexOf("insert(projectCompletions)"), "a changed project is refused before any write");
  assert.match(complete, /isNull\(workspaces\.completedAt\)/, "the stamp only lands on an open project");
});

test("reading completions needs membership", () => {
  assert.match(body(service, "listProjectCompletions"), /proveProjectCapability\(actorUserId, projectId, "open"/);
});

test("no share-link or guest route can reach the completion actions", () => {
  const publicRoots = [join(src, "app", "share"), join(src, "app", "s"), join(src, "app", "p"), join(src, "app", "api")];
  const files = [];
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir); } catch { return; }
    for (const e of entries) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|mjs)$/.test(e)) files.push(p);
    }
  };
  publicRoots.forEach(walk);
  assert.ok(files.length > 0, "public routes were found");
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /project-completion"|projects\/completion"/, `${file} must not import completion`);
  }
});

test("completion is enforced on task writes under either archive policy", () => {
  assert.match(authz, /archivePolicy === "enforce" \|\| completed/);
  assert.match(authz, /completedAt: sql<number \| null>`\$\{workspaces\.completedAt\}`/);
  assert.match(read("server", "actions", "tasks.ts"), /completedAt: sql<number \| null>`\$\{workspaces\.completedAt\}`/, "the task writer proof reads completedAt");
  assert.match(capabilities, /const archived = input\.archived \|\| input\.completed === true;/);
});
