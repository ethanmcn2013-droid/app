import { access, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const EXPECTED_REPOSITORY = 'ethanmcn2013-droid/app';
// `app` became `signal-app` on GitHub on 24 December 2026. GitHub forwards the
// old name, so an origin with either one is this repository.
const REPOSITORY_NAMES = ['ethanmcn2013-droid/signal-app', 'ethanmcn2013-droid/app'];
export const EXPECTED_VERCEL_PROJECT = 'prj_C4rdqkS6wh9z4V0lku3tuphcNlkN';
export const REQUIRED_CHECKS = ['verify', 'prod migrations current'];

export function evaluateDeploymentPreflight(facts) {
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  check(REPOSITORY_NAMES.includes(facts.repository) && facts.remoteHostApproved === true, `origin is not an approved GitHub URL for ${EXPECTED_REPOSITORY}`);
  check(Array.isArray(facts.dirtyTracked) && facts.dirtyTracked.length === 0, 'tracked files are modified');
  check(Boolean(facts.head) && facts.head === facts.originMain, 'HEAD does not match origin/main');
  check(facts.vercelProject === EXPECTED_VERCEL_PROJECT && facts.expectedVercelProject === EXPECTED_VERCEL_PROJECT, 'linked Vercel project is incorrect or unconfigured');
  const checks = new Map();
  for (const c of facts.requiredChecks ?? []) {
    const previous = checks.get(c.name);
    if (!previous || Number(c.id) > Number(previous.id)) checks.set(c.name, c);
  }
  const passed = (c, sha) => Boolean(sha) && c?.sha === sha && c?.status === 'completed' && c?.conclusion === 'success';
  // A merge commit whose tree is exactly the tree of the pull request head it
  // merged has already been verified: the pull request run tested that code.
  // So `verify` may come from that head while main's own run is still going.
  // It never overrides a run on HEAD that finished without success, and every
  // other required check must still be green on HEAD itself.
  const merged = facts.mergedHead ?? {};
  const sameCode = Boolean(merged.sha) && merged.sha !== facts.head && Boolean(facts.headTree) && merged.tree === facts.headTree && merged.containsBase === true;
  let latestMerged;
  for (const c of merged.checks ?? []) if (c.name === 'verify' && (!latestMerged || Number(c.id) > Number(latestMerged.id))) latestMerged = c;
  const verifiedBy = name => {
    const own = checks.get(name);
    if (passed(own, facts.head)) return 'head';
    if (name !== 'verify' || (own?.sha === facts.head && own?.status === 'completed')) return null;
    return sameCode && passed(latestMerged, merged.sha) ? 'merged-head' : null;
  };
  const evidence = Object.fromEntries(REQUIRED_CHECKS.map(name => [name, verifiedBy(name)]));
  check(REQUIRED_CHECKS.every(name => evidence[name]), 'required CI is missing, pending, failed, or belongs to another commit');
  check(Boolean(facts.productionDeployment) && facts.productionDeployment === facts.expectedProductionDeployment, 'production deployment differs from custody baseline');
  check(facts.canonicalState === 'READY' && facts.canonicalProjectId === EXPECTED_VERCEL_PROJECT && facts.canonicalHostname === 'app.signalstudio.ie' && facts.canonicalDeployment === facts.productionDeployment, 'canonical production deployment is not READY on the expected project and alias');
  return { ok: failures.length === 0, failures, receipt: { ...facts, checkEvidence: evidence, checkedAt: facts.checkedAt ?? new Date().toISOString() } };
}

export async function collectFacts({ cwd, expectedProductionDeployment, run, read = readFile }) {
  const exec = run ?? (async (file, args) => {
    const { execFile } = await import('node:child_process');
    if (file === 'vercel' && process.platform === 'win32') {
      let cli;
      for (const directory of [path.dirname(process.execPath), ...(process.env.PATH ?? '').split(path.delimiter)]) {
        const candidate = path.join(directory, 'node_modules', 'vercel', 'dist', 'vc.js');
        try { await access(candidate); cli = candidate; break; } catch { /* continue to the next installed CLI location */ }
      }
      if (!cli) throw new Error('Installed Vercel Node CLI not found on PATH');
      return new Promise((resolve, reject) => execFile(process.execPath, [cli, ...args], { cwd, timeout: 90000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => error ? reject(error) : resolve(stdout.trim())));
    }
    return new Promise((resolve, reject) => execFile(file, args, { cwd }, (error, stdout) => error ? reject(error) : resolve(stdout.trim())));
  });
  const head = await exec('git', ['rev-parse', 'HEAD']);
  // Facts for the same-code rule above. Anything that cannot be established
  // leaves mergedHead empty, and the preflight then needs `verify` on HEAD.
  let headTree = null, mergedHead = null;
  try {
    const [, base, mergedSha, ...more] = (await exec('git', ['rev-list', '--parents', '-n', '1', head])).split(/\s+/);
    headTree = await exec('git', ['rev-parse', `${head}^{tree}`]);
    if (base && mergedSha && more.length === 0) {
      const tree = await exec('git', ['rev-parse', `${mergedSha}^{tree}`]);
      const containsBase = await exec('git', ['merge-base', '--is-ancestor', base, mergedSha]).then(() => true, () => false);
      const runs = JSON.parse(await exec('gh', ['api', '--paginate', '--slurp', `repos/${EXPECTED_REPOSITORY}/commits/${mergedSha}/check-runs?per_page=100`]));
      mergedHead = { sha: mergedSha, tree, containsBase, checks: runs.flatMap(page => page.check_runs ?? []).map(c => ({ id: c.id, name: c.name, sha: c.head_sha, status: c.status, conclusion: c.conclusion })) };
    }
  } catch { mergedHead = null; }
  const [remote, originMain, status, projectText, checksText, deploymentText] = await Promise.all([
    exec('git', ['remote', 'get-url', 'origin']),
    exec('git', ['ls-remote', 'origin', 'refs/heads/main']), exec('git', ['status', '--porcelain']),
    read(path.join(cwd, '.vercel', 'project.json'), 'utf8'),
    exec('gh', ['api', '--paginate', '--slurp', `repos/${EXPECTED_REPOSITORY}/commits/${head}/check-runs?per_page=100`]),
    exec('vercel', ['api', '/v13/deployments/app.signalstudio.ie', '--scope', 'ethanmcn2013-1730s-projects'])
  ]);
  const normalizedRemote = remote.replace(/\.git$/, '');
  const remoteHostApproved = REPOSITORY_NAMES.some(name => [`https://github.com/${name}`, `git@github.com:${name}`, `ssh://git@github.com/${name}`].includes(normalizedRemote));
  const repository = normalizedRemote.split(/[:/]/).slice(-2).join('/');
  const project = JSON.parse(projectText);
  const canonical = JSON.parse(deploymentText);
  const checks = JSON.parse(checksText).flatMap(page => page.check_runs ?? []).map(c => ({ id:c.id, name: c.name, sha: c.head_sha, status:c.status, conclusion: c.conclusion }));
  return { repository, remoteHostApproved, head, originMain: originMain.split(/\s+/)[0], dirtyTracked: status.split(/\r?\n/).filter(x => x && !x.startsWith('??')),
    headTree, mergedHead, vercelProject: project.projectId, expectedVercelProject: EXPECTED_VERCEL_PROJECT, requiredChecks: checks,
    productionDeployment: canonical.id, canonicalDeployment: canonical.id, canonicalState:canonical.readyState, canonicalProjectId:canonical.projectId, canonicalHostname:'app.signalstudio.ie',
    expectedProductionDeployment };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [expectedProductionDeployment, receiptPath] = process.argv.slice(2);
  if (!expectedProductionDeployment || !receiptPath) { console.error('Usage: node scripts/deploy-preflight.mjs <expected-production-deployment-id> <receipt.json>'); process.exit(2); }
  try {
    const facts = await collectFacts({ cwd: process.cwd(), expectedProductionDeployment });
    const result = evaluateDeploymentPreflight(facts);
    await writeFile(receiptPath, JSON.stringify(result, null, 2) + '\n');
    console.log(result.ok ? 'Deployment preflight passed.' : `Deployment refused: ${result.failures.join('; ')}`);
    if (!result.ok) process.exitCode = 1;
  } catch (error) { console.error(`Deployment preflight failed closed: ${error.message}`); process.exitCode = 1; }
}
