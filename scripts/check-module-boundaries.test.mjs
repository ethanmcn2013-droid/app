import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const gate = fileURLToPath(new URL("./check-module-boundaries.mjs", import.meta.url));
function check(file, imported, before = "") {
  const root = mkdtempSync(join(tmpdir(), "module-boundary-"));
  const write = (path, text) => { const target = join(root, path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, text); };
  try {
    for (const folder of ["(signed-in)/[wedding]/timeline", "(signed-in)/[wedding]/(home)/(overview)", "app/[[...path]]"]) write(`src/app/${folder}/page.tsx`,
      'import { requireAppAccessTasks } from "@/server/app-access"; export default async function Page(){ await requireAppAccessTasks(); return null; }');
    write("src/modules/timeline/server/project-recovery.ts", "export const port = true;");
    write("src/modules/timeline/server/dates-port.ts", "export const port = true;");
    write(file, `${before}import { port } from ${JSON.stringify(imported)}; export { port };`);
    return spawnSync(process.execPath, [gate], { cwd: root, encoding: "utf8", timeout: 10_000 });
  } finally {
    assert.equal(dirname(realpathSync(root)), realpathSync(resolve(tmpdir())));
    rmSync(root, { recursive: true, force: true });
  }
}

test("only the exact project-recovery host can compose the Timeline project-recovery port", () => {
  const result = check("src/server/project-recovery.ts", "@/modules/timeline/server/project-recovery");
  assert.equal(result.status, 0, result.stderr); assert.match(result.stdout, /module-boundaries.*ok/);
});

for (const [name, host, imported] of [
  ["neighbor host", "src/server/project-recovery-neighbor.ts", "@/modules/timeline/server/project-recovery"],
  ["internal writer", "src/server/project-recovery.ts", "@/modules/timeline/server/actions/workspaces"],
  ["nested port path", "src/server/project-recovery.ts", "@/modules/timeline/server/project-recovery/private"],
  ["relative alias", "src/server/project-recovery.ts", "../modules/timeline/server/project-recovery"],
]) test(`Timeline bridge exception refuses ${name}`, () => {
  const result = check(host, imported);
  assert.equal(result.status, 1); assert.match(result.stderr, /\[rule-[12]\]/);
});

test("public Timeline HTTP routes may compose only their narrow guest port", () => {
  for (const host of ["src/app/api/timeline/share/[token]/calendar/route.ts", "src/app/api/timeline/reminders/route.ts"]) {
    assert.equal(check(host, "@/modules/timeline/server/guest-http").status, 0, host);
    assert.equal(check(host, "@/modules/timeline/server/audience-timeline").status, 1, host);
  }
  assert.equal(check("src/app/api/timeline/private/route.ts", "@/modules/timeline/server/guest-http").status, 1);
  assert.equal(check("src/app/api/timeline/reminders-neighbor/route.ts", "@/modules/timeline/server/guest-http").status, 1);
});

test("only the exact project-dates host can compose the Timeline dates port", () => {
  const result = check("src/server/projects/project-dates.ts", "@/modules/timeline/server/dates-port");
  assert.equal(result.status, 0, result.stderr); assert.match(result.stdout, /module-boundaries.*ok/);
});

for (const [name, host, imported] of [
  ["a second importer", "src/server/projects/project-console-facts.ts", "@/modules/timeline/server/dates-port"],
  ["a neighbor host", "src/server/projects/project-dates-neighbor.ts", "@/modules/timeline/server/dates-port"],
  ["the merge itself", "src/server/projects/project-dates.ts", "@/modules/timeline/server/db/timeline-queries"],
  ["a nested port path", "src/server/projects/project-dates.ts", "@/modules/timeline/server/dates-port/private"],
  ["a relative alias", "src/server/projects/project-dates.ts", "../../modules/timeline/server/dates-port"],
]) test(`Timeline dates port refuses ${name}`, () => {
  const result = check(host, imported);
  assert.equal(result.status, 1); assert.match(result.stderr, /\[rule-[12]\]/);
});

test("only the exact project-deletion host can compose the Timeline erasure port", () => {
  const host = "src/server/projects/project-timeline-erasure.ts", port = "@/modules/timeline/server/project-erasure";
  assert.equal(check(host, port).status, 0);
  for (const [other, imported] of [
    ["src/server/projects/service.ts", port],
    ["src/server/connections/project-drive-project-deletion.ts", port],
    [host, "@/modules/timeline/server/timeline-gdpr"],
    [host, "@/modules/timeline/server/orphan-timelines"],
    [host, `${port}/private`],
  ]) assert.equal(check(other, imported).status, 1, `${other} ${imported}`);
});

test("only the host for a cleared wedding date can compose its Timeline port", () => {
  const host = "src/server/projects/project-timeline-day.ts", port = "@/modules/timeline/server/wedding-day-port";
  assert.equal(check(host, port).status, 0);
  for (const [other, imported] of [
    ["src/server/actions/sponsored-wedding-date.ts", port],
    [host, "@/modules/timeline/server/big-day"],
    [host, `${port}/private`],
  ]) assert.equal(check(other, imported).status, 1, `${other} ${imported}`);
});

test("only the two owner photo routes may compose the Timeline photo port", () => {
  const port = "@/modules/timeline/server/photo-http";
  for (const host of ["src/app/api/timeline/photos/route.ts", "src/app/api/timeline/photos/[photoId]/[size]/route.ts"]) {
    assert.equal(check(host, port).status, 0, host);
    for (const internal of ["date-photos", "photo-files", "photo-http/private", "guest-http"]) {
      assert.equal(check(host, `@/modules/timeline/server/${internal}`).status, 1, `${host} ${internal}`);
    }
  }
  for (const neighbor of ["src/app/api/timeline/photos/all/route.ts", "src/app/api/timeline/photos-neighbor/route.ts", "src/app/api/timeline/share/[token]/photos/[publicId]/[size]/route.ts"]) {
    assert.equal(check(neighbor, port).status, 1, neighbor);
  }
});

test("only the forwarder for old addresses may ask Timeline whose a timeline is, at its front door", () => {
  const ask = 'import { requireAppAccessTasks } from "@/server/app-access"; await requireAppAccessTasks(); ';
  const host = "src/app/app/[[...path]]/page.tsx";
  assert.equal(check(host, "@/modules/timeline", ask).status, 0);
  assert.equal(check(host, "@/modules/timeline/server/open-timeline", ask).status, 1);
  assert.equal(check("src/app/app/task-project.ts", "@/modules/timeline").status, 1);
  assert.equal(check("src/app/(signed-in)/[wedding]/guests/page.tsx", "@/modules/timeline").status, 1);
});
