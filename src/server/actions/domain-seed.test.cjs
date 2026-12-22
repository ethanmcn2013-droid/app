/* eslint-disable @typescript-eslint/no-require-imports -- shares the CommonJS action fixture. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { usageFixture } = require('../sponsored-use/fixture.cjs');

/**
 * "Load wedding demo" and "Change pack" in Settings, against the real schema.
 * The database refuses a comment whose author isn't in the project, so sample
 * comments from invented people once undid the whole change.
 */
test('starter tasks replace a project’s tasks and are saved', async () => {
  const f = await usageFixture({ seedClaim: false, actualBoardConfig: true, actualAttachments: true });
  try {
    await f.action({ id: 'old-task', title: 'Old', projectId: 'a' });
    await f.load('src/server/actions/seed.ts').seedDomainAction('wedding', 'a');
    const rows = (await f.client.execute("SELECT id FROM tasks WHERE workspace_id='a'")).rows;
    assert.ok(rows.length > 5, `${rows.length} starter tasks`);
    assert.ok(!rows.some((row) => row.id === 'old-task'));
    const { rows: [project] } = await f.client.execute("SELECT active_domain FROM workspaces WHERE id='a'");
    assert.equal(project.active_domain, 'wedding');
  } finally { f.close(); }
});
