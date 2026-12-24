// Merge one or more pull requests and put main live, in one command.
//
//   node scripts/ship.mjs 381              one pull request: wait, merge, deploy
//   node scripts/ship.mjs 381 382 383      a train: one combined check, one deploy
//   node scripts/ship.mjs --deploy-only    deploy main as it is
//   node scripts/ship.mjs 381 --no-deploy  merge only
//
// It never skips a rule: the pull request must be green and up to date, the
// deploy goes through scripts/deploy-preflight.mjs, and it reports live only
// after app.signalstudio.ie serves the new commit. A dropped connection is
// retried; a real refusal stops the run with the reason.
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { EXPECTED_REPOSITORY as REPO, EXPECTED_VERCEL_PROJECT } from './deploy-preflight.mjs';

const VERCEL_ORG = 'team_veMY72ml10cAawsR0CjN9k5y';
const VERCEL_SCOPE = 'ethanmcn2013-1730s-projects';
const HOST = 'app.signalstudio.ie';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const say = message => console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);

/** What to do with the arguments. Pure, so it can be tested. */
export function planShip(args) {
  const flags = new Set(args.filter(arg => arg.startsWith('--')));
  const numbers = args.filter(arg => !arg.startsWith('--'));
  for (const flag of flags) if (!['--deploy-only', '--no-deploy'].includes(flag)) throw new Error(`Unknown option ${flag}`);
  if (numbers.some(arg => !/^[1-9]\d*$/.test(arg))) throw new Error('Pull requests are given by number');
  if (new Set(numbers).size !== numbers.length) throw new Error('A pull request is listed twice');
  if (flags.has('--deploy-only') && (numbers.length || flags.has('--no-deploy'))) throw new Error('--deploy-only takes nothing else');
  if (!flags.has('--deploy-only') && numbers.length === 0) throw new Error('Name at least one pull request, or use --deploy-only');
  return { mode: flags.has('--deploy-only') ? 'deploy' : numbers.length === 1 ? 'single' : 'train', prs: numbers.map(Number), deploy: !flags.has('--no-deploy') };
}

/** Read a pull request's required checks. Pure. */
export function checksVerdict(rollup, required = ['verify', 'typecheck · test']) {
  const latest = new Map();
  for (const item of rollup ?? []) {
    const name = item.name ?? item.context;
    const previous = latest.get(name);
    if (!previous || String(item.startedAt ?? '') >= String(previous.startedAt ?? '')) latest.set(name, item);
  }
  const state = name => {
    const item = latest.get(name);
    if (!item) return 'pending';
    if ((item.status ?? 'COMPLETED') !== 'COMPLETED') return 'pending';
    return ['SUCCESS'].includes(item.conclusion ?? item.state) ? 'passed' : 'failed';
  };
  const states = required.map(state);
  return states.includes('failed') ? 'failed' : states.includes('pending') ? 'pending' : 'passed';
}

/** A train carries no migration: a migration ships alone, behind its own gate. Pure. */
export function trainRefusal(prs) {
  for (const pr of prs) {
    if (pr.state !== 'OPEN') return `#${pr.number} is not open`;
    if (pr.isDraft) return `#${pr.number} is a draft`;
    if (pr.baseRefName !== 'main') return `#${pr.number} does not target main`;
    if ((pr.files ?? []).some(file => file.path.startsWith('drizzle/'))) return `#${pr.number} carries a migration, so it ships on its own`;
  }
  return null;
}

/** True when a command failed because the network did, not because it was refused. */
export const isTransient = text => /ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|connectex|dial tcp|TLS handshake|timeout|timed out|error connecting|connection (attempt )?failed|502|503|504/i.test(String(text));

function run(file, args, { cwd = ROOT, timeout = 120000 } = {}) {
  return new Promise((resolve, reject) => execFile(file, args, { cwd, timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true },
    (error, stdout, stderr) => error ? reject(Object.assign(error, { stderr: String(stderr), stdout: String(stdout) })) : resolve(String(stdout).trim())));
}

async function retry(label, action, tries = 6) {
  for (let attempt = 1; ; attempt += 1) {
    try { return await action(); } catch (error) {
      const detail = `${error.stderr ?? ''} ${error.message ?? ''}`;
      if (attempt >= tries || !isTransient(detail)) throw error;
      say(`${label}: connection dropped, trying again (${attempt}/${tries - 1})`);
      await sleep(Math.min(60000, 5000 * attempt));
    }
  }
}

const git = (args, options) => retry(`git ${args[0]}`, () => run('git', args, options));
const gh = (args, options) => retry(`gh ${args.slice(0, 2).join(' ')}`, () => run('gh', args, options));

async function vercel(args, options = {}) {
  let file = 'vercel', prefix = [];
  if (process.platform === 'win32') {
    for (const directory of [path.dirname(process.execPath), ...(process.env.PATH ?? '').split(path.delimiter)]) {
      const candidate = path.join(directory, 'node_modules', 'vercel', 'dist', 'vc.js');
      try { await access(candidate); file = process.execPath; prefix = [candidate]; break; } catch { /* next location */ }
    }
    if (!prefix.length) throw new Error('Installed Vercel Node CLI not found on PATH');
  }
  return retry(`vercel ${args[0]}`, () => run(file, [...prefix, ...args], options));
}

const viewPr = number => gh(['pr', 'view', String(number), '-R', REPO, '--json', 'number,state,isDraft,baseRefName,headRefName,headRefOid,mergeable,mergeStateStatus,statusCheckRollup,files,mergeCommit,title']).then(JSON.parse);

async function waitForGreen(number, minutes = 40) {
  const deadline = Date.now() + minutes * 60000;
  let last = '';
  while (Date.now() < deadline) {
    const pr = await viewPr(number);
    if (pr.state === 'MERGED') return pr;
    if (pr.state !== 'OPEN') throw new Error(`#${number} is ${pr.state.toLowerCase()}`);
    if (pr.mergeable === 'CONFLICTING') throw new Error(`#${number} conflicts with main; resolve it on the branch`);
    if (pr.mergeStateStatus === 'BEHIND') {
      say(`#${number} is behind main; updating it`);
      await gh(['pr', 'update-branch', String(number), '-R', REPO]);
      await sleep(20000);
      continue;
    }
    const verdict = checksVerdict(pr.statusCheckRollup);
    if (verdict === 'failed') throw new Error(`#${number} has a failed check`);
    if (verdict === 'passed' && pr.mergeable === 'MERGEABLE') return pr;
    if (verdict !== last) { say(`#${number}: checks ${verdict}`); last = verdict; }
    await sleep(20000);
  }
  throw new Error(`#${number} was not green within ${minutes} minutes`);
}

async function merge(number) {
  const ready = await waitForGreen(number);
  if (ready.state !== 'MERGED') {
    try { await gh(['pr', 'merge', String(number), '-R', REPO, '--merge']); } catch (error) {
      if ((await viewPr(number)).state !== 'MERGED') throw error;
    }
  }
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const pr = await viewPr(number);
    if (pr.state === 'MERGED' && pr.mergeCommit?.oid) { say(`#${number} merged as ${pr.mergeCommit.oid.slice(0, 8)}`); return pr.mergeCommit.oid; }
    await sleep(3000);
  }
  throw new Error(`#${number} did not report its merge commit`);
}

async function withWorktree(ref, action) {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'signal-ship-'));
  const directory = path.join(parent, 'app');
  await git(['fetch', '--quiet', 'origin']);
  await git(['worktree', 'add', '--quiet', '--detach', directory, ref]);
  try { return await action(directory); } finally {
    // Cleaning up must never change the outcome of the work that was done.
    try { await run('git', ['worktree', 'remove', '--force', directory]); } catch { /* removed below */ }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try { await rm(parent, { recursive: true, force: true, maxRetries: 3 }); break; } catch { await sleep(2000); }
    }
    try { await run('git', ['worktree', 'prune']); } catch { /* nothing to prune */ }
  }
}

async function buildTrain(numbers) {
  const prs = [];
  for (const number of numbers) prs.push(await viewPr(number));
  const refusal = trainRefusal(prs);
  if (refusal) throw new Error(refusal);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-');
  const branch = `train/${stamp}`;
  await withWorktree('origin/main', async directory => {
    await git(['switch', '--quiet', '-c', branch], { cwd: directory });
    for (const pr of prs) {
      try { await run('git', ['merge', '--no-ff', '--no-edit', '-m', `Train: #${pr.number} ${pr.title}`, pr.headRefOid], { cwd: directory }); } catch (error) {
        await run('git', ['merge', '--abort'], { cwd: directory }).catch(() => {});
        throw new Error(`#${pr.number} does not merge cleanly after the pull requests before it. Ship it on its own, or resolve it first.\n${error.stdout ?? ''}`);
      }
      say(`train: added #${pr.number}`);
    }
    await git(['push', '--quiet', 'origin', branch], { cwd: directory });
  });
  const body = `One train for ${prs.map(pr => `#${pr.number}`).join(', ')}: checked together, deployed once.\n\n${prs.map(pr => `- #${pr.number} ${pr.title}`).join('\n')}\n\nEach pull request keeps its own description and review. Merging this merges them.\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n`;
  const url = await gh(['pr', 'create', '-R', REPO, '--base', 'main', '--head', branch, '--title', `Train: ${prs.map(pr => `#${pr.number}`).join(', ')}`, '--body', body]);
  const number = Number(/\/pull\/(\d+)/.exec(url)?.[1]);
  if (!number) throw new Error(`Could not read the train's pull request number from: ${url}`);
  say(`train opened as #${number}`);
  return number;
}

const production = () => vercel(['api', `/v13/deployments/${HOST}`, '--scope', VERCEL_SCOPE]).then(JSON.parse);

async function deploy() {
  await git(['fetch', '--quiet', 'origin', 'main']);
  const sha = await git(['rev-parse', 'origin/main']);
  const before = await production();
  if (before.meta?.githubCommitSha === sha && before.readyState === 'READY') { say(`already live: ${before.id} serves ${sha.slice(0, 8)}`); return before.id; }
  say(`deploying ${sha.slice(0, 8)}; production is ${before.id}`);
  return withWorktree(sha, async directory => {
    await run('git', ['lfs', 'pull'], { cwd: directory, timeout: 300000 }).catch(() => {});
    await mkdir(path.join(directory, '.vercel'), { recursive: true });
    await writeFile(path.join(directory, '.vercel', 'project.json'), JSON.stringify({ projectId: EXPECTED_VERCEL_PROJECT, orgId: VERCEL_ORG }) + '\n');
    const receipt = path.join(path.dirname(directory), `deploy-receipt-${sha.slice(0, 8)}.json`);
    // The preflight refuses until the required checks are in. Wait for them, and
    // stop at once on any refusal that waiting cannot fix.
    const deadline = Date.now() + 25 * 60000;
    for (;;) {
      try { say(await run(process.execPath, ['scripts/deploy-preflight.mjs', before.id, receipt], { cwd: directory })); break; } catch (error) {
        const reason = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
        const onlyChecks = /^Deployment refused: required CI is missing, pending, failed, or belongs to another commit$/.test(reason);
        const failed = onlyChecks && JSON.parse(await gh(['api', `repos/${REPO}/commits/${sha}/check-runs?per_page=100`])).check_runs.some(c => c.status === 'completed' && !['success', 'skipped', 'neutral'].includes(c.conclusion));
        if ((!onlyChecks && !isTransient(reason)) || failed || Date.now() > deadline) throw new Error(reason || error.message);
        await sleep(15000);
      }
    }
    await vercel(['deploy', '--prod', '--yes', '--scope', VERCEL_SCOPE, '--meta', `githubCommitSha=${sha}`, '--meta', 'githubCommitRef=main', '--meta', 'githubRepo=signal-app'], { cwd: directory, timeout: 20 * 60000 })
      .catch(error => say(`the deploy command ended early (${String(error.message).split('\n')[0]}); watching the live address`));
    const until = Date.now() + 20 * 60000;
    while (Date.now() < until) {
      const now = await production().catch(() => null);
      if (now?.meta?.githubCommitSha === sha && now.readyState === 'READY') { say(`LIVE ${now.id} serves ${sha.slice(0, 8)}`); return now.id; }
      await sleep(10000);
    }
    throw new Error(`${HOST} did not serve ${sha.slice(0, 8)} within 20 minutes`);
  });
}

export async function ship(args) {
  const plan = planShip(args);
  const started = Date.now();
  if (plan.mode === 'single') await merge(plan.prs[0]);
  if (plan.mode === 'train') await merge(await buildTrain(plan.prs));
  const live = plan.deploy ? await deploy() : null;
  say(`done in ${Math.round((Date.now() - started) / 60000)} min${live ? `; production is ${live}` : '; not deployed'}`);
  return live;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  ship(process.argv.slice(2)).catch(error => { console.error(`Stopped: ${error.message}`); process.exitCode = 1; });
}
