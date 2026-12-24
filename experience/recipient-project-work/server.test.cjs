/* eslint-disable @typescript-eslint/no-require-imports -- Real SQLite/source fixture, also imported by the default route contract gate. */
const { test } = require('node:test'), assert = require('node:assert/strict');
const { recipientFixture } = require('./fixture.cjs');
const { createRequire } = require('node:module'), path = require('node:path');
const dep = createRequire(path.join(__dirname, '../../package.json'));
const { renderToStaticMarkup } = dep('react-dom/server');

// v3 (Sep 2026): My tasks no longer greets. Home owns the greeting and the
// date; this page leads with the list. The member-name contract that the
// greeting used to prove still matters in its negative form: a personal list
// names nobody, and above all never borrows another member's name.
test('My tasks leads with the list, carries no greeting, and never names a member', async () => {
  const f = await recipientFixture();
  try {
    await f.client.executeMultiple(`
      UPDATE users SET name='Blair Creator' WHERE id='creator';
      INSERT INTO tasks(id,workspace_id,title,lane,priority,assignees) VALUES
        ('greeting-task','project-b','A useful assigned action','todo','p2','["recipient"]');
    `);
    const MyWork = f.load('src/components/app/my-week/my-week-app').MyWeekApp;
    const render = () => renderToStaticMarkup(f.React.createElement(MyWork));
    for (const [storedName, knownName] of [
      ['  Alex Recipient  ', 'Alex Recipient'],
      ['Someone', 'Someone'],
      [null, null],
      ['   ', null],
    ]) {
      await f.client.execute({ sql: 'UPDATE users SET name=? WHERE id=?', args: [storedName, 'recipient'] });
      await f.reload();
      assert.equal(f.state.members.find(member => member.id === 'recipient').knownName, knownName);
      const html = render();
      assert.ok(html.includes('A useful assigned action'), 'the assigned task is the lead');
      assert.doesNotMatch(html, /Good (morning|afternoon|evening)|Still up/, 'Home owns the greeting');
      assert.doesNotMatch(html, /Blair|Alex|Someone/, 'a personal list names no member');
    }
    f.state.members = f.state.members.filter(member => member.id !== 'recipient');
    assert.doesNotMatch(render(), /Blair/, 'a missing current row cannot borrow the owner name');
  } finally { f.close(); }
});

test('My tasks renders demo member data without a database read', async () => {
  const f = await recipientFixture();
  try {
    f.state.demo = true;
    const { DEMO_USER_ID } = f.load('src/server/demo/tasks-demo');
    const members = f.load('src/server/db/members');
    f.db.select = () => { throw Error('Demo member metadata must not query the database'); };
    f.state.actor = DEMO_USER_ID;
    f.state.members = await members.getWorkspaceMemberMeta('demo-project');
    f.state.tasks = [{ id: 'demo-greeting', title: 'Sample assigned action', lane: 'todo', priority: 'p2', assignees: [DEMO_USER_ID] }];
    const MyWork = f.load('src/components/app/my-week/my-week-app').MyWeekApp;
    const html = renderToStaticMarkup(f.React.createElement(MyWork));
    assert.ok(html.includes('Sample assigned action'));
    assert.match(html, /data-group="undated"/);
    assert.equal(f.state.authCalls, 0);
  } finally { f.close(); }
});

const B = 'project-b-ojectb', FOREIGN = 'private-c-ojectc', NOBODY = 'nobody-and-no-one-zzzzzz';
const html = element => renderToStaticMarkup(element);

test('the link to one task reads it from the wedding in the address; foreign, moved, missing and removed are one answer', async () => {
  const f = await recipientFixture();
  try {
    await f.client.execute("INSERT INTO tasks(id,workspace_id,title,lane,priority) VALUES ('linked','project-b','Persisted linked work','todo','p2'),('in-a','project-a','Work in A','todo','p2'),('in-c','project-c','Private C work','todo','p2')");
    const queries = f.load('src/server/db/queries'), detailReads = [];
    f.overrides.set('src/server/db/queries', { ...queries, getTaskDetail: async (...args) => {
      detailReads.push(args);return queries.getTaskDetail(...args);
    } });
    const open = (wedding, taskId) => f.open('tasks/[taskId]', wedding, { taskId });
    // A is the last wedding chosen. The address says B.
    await assert.rejects(open(B, 'linked'), error => { assert.equal(error.href, `/${B}/tasks?task=linked`); return true; });
    assert.deepEqual(detailReads, [['linked', 'project-b']]);
    const missing = html(await open(B, 'absent'));
    assert.match(missing, /Task not found/);
    for (const elsewhere of ['in-a', 'in-c']) assert.equal(html(await open(B, elsewhere)), missing, elsewhere);

    f.state.actor = 'outsider';
    const reads = detailReads.length;
    const refused = html(await open(B, 'linked'));
    assert.match(refused, /Project unavailable/);assert.doesNotMatch(refused, /Persisted linked work|Project B/);
    assert.equal(html(await open(NOBODY, 'linked')), refused);
    assert.equal(detailReads.length, reads, 'no content query before the wedding is proved');

    f.state.actor = 'recipient';
    await f.client.execute("UPDATE tasks SET archived_at=1 WHERE id='linked'");
    assert.match(html(await open(B, 'linked')), /This task is archived/);
    await f.client.execute("DELETE FROM workspace_members WHERE workspace_id='project-b' AND user_id='recipient'");
    assert.equal(html(await open(B, 'linked')), refused);
    assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});

test('Tasks and My tasks open the wedding in the address with the flag on or off, give one refusal, and never write on GET', async () => {
  const f = await recipientFixture();
  try {
    const mount = f.load('src/components/app/tasks-runtime-mount');
    for (const v3 of [true, false]) for (const surface of ['tasks', 'my-tasks']) {
      f.state.v3 = v3;
      const element = await f.open(surface, B);
      assert.equal(element.type, mount.TasksRuntimePageMount);
      assert.equal(element.props.projectId, 'project-b');
      if (surface === 'my-tasks') assert.equal(element.props.children.props.canSetUpProject, false, 'a member is not the one who sets it up');
      const refused = html(await f.open(surface, NOBODY));
      assert.match(refused, /Project unavailable/);
      // Real but not mine, mine by name with another's characters, and a full ID nobody has.
      for (const other of [FOREIGN, 'project-b-ojectc', 'ws-nobody']) assert.equal(html(await f.open(surface, other)), refused, other);
      await assert.rejects(f.open(surface, 'not-a-wedding'), /fixture not found/);
    }

    // The board's data mounts once, on the same wedding: the layout's half with
    // the flag off, the page's with it on.
    const page = f.React.createElement('p', null, 'page');
    const layout = wedding => mount.TasksRuntimeLayoutMount({ params: Promise.resolve({ wedding }), children: page });
    f.state.v3 = false;
    assert.equal((await layout(B)).props.projectId, 'project-b');
    assert.equal(await layout(FOREIGN), page, 'a refusal has no other wedding around it');
    assert.equal(mount.TasksRuntimePageMount({ projectId: 'project-b', children: page }), page);
    f.state.v3 = true;
    assert.equal(await layout(B), page);
    assert.equal(mount.TasksRuntimePageMount({ projectId: 'project-b', children: page }).props.projectId, 'project-b');

    await f.client.execute("DELETE FROM workspace_members WHERE workspace_id='project-b' AND user_id='recipient'");
    assert.match(html(await f.open('tasks', B)), /Project unavailable/);
    assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});

test('a renamed wedding still opens at its old address; only a page load brings the address up to date', async () => {
  const f = await recipientFixture();
  try {
    await f.client.execute("UPDATE workspaces SET name='Seán & Róisín' WHERE id='project-b'");
    const query = { task: 't-1', view: ['a', 'b'] };
    await assert.rejects(f.open('tasks', B, {}, query), error => {
      assert.equal(error.href, '/sean-and-roisin-ojectb/tasks?task=t-1&view=a&view=b');assert.equal(error.permanent, false);return true;
    });
    // A refresh after an action would lose a half-typed form if it moved.
    f.state.headers = { accept: 'text/x-component' };
    assert.equal((await f.open('tasks', B)).props.projectId, 'project-b');
  } finally { f.close(); }
});

test('old addresses go in one step to the wedding they meant, and say nothing about one the reader is not in', async () => {
  const f = await recipientFixture();
  try {
    await f.client.executeMultiple(`
      INSERT INTO workspaces(id,slug,name,owner_user_id,active_domain) VALUES
        ('ws-aaaaaaa1a1a1','wa','Aoife & Conor','recipient','wedding'),('ws-bbbbbbb2b2b2','wb','Seán & Róisín','creator','wedding'),('ws-ccccccc3c3c3','wc','Niamh & Eoin','outsider','wedding');
      INSERT INTO workspace_members(workspace_id,user_id,role) VALUES ('ws-aaaaaaa1a1a1','recipient','owner'),('ws-bbbbbbb2b2b2','recipient','member'),('ws-ccccccc3c3c3','outsider','owner');
      INSERT INTO tasks(id,workspace_id,title,lane,priority,archived_at) VALUES
        ('t-b','ws-bbbbbbb2b2b2','B work','todo','p2',NULL),('t-b-old','ws-bbbbbbb2b2b2','B old work','todo','p2',1),('t-c','ws-ccccccc3c3c3','Private work','todo','p2',NULL);
    `);
    f.overrides.set('src/server/app-access', { requireAppAccessTasks: async () => {} });
    f.overrides.set('src/modules/timeline', { findStoredTimeline: async slug => slug === 'our-day' ? { weddingId: 'ws-bbbbbbb2b2b2' } : null });
    const page = f.load('src/app/app/[[...path]]/page').default;
    const forward = async address => {
      const url = new URL(address, 'https://fixture.invalid'), query = Object.fromEntries(url.searchParams);
      const path = url.pathname.replace(/^\/app(?=\/|$)/, '').split('/').filter(Boolean);
      try { await page({ params: Promise.resolve(path.length ? { path } : {}), searchParams: Promise.resolve(query) }); } catch (error) {
        if (error.href) return [error.href, error.permanent];
        if (error.message === 'fixture not found') return null;
        throw error;
      }
      throw Error('the forwarder draws nothing');
    };
    f.cookies('ws-aaaaaaa1a1a1');
    for (const v3 of [true, false]) {
      f.state.v3 = v3;
      for (const [address, target, forGood] of [
        ['/app', '/aoife-and-conor-a1a1a1', false],
        ['/app/tasks', '/aoife-and-conor-a1a1a1/tasks', false],
        ['/guests', '/aoife-and-conor-a1a1a1/guests', false],
        ['/app/tasks?workspaceId=ws-bbbbbbb2b2b2&task=t-1', '/sean-and-roisin-b2b2b2/tasks?task=t-1', true],
        ['/app/wedding/money?workspaceId=ws-bbbbbbb2b2b2', '/sean-and-roisin-b2b2b2/money', true],
        ['/app/projects/ws-bbbbbbb2b2b2/summary', '/sean-and-roisin-b2b2b2/summary', true],
        ['/app/timeline/our-day', '/sean-and-roisin-b2b2b2/timeline/our-day', true],
        // A task says which wedding by itself, whatever else the link says.
        ['/app/task/t-b', '/sean-and-roisin-b2b2b2/tasks?task=t-b', true],
        ['/app/task/t-b?workspaceId=ws-aaaaaaa1a1a1', '/sean-and-roisin-b2b2b2/tasks?task=t-b', true],
        ['/app/task/t-b-old', '/sean-and-roisin-b2b2b2/tasks/t-b-old', true],
        ['/app/tasks?task=t-b', '/sean-and-roisin-b2b2b2/tasks?task=t-b', true],
        // Someone else's and nobody's: the same step, keeping only what was typed.
        ['/app/task/t-c', '/aoife-and-conor-a1a1a1/tasks/t-c', false],
        ['/app/task/t-none', '/aoife-and-conor-a1a1a1/tasks/t-none', false],
        ['/app/wedding?workspaceId=ws-ccccccc3c3c3', '/ws-ccccccc3c3c3/guests', true],
        ['/app/wedding?workspaceId=ws-ddddddd4d4d4', '/ws-ddddddd4d4d4/guests', true],
      ]) assert.deepEqual(await forward(address), [target, forGood], address);
      assert.equal(await forward('/app/no-such-page'), null);
      // Each lands on a page, not on another forward.
      assert.equal((await f.open('tasks', 'sean-and-roisin-b2b2b2')).props.projectId, 'ws-bbbbbbb2b2b2');
      const refused = html(await f.open('tasks', 'ws-ddddddd4d4d4'));
      assert.match(refused, /Project unavailable/);
      assert.equal(html(await f.open('tasks', 'ws-ccccccc3c3c3')), refused);
    }
    // Nothing of their own to open: setup, not an error.
    await f.client.execute("DELETE FROM workspace_members WHERE user_id='recipient'");
    assert.deepEqual(await forward('/app/tasks'), ['/welcome', false]);
    assert.equal(f.state.cookieWrites.length, 0);
  } finally { f.close(); }
});

test('real persisted assignments survive reload and render all open dates; personal emptiness never offers a project reset', async () => {
  const f = await recipientFixture();
  try {
    const MyWork = f.load('src/components/app/my-week/my-week-app').MyWeekApp;
    const render = canSetUpProject => renderToStaticMarkup(f.React.createElement(MyWork, { canSetUpProject }));
    await f.client.executeMultiple(`INSERT INTO tasks(id,workspace_id,title,lane,priority,assignees,due_at) VALUES
      ('undated','project-b','Undated assignment','todo','p2','["recipient"]',NULL),
      ('later','project-b','Later assignment','todo','p2','["recipient"]',${Date.parse('2027-02-21T12:00:00Z') / 1000}),
      ('soon','project-b','Due soon assignment','todo','p2','["recipient"]',${Date.parse('2027-01-23T12:00:00Z') / 1000}),
      ('unassigned','project-b','Shared unassigned task','todo','p2','[]',NULL);`);
    await f.reload();
    let html = render(false);
    // v3 groups: dated work after today is one Upcoming group (the due
    // column carries the when); undated work is No date. Group markers, not
    // bare words, because the header filter also says "Upcoming".
    for (const title of ['Undated assignment', 'Later assignment', 'Due soon assignment', '>No date<', '>Upcoming<', 'data-group="undated"', 'data-group="upcoming"']) assert.ok(html.includes(title), title);
    const upcoming = html.slice(html.indexOf('data-group="upcoming"'), html.indexOf('data-group="undated"'));
    assert.ok(upcoming.indexOf('Due soon assignment') >= 0 && upcoming.indexOf('Due soon assignment') < upcoming.indexOf('Later assignment'), 'Upcoming keeps date order');
    assert.doesNotMatch(html, /Shared unassigned task|starter pack|Add your first task/);
    await f.reload(); assert.equal(render(false), html);
    f.state.actor = 'creator';
    html = render(true);
    assert.match(html, /No tasks assigned to you yet/); assert.ok(html.includes(`href="/${B}/tasks"`), 'the way to the board names this wedding');
    assert.doesNotMatch(html, /starter pack|Add your first task/);
    f.state.tasks = [];
    assert.match(render(true), /Add your first task/);
    assert.doesNotMatch(render(true), /starter pack/);
    assert.match(render(false), /No tasks assigned to you yet/);
    assert.doesNotMatch(render(false), /Add your first task|starter pack/);
    assert.equal((await f.client.execute('SELECT count(*) AS n FROM tasks')).rows[0].n, 4);
  } finally { f.close(); }
});
