/**
 * The Timeline's read of a Project's target date. Run against a real libSQL
 * database, because the promise is in the SQL: only a member reads the date.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@libsql/client";

async function harness(t: { after: (fn: () => void) => void }) {
  const client = createClient({ url: ":memory:" });
  t.after(() => client.close());
  await client.executeMultiple(`
    CREATE TABLE users (id TEXT PRIMARY KEY, clerk_id TEXT);
    CREATE TABLE workspaces (id TEXT PRIMARY KEY, context_type TEXT, active_domain TEXT, template_id TEXT, primary_date TEXT, primary_date_label TEXT);
    CREATE TABLE workspace_members (workspace_id TEXT, user_id TEXT);
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
    INSERT INTO users VALUES ('u1', 'clerk-1'), ('u2', 'clerk-2');
    INSERT INTO workspaces (id) VALUES ('ws-a'), ('ws-b'), ('ws-c'), ('ws-other');
    INSERT INTO workspaces VALUES
      ('ws-saved', 'wedding', NULL, NULL, '2027-06-12', 'Wedding date'),
      ('ws-signed-up', 'project', 'wedding', NULL, '2027-06-12', 'Wedding'),
      ('ws-exams', 'project', 'student', NULL, '2027-05-10', 'Exams');
    INSERT INTO workspace_members VALUES ('ws-a', 'u1'), ('ws-b', 'u1'), ('ws-c', 'u1'), ('ws-other', 'u2'),
      ('ws-saved', 'u1'), ('ws-signed-up', 'u1'), ('ws-exams', 'u1');
    INSERT INTO meta VALUES
      ('project-target-date:ws-a', '2027-06-12'),
      ('project-target-date:ws-b', ''),
      ('project-target-date:ws-other', '2027-09-01'),
      ('project-target-date:ws-saved', '2027-09-18');
  `);
  const { readProjectTargetDatesWith, normalizeTargetDate } = await import("./tasks-target-date");
  const read = (clerkId: string, ids: string[]) =>
    readProjectTargetDatesWith((statement) => client.execute(statement), clerkId, ids);
  return { read, normalizeTargetDate };
}

test("a member reads each Project's target date, and null where there is none", async (t) => {
  const { read } = await harness(t);
  const dates = await read("clerk-1", ["ws-a", "ws-b", "ws-c"]);
  assert.deepEqual([...dates].sort(), [
    ["ws-a", "2027-06-12"],
    ["ws-b", null],
    ["ws-c", null],
  ]);
});

test("a wedding date the Timeline never heard about is its big day; another Project's own date is not", async (t) => {
  const { read } = await harness(t);
  const dates = await read("clerk-1", ["ws-signed-up", "ws-saved", "ws-exams"]);
  assert.equal(dates.get("ws-signed-up"), "2027-06-12");
  assert.equal(dates.get("ws-saved"), "2027-06-12");
  assert.equal(dates.get("ws-exams"), null);
});

test("a Project the reader is not a member of is absent, not null", async (t) => {
  const { read } = await harness(t);
  const dates = await read("clerk-1", ["ws-a", "ws-other", "ws-missing"]);
  assert.deepEqual([...dates.keys()], ["ws-a"]);
  assert.equal((await read("", ["ws-a"])).size, 0);
  assert.equal((await read("clerk-1", [])).size, 0);
});

test("only a real calendar day counts as a target date", async (t) => {
  const { normalizeTargetDate } = await harness(t);
  assert.equal(normalizeTargetDate("2027-06-12"), "2027-06-12");
  assert.equal(normalizeTargetDate("2027-06-12T09:00:00.000Z"), "2027-06-12");
  assert.equal(normalizeTargetDate("2027-02-30"), null);
  assert.equal(normalizeTargetDate("soon"), null);
  assert.equal(normalizeTargetDate(""), null);
  assert.equal(normalizeTargetDate(null), null);
});
