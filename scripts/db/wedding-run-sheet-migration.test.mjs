import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { runMigrations } from './migrate.mjs';
import { testDatabaseUrl, withTempDatabaseDir } from './test-temp-database.mjs';

/* That 0054 runs, and runs only once, is in the test of 0053: it goes through the whole chain. */
test('a run sheet is JSON of a size, each person has one link, no two links are the same, and all of it goes with its Project', () => withTempDatabaseDir(async dir => {
  const url = testDatabaseUrl(dir, 'run-sheet.db'), client = createClient({ url });
  const link = (ws, person, hash) => client.execute({ sql: 'INSERT INTO wedding_run_links(workspace_id,person_id,token_hash,made_at) VALUES(?,?,?,1)', args: [ws, person, hash] });
  const run = (ws, more, live) => client.execute({ sql: "INSERT INTO wedding_run(workspace_id,more,live,updated_by,updated_at) VALUES(?,?,?,'u1',1)", args: [ws, more, live] });
  const left = async () => Number((await client.execute('SELECT (SELECT COUNT(*) FROM wedding_run) + (SELECT COUNT(*) FROM wedding_run_links) AS n')).rows[0].n);
  try {
    await runMigrations({ client, databaseUrl: url });
    await client.execute('PRAGMA foreign_keys = ON');
    await client.execute("INSERT INTO users(id,clerk_id,name,color,initials) VALUES('u1','synthetic','Mara Byrne','#111','MB')");
    for (const ws of ['w1', 'w2']) await client.execute({ sql: "INSERT INTO workspaces(id,slug,name,owner_user_id) VALUES(?,?,'Mara & Finn','u1')", args: [ws, ws] });
    for (const [more, live] of [['not json', null], [null, '['], [JSON.stringify('x'.repeat(600_000)), null], [null, JSON.stringify('x'.repeat(40_000))]]) await assert.rejects(run('w1', more, live), /CHECK/);
    await run('w1', '{"list":[]}', null);
    await link('w1', 'wg-1', 'a'.repeat(64));
    await link('w1', 'wg-2', null); // turned off
    await link('w1', 'wg-3', null);
    await link('w2', 'wg-1', 'b'.repeat(64));
    await assert.rejects(link('w1', 'wg-1', 'c'.repeat(64)), /UNIQUE/);
    await assert.rejects(link('w2', 'wg-2', 'a'.repeat(64)), /UNIQUE/);
    await assert.rejects(link('w2', 'wg-2', 'the secret itself'), /CHECK/);
    await client.execute("DELETE FROM workspaces WHERE id = 'w1'");
    assert.equal(await left(), 1);
  } finally { client.close(); }
}));
