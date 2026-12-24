/* eslint-disable @typescript-eslint/no-require-imports -- Actual route and SQLite regressions. */
const { test } = require('node:test'), assert = require('node:assert/strict');
const { recipientFixture } = require('./fixture.cjs');
const { renderToStaticMarkup } = require('react-dom/server');

async function archiveFixture() {
  const f = await recipientFixture();
  await f.client.executeMultiple("INSERT INTO tasks(id,workspace_id,title,lane,priority,archived_at) VALUES ('archive-b','project-b','Archived B task','todo','p2',1),('archive-a','project-a','Archived A task','todo','p2',1),('archive-c','project-c','Private C task','todo','p2',1)");
  return f;
}
const B = 'project-b-ojectb', FOREIGN = 'private-c-ojectc', NOBODY = 'nobody-and-no-one-zzzzzz';
const TASK = 'tasks/[taskId]';
const html = element => renderToStaticMarkup(element);
/** The archived page's own list, out of the page it returns. */
const listed = element => element.props.children[1].props.tasks.map(task => task.id);

test('an archived task and the archive both open the wedding in the address, whichever was chosen last, with the flag on or off', async () => {
  const f = await archiveFixture();
  try {
    for (const v3 of [true, false]) {
      f.state.v3 = v3;
      const task = await f.open(TASK, B, { taskId: 'archive-b' });
      assert.equal(task.props.projectId, 'project-b', 'the board data around it is this wedding\'s');
      const page = html(task);
      assert.match(page, /Archived B task/);assert.doesNotMatch(page, /Archived A task/);
      assert.ok(page.includes(`href="/${B}/archived"`) && page.includes(`href="/${B}/tasks"`));
      const archive = await f.open('archived', B);
      assert.equal(archive.props.projectId, 'project-b');
      assert.deepEqual(listed(archive), ['archive-b']);
    }
    assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});

test('the path alone says which wedding: an ID left in the question mark changes nothing', async () => {
  const f = await archiveFixture();
  try {
    for (const workspaceId of ['project-a', ['project-c', 'project-a'], 'missing']) {
      const task = await f.open(TASK, B, { taskId: 'archive-b' }, { workspaceId });
      assert.equal(task.props.projectId, 'project-b');assert.match(html(task), /Archived B task/);
      assert.deepEqual(listed(await f.open('archived', B, {}, { workspaceId })), ['archive-b']);
    }
  } finally { f.close(); }
});

test('foreign, moved and removed give the same answer as missing, with nothing of theirs on the page', async () => {
  const f = await archiveFixture();
  try {
    for (const v3 of [true, false]) {
      f.state.v3 = v3;
      const refused = html(await f.open('archived', NOBODY));
      assert.match(refused, /Project unavailable/);
      assert.equal(html(await f.open('archived', FOREIGN)), refused);
      const missing = html(await f.open(TASK, B, { taskId: 'absent' }));
      assert.match(missing, /Task not found/);
      for (const taskId of ['archive-a', 'archive-c']) assert.equal(html(await f.open(TASK, B, { taskId })), missing, taskId);
      f.state.actor = 'outsider';
      assert.equal(html(await f.open(TASK, B, { taskId: 'archive-b' })), refused);
      f.state.actor = 'recipient';
    }
    const missing = html(await f.open(TASK, B, { taskId: 'absent' }));
    await f.client.execute("UPDATE tasks SET workspace_id='project-c' WHERE id='archive-b'");
    assert.equal(html(await f.open(TASK, B, { taskId: 'archive-b' })), missing, 'moved out of this wedding');
    await f.client.execute("DELETE FROM workspace_members WHERE workspace_id='project-b' AND user_id='recipient'");
    assert.match(html(await f.open('archived', B)), /Project unavailable/);
    assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});

test('an archived wedding can be read, and opening it does not make it the last one chosen', async () => {
  const f = await archiveFixture();
  try {
    await f.client.execute("UPDATE workspaces SET archived_at=1 WHERE id='project-b'");
    for (const v3 of [true, false]) {
      f.state.v3 = v3;
      assert.match(html(await f.open(TASK, B, { taskId: 'archive-b' })), /Archived B task/);
      assert.deepEqual(listed(await f.open('archived', B)), ['archive-b']);
    }
    assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});

test('the demo opens its one wedding at its own address, with no identity and no database', async () => {
  const f = await recipientFixture();
  try {
    f.state.demo = true;
    const demoId = f.load('src/server/demo/tasks-demo').DEMO_WORKSPACE_ID;
    const q = f.load('src/server/db/queries');
    f.overrides.set('src/server/db/queries', { ...q, getTaskDetail: async (id, project) => {
      assert.equal(project, demoId);return { archived: true, task: { id, title: 'Archived demo work' } };
    } });
    const demo = 'the-orchard-events-demows';
    const element = await f.open(TASK, demo, { taskId: 'demo-archived' });
    assert.equal(element.props.projectId, demoId);
    const page = html(element);
    assert.match(page, /Archived demo work/);assert.ok(page.includes(`href="/${demo}/archived"`));
    assert.match(html(await f.open(TASK, B, { taskId: 'demo-archived' })), /Project unavailable/);
    assert.equal(f.state.authCalls, 0);assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});
