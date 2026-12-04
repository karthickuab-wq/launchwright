#!/usr/bin/env node
// The test for scripts/merge-gate.mjs and the app workflow that runs it,
// templates/github/workflows/launchwright-auto-merge.yml (spec section 3, "Automatic merges").
// - The gate's decision: it goes ahead only for the working branch, with merges automatic on main, the
//   [reviewed] marker on the newest commit, and no protected path changed; never for kit/ branches.
// - The same, end to end, in a scratch git repo, reading main's settings rather than the branch's.
// - The workflow's shape: the gate, then the checks, then the merge; read-only access but for the merge;
//   main's copy of the gate; no release word in the merge's message; nothing from the push pasted into a
//   shell line.
// Usage: node scripts/merge-gate-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages. Needs git for the repo case.

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide, MARKER, protectedChanges } from './merge-gate.mjs';

// The test's scratch folders go under the temporary folder. Inside a git repo the test didn't make, a
// script run there could find that repo and commit or push to it, so the test doesn't run (D-86).
{
  const outer = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: tmpdir(), encoding: 'utf8' });
  if (outer.status === 0) {
    console.error(`Not run: the temporary folder ${tmpdir()} is inside the git repo at ${outer.stdout.trim()}. Set TMPDIR to a folder outside any git repo and run it again.`);
    process.exit(1);
  }
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATE = join(ROOT, 'scripts', 'merge-gate.mjs');
const WORKFLOW = join(ROOT, 'templates', 'github', 'workflows', 'launchwright-auto-merge.yml');
const failures = [];
let passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };

// ---------- the decision ----------
const kit = { type: 'existing', appPath: '.', merges: 'automatic' };
const guard = { workingBranch: 'launchwright-work', protectedPaths: ['legal'], approvedText: ['project/store/approved'] };
const ready = { kit, guard, branch: 'launchwright-work', message: `in.3: reviewed, ready to go in ${MARKER}\n`, changed: ['src/App.tsx', 'project/plan.md', 'status/pieces/P1.json'] };
const go = (over) => decide({ ...ready, ...over });

check('reviewed work on the working branch goes ahead', go({}).go === true && go({}).appPath === '.');
check('the app folder comes from the kit settings', go({ kit: { ...kit, appPath: 'app/' } }).appPath === 'app');
for (const [what, over] of [
  ['no kit on main', { kit: null }],
  ['the home project', { kit: { ...kit, type: 'home' } }],
  ['merges self', { kit: { ...kit, merges: 'self' } }],
  ['merges not chosen', { kit: { ...kit, merges: null } }],
  ['merges spelled differently', { kit: { ...kit, merges: 'Automatic' } }],
  ['a kit update branch', { branch: 'kit/update-1.2.0', guard: { ...guard, workingBranch: 'kit/update-1.2.0' } }],
  ['another branch', { branch: 'feature' }],
  ['no working branch', { guard: { ...guard, workingBranch: null } }],
  ['main as the working branch', { branch: 'main', guard: { ...guard, workingBranch: 'main' } }],
  ['no marker on the newest commit', { message: 'P2.1: a screen\n' }],
  ['a near marker', { message: 'P2.1: [Reviewed] [review]\n' }],
  ['nothing changed', { changed: [] }],
  ['an app folder outside the repo', { kit: { ...kit, appPath: '../elsewhere' } }],
  ['an app folder from the top of the disk', { kit: { ...kit, appPath: '/etc' } }],
]) check(`stops for ${what}`, go(over).go === false && typeof go(over).why === 'string' && go(over).why.length > 10);

const protectedPaths = ['.github/workflows/launchwright-auto-merge.yml', '.github/dependabot.yml', '.GitHub/workflows/x.yml', 'launchwright/kit.json',
  'launchwright/guard/guard.json', 'launchwright/scripts/merge-gate.mjs', 'launchwright/scripts/app-runs.mjs', 'launchwright/scripts/app-runs.spec.mjs', 'AGENTS.md', 'CLAUDE.md', 'web/CLAUDE.md', '.claude/settings.json', '.mcp.json',
  '.eas/workflows/send-to-stores-ios.yml', 'app/.eas/workflows/release-web.yml', 'eas.json', 'app/eas.json', 'app.json', 'app/app.json',
  'app.config.ts', 'app/app.config.js', 'vercel.json', 'netlify.toml', '.husky/pre-commit', 'legal/terms.md', 'legal', 'project/store/approved/privacy.md'];
for (const path of protectedPaths) {
  const r = go({ changed: ['src/ok.ts', path] });
  check(`stops for a change to ${path}`, r.go === false && r.files?.includes(path.replace(/\/+$/, '')), JSON.stringify(r));
}
for (const path of ['src/app.json.ts', 'docs/eas.json.md', 'legalese/x.md', 'project/store/listing.md', 'src/launchwright/helper.ts', 'appjson', 'src/github/x.ts']) {
  check(`lets ${path} through`, protectedChanges([path], guard).length === 0);
}
check('a protected stop names every kind once', (() => { const r = go({ changed: ['eas.json', 'app/eas.json', 'AGENTS.md'] }); return r.files.length === 3 && r.why.split('eas.json').length === 2; })());

// ---------- end to end, in a scratch git repo ----------
const scratch = mkdtempSync(join(tmpdir(), 'merge-gate-test-'));
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
{
  const repo = join(scratch, 'app');
  mkdirSync(repo);
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', env });
  const put = (path, text) => { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text); };
  const commit = (msg) => { git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', msg); return git('rev-parse', 'HEAD').trim(); };
  const gate = (head, branch = 'launchwright-work', extraEnv = {}) => {
    const r = spawnSync(process.execPath, [GATE, '--repo', repo, '--base', 'main', '--head', head, '--branch', branch], { encoding: 'utf8', env: { ...env, ...extraEnv } });
    try { return { ...JSON.parse(r.stdout), status: r.status }; } catch { return { status: r.status, out: r.stdout + r.stderr }; }
  };
  git('init', '-q', '-b', 'main');
  put('launchwright/kit.json', JSON.stringify({ type: 'existing', appPath: '.', merges: 'automatic' }));
  put('launchwright/guard/guard.json', JSON.stringify({ workingBranch: 'launchwright-work' }));
  put('src/index.js', 'console.log(1);\n');
  commit('start');
  git('switch', '-q', '-c', 'launchwright-work');
  put('src/index.js', 'console.log(2);\n');
  const unreviewed = commit('P1.1: a change');
  check('repo: an unreviewed commit waits', gate(unreviewed).go === false);
  const reviewed = commit(`in.1: reviewed, ready to go in ${MARKER}`);
  const out = join(scratch, 'out.txt');
  const summary = join(scratch, 'summary.md');
  writeFileSync(out, '');
  writeFileSync(summary, '');
  const r = gate(reviewed, 'launchwright-work', { GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: summary });
  check('repo: a reviewed commit goes ahead', r.go === true && r.status === 0, JSON.stringify(r));
  check('repo: it writes go and the app folder for the workflow', readFileSync(out, 'utf8') === 'go=true\napp_path=.\n', readFileSync(out, 'utf8'));
  check('repo: it says so in plain words in the run summary', /type check and tests run next/.test(readFileSync(summary, 'utf8')));
  // The branch turns its own setting off and on: main's setting is what counts, and the change is protected.
  put('launchwright/kit.json', JSON.stringify({ type: 'existing', appPath: '.', merges: 'automatic', note: 'x' }));
  put('src/index.js', 'console.log(3);\n');
  const kitChange = commit(`in.2: reviewed ${MARKER}`);
  const k = gate(kitChange);
  check('repo: a change to the kit waits for the tap', k.go === false && k.files?.includes('launchwright/kit.json'), JSON.stringify(k));
  // Main says self: a reviewed change on the branch still waits.
  git('switch', '-q', 'main');
  put('launchwright/kit.json', JSON.stringify({ type: 'existing', appPath: '.', merges: 'self' }));
  commit('the user chose to tap Merge');
  git('switch', '-q', '-c', 'later', reviewed);
  check('repo: main\'s setting counts, not the branch\'s', gate(reviewed).go === false && /tap Merge yourself/.test(gate(reviewed).why));
  check('repo: a usage mistake exits 2', spawnSync(process.execPath, [GATE, '--base', 'main'], { encoding: 'utf8' }).status === 2);
  check('repo: an unknown commit exits 1', gate('0123456789abcdef0123456789abcdef01234567').status === 1);
}

// ---------- the workflow's shape ----------
{
  const text = readFileSync(WORKFLOW, 'utf8');
  const lines = text.split('\n');
  // The jobs, by their two-space-indented names, each with its own text.
  const jobs = {};
  let current = null;
  let inJobs = false;
  for (const line of lines) {
    if (/^jobs:\s*$/.test(line)) { inJobs = true; continue; }
    if (inJobs && /^ {2}[a-z][\w-]*:\s*$/.test(line)) { current = line.trim().slice(0, -1); jobs[current] = []; continue; }
    if (current) jobs[current].push(line);
  }
  const job = (name) => (jobs[name] ?? []).join('\n');
  check('workflow: three jobs, in order: gate, checks, merge', JSON.stringify(Object.keys(jobs)) === JSON.stringify(['gate', 'checks', 'merge']), Object.keys(jobs).join(', '));
  check('workflow: nothing gets access unless its job asks', /^permissions: \{\}\s*$/m.test(text));
  check('workflow: the gate and the checks only read', /permissions:\n\s+contents: read\n/.test(job('gate')) && /permissions:\n\s+contents: read\n/.test(job('checks')) && !/write/.test(job('gate') + job('checks')));
  check('workflow: only the merge may write', /permissions:\n\s+contents: write\n/.test(job('merge')));
  check('workflow: it runs for a marked push only', job('gate').includes("if: ${{ contains(github.event.head_commit.message, '[reviewed]') }}"));
  check('workflow: never on main or a kit update branch', /branches-ignore: \['main', 'kit\/\*\*'\]/.test(text) && !/^\s+branches:/m.test(text));
  check('workflow: the gate is main\'s copy, not the branch\'s', job('gate').includes('git show origin/main:launchwright/scripts/merge-gate.mjs') && !/node launchwright\/scripts\/merge-gate/.test(text));
  check('workflow: the checks wait for the gate', /needs: gate\n/.test(job('checks')) && job('checks').includes("needs.gate.outputs.go == 'true'"));
  check('workflow: the checks run the install, type check and tests', ['npm ci', 'npm run typecheck', 'npm test'].every((c) => job('checks').includes(`- run: ${c}\n`)));
  check('workflow: the checks keep the token away from the app\'s code', /persist-credentials: false/.test(job('checks')) && /persist-credentials: false/.test(job('gate')));
  check('workflow: the merge waits for the gate and passed checks', /needs: \[gate, checks\]/.test(job('merge')) && job('merge').includes("needs.checks.result == 'success'") && job('merge').includes("needs.gate.outputs.go == 'true'"));
  check('workflow: the merge checks out no code', !/actions\/checkout|npm /.test(job('merge')));
  check('workflow: the merge reads the setting from main again', job('merge').includes('contents/launchwright/kit.json?ref=main') && job('merge').includes('"automatic"'));
  check('workflow: the merge takes exactly the reviewed commit into main', job('merge').includes('base: "main", head: $head') && job('merge').includes('HEAD_SHA: ${{ github.sha }}') && job('merge').includes('/merges'));
  const message = lines.find((l) => /^\s+message="/.test(l)) ?? '';
  check('workflow: the merge message carries no release or review word', message && !/[[\]]/.test(message) && !/store-|release-|checkpoint|testflight|phone-flows|reviewed\b/i.test(message.replace(/reviewed work/, '')), message);
  check('workflow: the branch name is cleaned before it goes in the message', /tr -cd 'A-Za-z0-9\._\/-'/.test(job('merge')));
  // Nothing from the push (branch names, commit messages) is pasted into a shell line: it goes through env.
  const runLines = [];
  let inRun = false;
  let runIndent = 0;
  for (const line of lines) {
    const m = /^(\s*)(- )?run: \|\s*$/.exec(line);
    if (m) { inRun = true; runIndent = m[1].length; continue; }
    if (inRun && line.trim() && line.search(/\S/) <= runIndent) inRun = false;
    if (inRun) runLines.push(line);
    else if (/^\s*(- )?run: /.test(line)) runLines.push(line);
  }
  const pasted = runLines.filter((l) => l.includes('${{'));
  check('workflow: no ${{ }} inside a shell line', runLines.length > 10 && !pasted.length, pasted.join(' | '));
  // The app really runs (D-72), with main's copy of the check, so the branch it checks can't weaken it.
  check('workflow: the checks job takes the kit from main, never the branch', /fetch-depth: 0[\s\S]*git archive origin\/main launchwright \| tar -x -C "\$RUNNER_TEMP\/main"/.test(text));
  check('workflow: the app really runs, with main\'s copy, after the tests', /run: npm test[\s\S]*npx playwright install --with-deps chromium[\s\S]*run: node "\$RUNNER_TEMP\/main\/launchwright\/scripts\/app-runs\.mjs" --dir \./.test(text) && !/run: node "?\$GITHUB_WORKSPACE\/launchwright\/scripts\/app-runs/.test(text));
  check('workflow: one run at a time, none cancelled', /concurrency:\n\s+group: launchwright-auto-merge\n\s+cancel-in-progress: false/.test(text));
  check('workflow: it starts no Expo update and no deploy', !/eas (update|deploy|submit|build)|expo publish/i.test(text.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n')));
}

if (failures.length) {
  console.log(`${failures.length} of ${failures.length + passed} merge gate checks failed:`);
  for (const f of failures) console.log(`  ${f}`);
  process.exit(1);
}
console.log(`Merge gate test ok: ${passed} checks passed.`);
