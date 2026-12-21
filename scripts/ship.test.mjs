import test from 'node:test';
import assert from 'node:assert/strict';
import { planShip, checksVerdict, trainRefusal, isTransient } from './ship.mjs';

test('one number is a single ship, several are a train', () => {
  assert.deepEqual(planShip(['381']), { mode: 'single', prs: [381], deploy: true });
  assert.deepEqual(planShip(['381', '382', '--no-deploy']), { mode: 'train', prs: [381, 382], deploy: false });
  assert.deepEqual(planShip(['--deploy-only']), { mode: 'deploy', prs: [], deploy: true });
});

test('arguments that could do the wrong thing are refused', () => {
  for (const args of [[], ['--no-deploy'], ['abc'], ['0'], ['-5'], ['381', '381'], ['--deploy-only', '381'], ['--deploy-only', '--no-deploy'], ['381', '--force'], ['381', '--admin']]) assert.throws(() => planShip(args), JSON.stringify(args));
});

const run = (name, conclusion, status = 'COMPLETED', startedAt = '2026-12-21T10:00:00Z') => ({ name, status, conclusion, startedAt });
test('checks pass only when every required one finished green', () => {
  assert.equal(checksVerdict([run('verify', 'SUCCESS'), run('typecheck · test', 'SUCCESS')]), 'passed');
  assert.equal(checksVerdict([run('verify', 'SUCCESS'), run('typecheck · test', 'SUCCESS'), run('lint', 'FAILURE')]), 'passed', 'the aggregate already accounts for the work jobs');
  assert.equal(checksVerdict([run('verify', 'SUCCESS')]), 'pending');
  assert.equal(checksVerdict([]), 'pending');
  assert.equal(checksVerdict(undefined), 'pending');
  assert.equal(checksVerdict([run('verify', null, 'IN_PROGRESS'), run('typecheck · test', 'SUCCESS')]), 'pending');
  for (const bad of ['FAILURE', 'CANCELLED', 'SKIPPED', 'TIMED_OUT', 'NEUTRAL', 'ACTION_REQUIRED']) assert.equal(checksVerdict([run('verify', bad), run('typecheck · test', 'SUCCESS')]), 'failed', bad);
});

test('a newer run replaces an older one, in either direction', () => {
  const required = ['verify'];
  assert.equal(checksVerdict([run('verify', 'SUCCESS', 'COMPLETED', '2026-12-21T10:00:00Z'), run('verify', 'FAILURE', 'COMPLETED', '2026-12-21T11:00:00Z')], required), 'failed');
  assert.equal(checksVerdict([run('verify', 'FAILURE', 'COMPLETED', '2026-12-21T10:00:00Z'), run('verify', 'SUCCESS', 'COMPLETED', '2026-12-21T11:00:00Z')], required), 'passed');
  assert.equal(checksVerdict([run('verify', 'SUCCESS', 'COMPLETED', '2026-12-21T10:00:00Z'), run('verify', null, 'QUEUED', '2026-12-21T11:00:00Z')], required), 'pending');
});

const pr = (over = {}) => ({ number: 7, state: 'OPEN', isDraft: false, baseRefName: 'main', files: [{ path: 'src/components/tasks/board.module.css' }], ...over });
test('a train takes open, ready pull requests into main and no migration', () => {
  assert.equal(trainRefusal([pr(), pr({ number: 8 })]), null);
  assert.match(trainRefusal([pr(), pr({ number: 8, files: [{ path: 'drizzle/0051_seating.sql' }] })]), /#8 carries a migration/);
  assert.match(trainRefusal([pr({ state: 'MERGED' })]), /not open/);
  assert.match(trainRefusal([pr({ isDraft: true })]), /draft/);
  assert.match(trainRefusal([pr({ baseRefName: 'release/january-2027' })]), /does not target main/);
});

test('only network failures are retried', () => {
  for (const text of ['error connecting to api.github.com', 'dial tcp 4.208.26.200:443: connectex: A connection attempt failed', 'read ECONNRESET', 'HTTP 502', 'TLS handshake timeout']) assert.equal(isTransient(text), true, text);
  for (const text of ['Pull request is not mergeable: the base branch policy prohibits the merge', 'Deployment refused: tracked files are modified', 'HTTP 404: Not Found', 'HTTP 422']) assert.equal(isTransient(text), false, text);
});
