import assert from "node:assert/strict";
import { test } from "node:test";
import { freshFileDb } from "./memory-test-db";
import { comments, tasks } from "./schema";
import { seedIfEmpty } from "./seed";

test("a new local database takes the sample tasks and their comments", async () => {
  const { db, cleanup } = await freshFileDb();
  try {
    await seedIfEmpty(db);
    const taskCount = (await db.select({ id: tasks.id }).from(tasks)).length;
    assert.ok(taskCount > 0);
    assert.equal((await db.select({ id: comments.id }).from(comments)).length, taskCount * 3);
  } finally {
    cleanup();
  }
});
