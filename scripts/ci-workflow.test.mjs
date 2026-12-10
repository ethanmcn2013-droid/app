import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/verify.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const marker = '      - name: Require all canonical verification jobs\n';
const gate = workflow.split(marker)[1];
const script = gate?.split('        run: |\n')[1]?.split('\n').filter(Boolean).map(line => line.slice(10)).join('\n');
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';

test('actual downstream shell refuses every non-success result', () => {
  assert.ok(script, 'The required downstream shell must exist');
  for (const result of ['success', 'failure', 'cancelled', 'skipped', '', 'unknown']) {
    const execution = spawnSync(bash, ['--noprofile', '--norc', '-c', script], {
      encoding: 'utf8', windowsHide: true, env: { ...process.env, VERIFY_RESULT: result },
    });
    assert.ifError(execution.error);
    assert.equal(execution.status, result === 'success' ? 0 : 1, `${result}: ${execution.stderr}`);
  }
});

test('required compatibility status depends on the one canonical job', () => {
  assert.match(workflow, /  legacy-status:\n    name: typecheck · test\n    needs: verify\n    if: \$\{\{ always\(\) \}\}/);
  assert.match(gate, /VERIFY_RESULT: \$\{\{ needs\.verify\.result \}\}/);
  assert.match(workflow, /  verify:\n(?:    #.*\n)*    name: verify\n/);
  assert.doesNotMatch(workflow, /matrix:|verify-exact-head/);
  assert.equal(existsSync(new URL('../.github/workflows/ci.yml', import.meta.url)), false);
  assert.doesNotMatch(gate, /pnpm install|pnpm test|checkout@|setup-node@/);
});

test('unique checks survive without repeating the owning test lifecycle', () => {
  assert.equal((workflow.match(/run: pnpm test\n/g) || []).length, 1);
  assert.doesNotMatch(workflow, /run: pnpm test:project-drive/);
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(pkg.scripts.posttest, /(^|&& )pnpm test:project-drive( &&|$)/);
  assert.match(workflow, /ref: 4ed9be64be4f351c5a3e7aa2b396e92d9be570bf/);
  assert.match(workflow, /pnpm test:venue-rehearsal --studio-root studio-parity/);
  assert.match(workflow, /pnpm test:sponsored-use:paired --studio-root studio-parity/);
  assert.ok(pkg.scripts['test:smoke:launch'], 'the launch smoke script must exist');
  assert.ok(workflow.indexOf('run: pnpm test:smoke:launch') > workflow.indexOf('- run: pnpm build'), 'the launch smoke runs after the build');
});

test('the required status cannot disappear for unmatched file paths', () => {
  const triggers = workflow.split('\non:\n')[1]?.split('\nconcurrency:')[0];
  assert.ok(triggers);
  assert.match(triggers, /  pull_request:\n  push:\n    branches: \[main, release\/january-2027\]/);
  assert.doesNotMatch(triggers, /paths:|paths-ignore:|types:/);
});
