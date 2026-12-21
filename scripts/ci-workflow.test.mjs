import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const workflow = read('../.github/workflows/verify.yml');
const setup = read('../.github/actions/setup/action.yml');
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
const WORK_JOBS = ['lint', 'static', 'tests', 'gates', 'drive', 'build'];

function shellAfter(marker) {
  const gate = workflow.split(marker)[1];
  const script = gate?.split('        run: |\n')[1]?.split('\n\n')[0].split('\n').filter(Boolean).map(line => line.slice(10)).join('\n');
  return { gate, script };
}
const run = (script, env) => spawnSync(bash, ['--noprofile', '--norc', '-c', script], { encoding: 'utf8', windowsHide: true, env: { ...process.env, ...env } });

test('the required status succeeds only when every parallel job succeeded', () => {
  const { gate, script } = shellAfter('      - name: Require every verification job\n');
  assert.ok(script, 'The aggregate shell must exist');
  assert.match(gate, /RESULTS: \$\{\{ join\(needs\.\*\.result, ' '\) \}\}/);
  assert.match(gate, new RegExp(`EXPECTED: "${WORK_JOBS.length}"`));
  const all = result => WORK_JOBS.map(() => result).join(' ');
  assert.equal(run(script, { RESULTS: all('success'), EXPECTED: '6' }).status, 0);
  for (const bad of ['failure', 'cancelled', 'skipped', 'unknown']) {
    for (let position = 0; position < WORK_JOBS.length; position += 1) {
      const results = WORK_JOBS.map((_, index) => index === position ? bad : 'success').join(' ');
      assert.equal(run(script, { RESULTS: results, EXPECTED: '6' }).status, 1, results);
    }
  }
  // A job that reported nothing must not be read as a pass.
  assert.equal(run(script, { RESULTS: '', EXPECTED: '6' }).status, 1);
  assert.equal(run(script, { RESULTS: 'success success success success success', EXPECTED: '6' }).status, 1);
});

test('the aggregate waits for every job and never skips', () => {
  assert.match(workflow, new RegExp(`  verify:\\n    name: verify\\n    needs: \\[${WORK_JOBS.join(', ')}\\]\\n    if: \\$\\{\\{ always\\(\\) \\}\\}`));
  const declared = [...workflow.split('\njobs:\n')[1].matchAll(/^  ([a-z-]+):\n/gm)].map(match => match[1]);
  assert.deepEqual(declared, [...WORK_JOBS, 'verify', 'legacy-status'], 'a new job must be added to the aggregate, or it could fail unseen');
  assert.doesNotMatch(workflow, /continue-on-error|verify-exact-head/);
  assert.equal((workflow.match(/^    if: /gm) || []).length, 2, 'only the two status jobs may carry a condition; a conditional work job could be skipped');
});

test('actual downstream shell refuses every non-success result', () => {
  const { gate, script } = shellAfter('      - name: Require all canonical verification jobs\n');
  assert.ok(script, 'The required downstream shell must exist');
  for (const result of ['success', 'failure', 'cancelled', 'skipped', '', 'unknown']) {
    const execution = run(script, { VERIFY_RESULT: result });
    assert.ifError(execution.error);
    assert.equal(execution.status, result === 'success' ? 0 : 1, `${result}: ${execution.stderr}`);
  }
  assert.match(workflow, /  legacy-status:\n    name: typecheck · test\n    needs: verify\n    if: \$\{\{ always\(\) \}\}/);
  assert.match(gate, /VERIFY_RESULT: \$\{\{ needs\.verify\.result \}\}/);
  assert.equal(existsSync(new URL('../.github/workflows/ci.yml', import.meta.url)), false);
  assert.doesNotMatch(gate, /pnpm install|pnpm test|checkout@|setup-node@/);
});

test('every gate of the old single job still runs, each exactly once', () => {
  const once = pattern => assert.equal((workflow.match(pattern) || []).length, 1, String(pattern));
  for (const pattern of [
    /run: node --test scripts\/ci-workflow\.test\.mjs\n/g, /run: node --test scripts\/deploy-preflight\.test\.mjs scripts\/ship\.test\.mjs\n/g,
    /- run: pnpm db:contract\n/g, /run: node scripts\/db\/verify-january-rehearsal\.mjs\n/g, /- run: pnpm lint\n/g, /- run: pnpm typecheck\n/g,
    /run: pnpm test:shard --shard \$\{\{ matrix\.shard \}\}\n/g, /run: pnpm run pretest\n/g, /run: pnpm run posttest\n/g,
    /pnpm test:venue-rehearsal --studio-root studio-parity\n/g, /pnpm test:sponsored-use:paired --studio-root studio-parity\n/g,
    /run: pnpm exec playwright install --with-deps chromium\n/g, /run: node --test src\/lib\/tasks\/task-provider-ordering\.test\.mjs\n/g,
    /- run: pnpm build\n/g, /run: pnpm test:smoke:launch\n/g, /run: pnpm journey:coverage\n/g,
  ]) once(pattern);
  assert.doesNotMatch(workflow, /run: pnpm test\n|run: pnpm test:project-drive/);
  const pkg = JSON.parse(read('../package.json'));
  assert.match(pkg.scripts.posttest, /(^|&& )pnpm test:project-drive( &&|$)/);
  assert.equal(pkg.scripts['test:shard'], pkg.scripts.test, 'the slices must run the same runner as pnpm test');
  assert.ok(pkg.scripts['test:smoke:launch'], 'the launch smoke script must exist');
  assert.ok(workflow.indexOf('run: pnpm test:smoke:launch') > workflow.indexOf('- run: pnpm build'), 'the launch smoke runs after the build');
});

test('the paired Studio checkout is pinned and reaches only the test jobs', () => {
  assert.match(setup, /ref: 4ed9be64be4f351c5a3e7aa2b396e92d9be570bf/);
  assert.match(setup, /pnpm install --frozen-lockfile/);
  const jobs = Object.fromEntries(workflow.split('\njobs:\n')[1].split(/\n(?=  [a-z-]+:\n)/).map(block => [/^ {2}([a-z-]+):/m.exec(block)?.[1], block]));
  for (const name of ['tests', 'gates', 'drive']) assert.match(jobs[name], /studio: "true"/, name);
  for (const name of ['lint', 'static', 'build']) assert.doesNotMatch(jobs[name], /studio/, name);
});

test('the required status cannot disappear for unmatched file paths', () => {
  const triggers = workflow.split('\non:\n')[1]?.split('\nconcurrency:')[0];
  assert.ok(triggers);
  assert.match(triggers, /  pull_request:\n  push:\n    branches: \[main, release\/january-2027\]/);
  assert.doesNotMatch(triggers, /paths:|paths-ignore:|types:/);
});
