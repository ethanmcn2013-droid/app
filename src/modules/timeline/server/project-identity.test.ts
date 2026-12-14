/**
 * A Project's name reaches its Timeline, and a name the owner gave does not get
 * written over. Against a real libSQL database with the shipped migrations.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { planPageSource } from "@/modules/timeline/app/audience/project-publications";
import { defaultAudienceKind, projectTypeOf } from "@/modules/timeline/lib/default-audience-kind";
import * as schema from "./db/timeline-schema";
import { carryProjectName } from "./project-identity";

async function fixture(t: { after: (fn: () => void) => void }) {
  const client = createClient({ url: pathToFileURL(join(mkdtempSync(join(tmpdir(), "timeline-identity-")), "t.db")).href });
  t.after(() => client.close());
  for (const file of readdirSync("drizzle-timeline").filter((name) => name.endsWith(".sql")).sort()) {
    const text = readFileSync(`drizzle-timeline/${file}`, "utf8").replace(/^\uFEFF/, "");
    for (const statement of text.split("--> statement-breakpoint")) if (statement.trim()) await client.execute(statement);
  }
  await client.executeMultiple(`
    INSERT INTO workspaces (slug, name, owner_user_id, suite_workspace_id) VALUES ('mine', 'Personal', 'orla', 'p1'), ('theirs', 'Personal', 'tom', 'p2');
    INSERT INTO projects (workspace_slug, slug, name, one_liner, accent, source_tasks_workspace_id) VALUES
      ('mine', 'plan', 'The plan', '', 'default', 'p1'),
      ('mine', 'hen', 'Hen weekend', '', 'default', 'p1'),
      ('mine', 'loose', 'The plan', '', 'default', NULL),
      ('theirs', 'plan', 'The plan', '', 'default', 'p2');
    INSERT INTO timeline_publications (id, workspace_slug, source_workspace_id, source_object_id, source_digest, label, audience_kind, timezone, state) VALUES
      ('page', 'mine', 'p1', '${planPageSource("plan")}', 'd', 'The plan', 'couple', 'Europe/Dublin', 'published'),
      ('hen-page', 'mine', 'p1', '${planPageSource("hen")}', 'd', 'Hen weekend', 'couple', 'Europe/Dublin', 'published'),
      ('their-page', 'theirs', 'p2', '${planPageSource("plan")}', 'd', 'The plan', 'couple', 'Europe/Dublin', 'published');
  `);
  const db = drizzle(client, { schema });
  const names = async () => ({
    workspaces: Object.fromEntries((await client.execute("SELECT slug, name FROM workspaces")).rows.map((r) => [r.slug, r.name])),
    plans: Object.fromEntries((await client.execute("SELECT workspace_slug || '/' || slug AS k, name FROM projects")).rows.map((r) => [r.k, r.name])),
    pages: Object.fromEntries((await client.execute("SELECT id, label FROM timeline_publications")).rows.map((r) => [r.id, r.label])),
  });
  return { db: db as never, names };
}

test("the Project's name reaches its plan and guest page, and nobody else's", async (t) => {
  const { db, names } = await fixture(t);
  assert.equal(await carryProjectName(db, { slug: "mine", name: "Personal" }, "p1", " Mara & Finn "), true);
  assert.deepEqual(await names(), {
    workspaces: { mine: "Mara & Finn", theirs: "Personal" },
    plans: { "mine/plan": "Mara & Finn", "mine/hen": "Hen weekend", "mine/loose": "The plan", "theirs/plan": "The plan" },
    pages: { page: "Mara & Finn", "hen-page": "Hen weekend", "their-page": "The plan" },
  });
  // Nothing left to do, so nothing is written.
  assert.equal(await carryProjectName(db, { slug: "mine", name: "Mara & Finn" }, "p1", "Mara & Finn"), false);
  // A second rename is followed too.
  assert.equal(await carryProjectName(db, { slug: "mine", name: "Mara & Finn" }, "p1", "Our wedding"), true);
  const after = await names();
  assert.equal(after.plans["mine/plan"], "Our wedding");
  assert.equal(after.pages.page, "Our wedding");
  assert.equal(after.plans["mine/hen"], "Hen weekend");
});

test("an empty name changes nothing", async (t) => {
  const { db, names } = await fixture(t);
  const before = await names();
  assert.equal(await carryProjectName(db, { slug: "mine", name: "Personal" }, "p1", "  "), false);
  assert.deepEqual(await names(), before);
});

test("what a Project is now decides the wording, then what it was made from", () => {
  assert.equal(defaultAudienceKind(projectTypeOf({ templateId: null, projectType: { primaryUseCase: "wedding" } })), "couple");
  assert.equal(defaultAudienceKind(projectTypeOf({ templateId: "wedding-planning-workspace", projectType: { primaryUseCase: "small-business" } })), "module");
  assert.equal(defaultAudienceKind(projectTypeOf({ templateId: "wedding-planning-workspace" })), "couple");
});
