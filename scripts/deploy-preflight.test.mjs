import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDeploymentPreflight, collectFacts, REQUIRED_CHECKS, EXPECTED_VERCEL_PROJECT } from './deploy-preflight.mjs';
const good = { repository:'ethanmcn2013-droid/signal-app', remoteHostApproved:true, dirtyTracked:[], head:'abc', originMain:'abc', vercelProject:EXPECTED_VERCEL_PROJECT, expectedVercelProject:EXPECTED_VERCEL_PROJECT, requiredChecks:REQUIRED_CHECKS.map((name,id)=>({id,name,sha:'abc',status:'completed',conclusion:'success'})), productionDeployment:'dpl-good', expectedProductionDeployment:'dpl-good', canonicalDeployment:'dpl-good',canonicalState:'READY',canonicalProjectId:EXPECTED_VERCEL_PROJECT,canonicalHostname:'app.signalstudio.ie' };
test('accepts complete exact-revision live custody',()=>assert.equal(evaluateDeploymentPreflight(good).ok,true));
for (const [label, change] of [['wrong repository',{repository:'other/app'}],['unapproved git host',{remoteHostApproved:false}],['dirty source',{dirtyTracked:['M x']}],['stale checkout',{head:'old'}],['wrong project',{vercelProject:'wrong'}],['unconfigured project',{expectedVercelProject:undefined}],['failed check',{requiredChecks:REQUIRED_CHECKS.map((name,i)=>({id:i,name,sha:'abc',status:'completed',conclusion:i?'success':'failure'}))}],['pending check',{requiredChecks:REQUIRED_CHECKS.map((name,id)=>({id,name,sha:'abc',status:'in_progress',conclusion:null}))}],['missing check',{requiredChecks:[]}],['stale production',{productionDeployment:'other'}],['canonical mismatch',{canonicalDeployment:'other'}]]) test(`refuses ${label}`,()=>assert.equal(evaluateDeploymentPreflight({...good,...change}).ok,false));
test('latest failed run cannot be hidden by older success',()=>{const runs=[{id:1,name:'verify',sha:'abc',status:'completed',conclusion:'success'}, {id:2,name:'verify',sha:'abc',status:'completed',conclusion:'failure'}, ...good.requiredChecks.filter(c=>c.name!=='verify')]; assert.equal(evaluateDeploymentPreflight({...good,requiredChecks:runs}).ok,false);});
test('collects facts from injected live command runner',async()=>{
 const calls=[]; const run=async(cmd,args)=>{calls.push([cmd,args]); if(cmd==='git'&&args[0]==='remote')return 'https://github.com/ethanmcn2013-droid/signal-app.git'; if(cmd==='git'&&args[0]==='rev-parse')return 'abc'; if(cmd==='git'&&args[0]==='ls-remote')return 'abc\trefs/heads/main'; if(cmd==='git'&&args[0]==='status')return ''; if(cmd==='gh')return JSON.stringify([{check_runs:REQUIRED_CHECKS.map((name,id)=>({id,name,head_sha:'abc',status:'completed',conclusion:'success'}))}]); if(cmd==='vercel')return JSON.stringify({id:'dpl-good',readyState:'READY',projectId:EXPECTED_VERCEL_PROJECT,alias:[]}); throw Error(cmd);};
 const facts=await collectFacts({cwd:'test',expectedProductionDeployment:'dpl-good',run,read:async()=>JSON.stringify({projectId:EXPECTED_VERCEL_PROJECT})}); assert.equal(facts.repository,'ethanmcn2013-droid/signal-app'); assert.equal(facts.canonicalDeployment,'dpl-good'); assert.ok(calls.some(([c,a])=>c==='gh'&&a.includes('--paginate')&&a.at(-1).includes('/commits/abc/check-runs?per_page=100'))); assert.ok(calls.some(([c,a])=>c==='vercel'&&a[0]==='api'&&a[1]==='/v13/deployments/app.signalstudio.ie'));
});

// `app` was renamed `signal-app`. A clone may still have either address; nothing else is this repository.
const allowsOrigin = async origin => {
  const answers = { remote: origin, 'rev-parse': 'abc', 'rev-list': 'abc', 'ls-remote': 'abc\trefs/heads/main', status: '' };
  const run = async (cmd, args) => cmd === 'git' ? answers[args[0]]
    : cmd === 'gh' ? JSON.stringify([{ check_runs: REQUIRED_CHECKS.map((name, id) => ({ id, name, head_sha: 'abc', status: 'completed', conclusion: 'success' })) }])
    : JSON.stringify({ id: 'dpl-good', readyState: 'READY', projectId: EXPECTED_VERCEL_PROJECT });
  return evaluateDeploymentPreflight(await collectFacts({ cwd: 'test', expectedProductionDeployment: 'dpl-good', run, read: async () => JSON.stringify({ projectId: EXPECTED_VERCEL_PROJECT }) })).ok;
};
test('allows a deploy from either name of this repository', async () => {
  for (const name of ['signal-app', 'app']) for (const origin of [`https://github.com/ethanmcn2013-droid/${name}`, `git@github.com:ethanmcn2013-droid/${name}`, `ssh://git@github.com/ethanmcn2013-droid/${name}`]) {
    assert.equal(await allowsOrigin(origin), true, origin);
    assert.equal(await allowsOrigin(`${origin}.git`), true, `${origin}.git`);
  }
});
test('refuses a deploy from any other origin', async () => {
  for (const origin of ['https://github.com/ethanmcn2013-droid/signal-website.git', 'https://github.com/ethanmcn2013-droid/signal-app-copy.git', 'https://github.com/other/signal-app.git',
    'https://github.com.evil.invalid/ethanmcn2013-droid/signal-app', 'http://github.com/ethanmcn2013-droid/signal-app', 'https://user@github.com/ethanmcn2013-droid/signal-app']) assert.equal(await allowsOrigin(origin), false, origin);
});

// The same-code rule: verify may come from the merged pull request head.
const drift = { id: 9, name: 'prod migrations current', sha: 'abc', status: 'completed', conclusion: 'success' };
const prRun = (over = {}) => ({ id: 5, name: 'verify', sha: 'pr1', status: 'completed', conclusion: 'success', ...over });
const sameCode = (over = {}, merged = {}) => ({ ...good, headTree: 'tree1', requiredChecks: [drift], mergedHead: { sha: 'pr1', tree: 'tree1', containsBase: true, checks: [prRun()], ...merged }, ...over });
test('accepts verify from the merged head when the code is identical', () => {
  const result = evaluateDeploymentPreflight(sameCode());
  assert.equal(result.ok, true); assert.equal(result.receipt.checkEvidence.verify, 'merged-head');
  assert.equal(evaluateDeploymentPreflight(good).receipt.checkEvidence.verify, 'head');
});
test('still accepts it while the run on HEAD is pending', () => assert.equal(evaluateDeploymentPreflight(sameCode({ requiredChecks: [drift, { id: 10, name: 'verify', sha: 'abc', status: 'in_progress', conclusion: null }] })).ok, true));
for (const [label, facts] of [
  ['a different tree', sameCode({}, { tree: 'tree2' })],
  ['an unknown HEAD tree', sameCode({ headTree: null })],
  ['a head that did not contain main', sameCode({}, { containsBase: false })],
  ['a failed run on the merged head', sameCode({}, { checks: [prRun({ conclusion: 'failure' })] })],
  ['a pending run on the merged head', sameCode({}, { checks: [prRun({ status: 'in_progress', conclusion: null })] })],
  ['a later failed run hidden by an older pass', sameCode({}, { checks: [prRun(), prRun({ id: 6, conclusion: 'failure' })] })],
  ['a run that belongs to another commit', sameCode({}, { checks: [prRun({ sha: 'other' })] })],
  ['no merged head', sameCode({ mergedHead: null })],
  ['the merged head being HEAD itself', sameCode({}, { sha: 'abc', checks: [prRun({ sha: 'abc' })] })],
  ['a finished failed run on HEAD', sameCode({ requiredChecks: [drift, { id: 10, name: 'verify', sha: 'abc', status: 'completed', conclusion: 'failure' }] })],
  ['a cancelled run on HEAD', sameCode({ requiredChecks: [drift, { id: 10, name: 'verify', sha: 'abc', status: 'completed', conclusion: 'cancelled' }] })],
  ['migrations not checked on HEAD', sameCode({ requiredChecks: [] })],
  ['migrations green only on the merged head', sameCode({ requiredChecks: [] }, { checks: [prRun(), { ...drift, sha: 'pr1' }] })],
]) test(`same-code rule refuses ${label}`, () => assert.equal(evaluateDeploymentPreflight(facts).ok, false));
test('collects the merged head, its tree and its checks', async () => {
  const run = async (cmd, args) => {
    if (cmd === 'git' && args[0] === 'remote') return 'https://github.com/ethanmcn2013-droid/signal-app.git';
    if (cmd === 'git' && args[0] === 'rev-parse') return args[1] === 'HEAD' ? 'abc' : 'tree1';
    if (cmd === 'git' && args[0] === 'rev-list') return 'abc base1 pr1';
    if (cmd === 'git' && args[0] === 'merge-base') return '';
    if (cmd === 'git' && args[0] === 'ls-remote') return 'abc\trefs/heads/main';
    if (cmd === 'git' && args[0] === 'status') return '';
    if (cmd === 'gh') return JSON.stringify([{ check_runs: args.at(-1).includes('/commits/pr1/') ? [{ id: 5, name: 'verify', head_sha: 'pr1', status: 'completed', conclusion: 'success' }] : [{ id: 9, name: 'prod migrations current', head_sha: 'abc', status: 'completed', conclusion: 'success' }] }]);
    if (cmd === 'vercel') return JSON.stringify({ id: 'dpl-good', readyState: 'READY', projectId: EXPECTED_VERCEL_PROJECT });
    throw Error(cmd);
  };
  const facts = await collectFacts({ cwd: 'test', expectedProductionDeployment: 'dpl-good', run, read: async () => JSON.stringify({ projectId: EXPECTED_VERCEL_PROJECT }) });
  assert.deepEqual(facts.mergedHead, { sha: 'pr1', tree: 'tree1', containsBase: true, checks: [{ id: 5, name: 'verify', sha: 'pr1', status: 'completed', conclusion: 'success' }] });
  assert.equal(evaluateDeploymentPreflight(facts).ok, true);
});
