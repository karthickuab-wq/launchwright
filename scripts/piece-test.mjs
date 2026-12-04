#!/usr/bin/env node
// Tests for piece.mjs, in scratch projects the kit sets up, each with a stand-in for GitHub (a bare
// repo on disk that the project is cloned from). It runs the project's own copy of the script, as a
// builder would. No network.
// Usage: node piece-test.mjs. Plain Node 20+, no packages. Needs git.

import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inPaths, planEntry } from './piece.mjs';
import { authRefused as sharedAuthRefused } from './status.mjs';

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
const scratch = mkdtempSync(join(tmpdir(), 'piece-test-'));
// Gone even if the test crashes: a kit project left in the temp folder changes what the guard's own test sees there.
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
const pages = join(scratch, 'tmp');
mkdirSync(pages);
// Finish leaves the status page to the coordinator in every version (piece.mjs, PAGE_NOTE): the
// Claude versions publish it, and a local version's coordinator rebuilds its file in launchwright-pages.
let LOCAL = null;
LOCAL = false;

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (root, rel, text) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};
const read = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const identity = (dir) => {
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'user.name', 'Test');
};

const PLAN = {
  approved: '2026-11-29',
  baseline: { finish: '2026-12-10', phases: [{ id: 'P1', name: 'Foundations', start: '2026-11-29', end: '2026-12-02' }] },
  pieces: [
    { id: 'P1.1', title: 'The app shell', phase: 'P1', role: 'builder', inputs: [], files: ['app/'] },
    { id: 'P1.2', title: 'The food the app keeps', phase: 'P1', role: 'builder', inputs: ['P1.1'], files: ['app/data/', 'app/notes.md'] },
    { id: 'P1.3', title: 'Shared helpers', phase: 'P1', role: 'builder', inputs: ['P1.2'], files: ['app/shared/'] },
  ],
  checkpoints: [{ id: 'C1', phase: 'P1', after: ['P1.2'], needsUser: [] }],
  userTasks: [],
};

let n = 0;
// A project set up by the kit and pushed to its stand-in GitHub, and a builder's copy of it, on a
// thread branch of its own, as a Project thread starts.
function project({ plan = PLAN, guard } = {}) {
  const dir = join(scratch, `p${++n}`);
  mkdirSync(dir);
  const origin = join(dir, 'origin.git');
  git(dir, 'init', '-q', '--bare', '-b', 'main', origin);
  const setup = join(dir, 'setup');
  git(dir, 'clone', '-q', origin, setup);
  identity(setup);
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'kit.mjs'), 'setup', setup, '--type', 'expo', '--name', 'Streak'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  put(setup, 'project/plan.json', `${JSON.stringify(plan, null, 2)}\n`);
  if (guard) put(setup, 'launchwright/guard/guard.json', `${JSON.stringify({ ...read(setup, 'launchwright/guard/guard.json'), ...guard }, null, 2)}\n`);
  git(setup, 'add', '-A');
  git(setup, 'commit', '-q', '-m', 'kit');
  git(setup, 'branch', '-M', 'main');
  git(setup, 'push', '-q', 'origin', 'main');
  const thread = join(dir, 'thread');
  git(dir, 'clone', '-q', origin, thread);
  identity(thread);
  git(thread, 'switch', '-q', '-c', 'claude/project-thread-1');
  return { origin, setup, thread };
}
// Another copy pushes a change, so the builder's copy is out of date (the build's lesson 27).
function pushFromElsewhere(p, rel, text, message) {
  git(p.setup, 'pull', '-q', '--rebase', 'origin', 'main');
  put(p.setup, rel, text);
  git(p.setup, 'add', '-A');
  git(p.setup, 'commit', '-q', '-m', message);
  git(p.setup, 'push', '-q', 'origin', 'main');
}
// Records a piece as done in the stand-in GitHub, as another builder's finish would.
function doneElsewhere(p, id) {
  pushFromElsewhere(p, `status/pieces/${id}.json`, `${JSON.stringify({ id, title: id, phase: 'P1', state: 'done', started: '2026-11-29T10:00:00Z', finished: '2026-11-29T11:00:00Z', summary: 'done', model: null, attempts: 1 })}\n`, `status: ${id} done`);
}
const piece = (p, ...args) => {
  const r = spawnSync(process.execPath, [join(p.thread, 'launchwright', 'scripts', 'piece.mjs'), ...args], { cwd: p.thread, encoding: 'utf8', env: { ...process.env, TMPDIR: pages } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const originHas = (p, rel) => {
  try {
    git(p.origin, 'cat-file', '-e', `main:${rel}`);
    return true;
  } catch {
    return false;
  }
};
const originJson = (p, rel) => JSON.parse(git(p.origin, 'show', `main:${rel}`));
const commit = (p, rel, text, message) => {
  put(p.thread, rel, text);
  git(p.thread, 'add', '-A');
  git(p.thread, 'commit', '-q', '-m', message);
};

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok   ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${String(e.message).split('\n').join('\n     ')}`);
  }
}

test('the kit puts piece.mjs beside the scripts it runs', () => {
  const p = project();
  for (const s of ['piece.mjs', 'status.mjs', 'check-refs.mjs', 'render-status.mjs']) assert.ok(existsSync(join(p.thread, 'launchwright', 'scripts', s)), s);
});

test('start syncs a stale copy, checks the handoff and records the start, in that order', () => {
  const p = project();
  doneElsewhere(p, 'P1.1');
  pushFromElsewhere(p, 'app/data/README.md', 'food\n', 'P1.1: the data folder');
  const r = piece(p, 'start', 'P1.2', '--model', 'top, medium');
  assert.equal(r.code, 0, r.out);
  const lines = r.out.split('\n');
  const at = (re) => lines.findIndex((l) => re.test(l));
  assert.ok(at(/^Sync: on main/) >= 0 && at(/^Sync:/) < at(/^Handoff check: P1\.1 done/) && at(/^Handoff/) < at(/Recorded and pushed: status: P1\.2 started/), r.out);
  assert.equal(git(p.thread, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
  const rec = originJson(p, 'status/pieces/P1.2.json');
  assert.deepEqual([rec.state, rec.title, rec.phase, rec.model, rec.attempts], ['running', 'The food the app keeps', 'P1', 'top, medium', 1]);
});

test('start stops at the handoff check when an input isn\'t done, and records nothing', () => {
  const p = project();
  const r = piece(p, 'start', 'P1.2');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Not starting P1\.2[\s\S]*P1\.1 hasn't started[\s\S]*Nothing was recorded/);
  assert.match(r.out, /^Sync: on main/m, 'the sync before it still ran');
  assert.equal(existsSync(join(p.thread, 'status', 'pieces', 'P1.2.json')), false);
  assert.equal(originHas(p, 'status/pieces/P1.2.json'), false);
});

test('start stops when an input is done but none of the paths the plan gives it is there or in the history', () => {
  const p = project();
  doneElsewhere(p, 'P1.1');
  doneElsewhere(p, 'P1.2');
  let r = piece(p, 'start', 'P1.3');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /P1\.2 is done, but none of its paths \(app\/data\/, app\/notes\.md\) is here or in the history/);
  assert.equal(originHas(p, 'status/pieces/P1.3.json'), false);
  // One of its paths made and then removed again still counts: the plan's paths are where it may work.
  pushFromElsewhere(p, 'app/notes.md', 'notes\n', 'P1.2: notes');
  git(p.setup, 'rm', '-q', 'app/notes.md');
  git(p.setup, 'commit', '-q', '-m', 'P1.2: notes moved');
  git(p.setup, 'push', '-q', 'origin', 'main');
  r = piece(p, 'start', 'P1.3');
  assert.equal(r.code, 0, r.out);
});

test('start stops at the sync when the copy has changes not in a commit', () => {
  const p = project();
  put(p.thread, 'app/half.txt', 'half done\n');
  const r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /changes that aren't in a commit/);
  assert.doesNotMatch(r.out, /Handoff check/);
  assert.equal(existsSync(join(p.thread, 'status', 'pieces', 'P1.1.json')), false);
});

test('a fix piece takes its piece\'s inputs, a checkpoint run takes its after list, anything else names them', () => {
  assert.deepEqual(planEntry(PLAN, 'P1.2.fix2').inputs, ['P1.1']);
  assert.deepEqual(planEntry(PLAN, 'C1.run').inputs, ['P1.2']);
  assert.equal(planEntry(PLAN, 'in.1'), null);
  const p = project();
  let r = piece(p, 'start', 'C1.run');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /P1\.2 hasn't started/);
  r = piece(p, 'start', 'in.1', '--title', 'Go-in review');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /no piece called in\.1[\s\S]*--inputs/);
  r = piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'none');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/pieces/in.1.json').title, 'Go-in review');
});

test('start refuses while the user has paused Launchwright, a piece that is already done, and a working branch that isn\'t a branch name', () => {
  let p = project();
  pushFromElsewhere(p, 'status/run.json', `${JSON.stringify({ mode: 'paused', since: '2026-11-29T10:00:00Z', note: 'Paused by you' })}\n`, 'status: mode paused');
  let r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /paused Launchwright/);
  p = project();
  doneElsewhere(p, 'P1.1');
  r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /already done[\s\S]*P1\.1\.fix1/);
  p = project({ guard: { workingBranch: 'bad..name' } });
  r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /isn't a branch name/);
  assert.equal(existsSync(join(p.thread, 'status', 'pieces', 'P1.1.json')), false);
});

test('a piece that builds a Later idea, and its fix piece, wait until version 1 is out and its idea is the one being built (version 1 first)', () => {
  const plan = { ...PLAN, pieces: [...PLAN.pieces, { id: 'L1.1', title: 'Share with friends', phase: 'P1', role: 'builder', inputs: [], files: ['app/share/'], later: 'Share with friends' }] };
  const p = project({ plan });
  for (const id of ['L1.1', 'L1.1.fix1']) {
    const r = piece(p, 'start', id);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, new RegExp(`Not starting ${id.replace(/\./g, '\\.')}: it builds an idea from the Later list, and version 1 comes first`));
    assert.equal(existsSync(join(p.thread, 'status', 'pieces', `${id}.json`)), false);
  }
  pushFromElsewhere(p, 'status/v1.json', `${JSON.stringify({ passed: '2026-12-04T20:00:00Z', checkpoint: 'C1', note: 'Sent to the App Store' })}\n`, 'status: version 1 is out (last checkpoint C1)');
  // Version 1 is out, but the idea isn't recorded as the one being built: refused.
  let r = piece(p, 'start', 'L1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Not starting L1\.1: it builds "Share with friends" from the Later list, and that isn't the idea being built \(it isn't recorded yet\)/);
  assert.doesNotMatch(r.out, /already-live/);
  const rec = (slug, idea, state) => pushFromElsewhere(p, `status/later/${slug}.json`, `${JSON.stringify({ id: slug, idea, from: 'you', state, added: '2026-12-05T09:00:00Z' })}\n`, `status: later (${slug})`);
  // Another idea is being built: still refused, so it's one idea at a time.
  rec('dark-theme', 'A dark theme', 'building');
  rec('share-with-friends', 'Share with friends', 'waiting');
  r = piece(p, 'start', 'L1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /that isn't the idea being built \(it's recorded as waiting\)/);
  assert.equal(existsSync(join(p.thread, 'status', 'pieces', 'L1.1.json')), false);
  rec('dark-theme', 'A dark theme', 'built');
  rec('share-with-friends', 'Share with friends', 'building');
  r = piece(p, 'start', 'L1.1');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/pieces/L1.1.json').state, 'running');
  // The revert piece that sets an idea aside, and the one that brings it back, aren't the idea's own
  // pieces: they start whatever the idea's record says, like any piece the plan doesn't list.
  rec('share-with-friends', 'Share with friends', 'waiting');
  for (const id of ['aside.1', 'unaside.1']) {
    r = piece(p, 'start', id, '--inputs', 'none', '--title', id);
    assert.equal(r.code, 0, r.out);
    assert.equal(originJson(p, `status/pieces/${id}.json`).state, 'running');
  }
});

test('a fix piece gets its piece\'s title, and --inputs a,b names its inputs', () => {
  const p = project();
  doneElsewhere(p, 'P1.1');
  pushFromElsewhere(p, 'app/data/README.md', 'food\n', 'P1.1: the data folder');
  let r = piece(p, 'start', 'P1.2.fix1');
  assert.equal(r.code, 0, r.out);
  const rec = originJson(p, 'status/pieces/P1.2.fix1.json');
  assert.deepEqual([rec.title, rec.phase], ['The food the app keeps (fix 1)', 'P1']);
  r = piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'P1.1,P1.2');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /P1\.2 hasn't started/);
  assert.doesNotMatch(r.out, /P1\.1 (hasn't|is still|isn't)/);
  doneElsewhere(p, 'P1.2');
  r = piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'P1.1,P1.2');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Handoff check: P1\.1, P1\.2 done/);
});

test('start stops when taking the latest clashes with this copy\'s own commit, and leaves the copy as it was', () => {
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  commit(p, 'app/clash.txt', 'mine\n', 'P1.1: mine');
  const mine = git(p.thread, 'rev-parse', 'HEAD');
  pushFromElsewhere(p, 'app/clash.txt', 'theirs\n', 'P0: theirs');
  const r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Couldn't bring main up to date[\s\S]*back as it was/);
  assert.equal(git(p.thread, 'rev-parse', 'HEAD'), mine);
  assert.equal(existsSync(join(p.thread, '.git', 'rebase-merge')) || existsSync(join(p.thread, '.git', 'rebase-apply')), false, 'no rebase left half done');
  assert.equal(git(p.thread, 'status', '--porcelain'), '');
  assert.equal(originHas(p, 'status/pieces/P1.1.json'), false);
});

test('piece.mjs reads GitHub turning a copy away with the status script\'s own check, the RPC line included', () => {
  const src = readFileSync(join(ROOT, 'scripts', 'piece.mjs'), 'utf8');
  assert.match(src, /import \{[^}]*\bauthRefused\b[^}]*\} from '\.\/status\.mjs'/);
  assert.doesNotMatch(src, /returned error: 40/, 'no pattern of its own');
  assert.ok(sharedAuthRefused('error: RPC failed; HTTP 403 curl 22 The requested URL returned error: 403\nfatal: the remote end hung up unexpectedly'));
  assert.ok(!sharedAuthRefused('error: could not apply 3f2a9c1... Show message when camera access denied'));
});

test('a clash on a commit whose subject says "access denied" is still a clash, never GitHub turning the copy away', () => {
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  commit(p, 'app/clash.txt', 'mine\n', 'P1.1: Show message when camera access denied');
  pushFromElsewhere(p, 'app/clash.txt', 'theirs\n', 'P0: theirs');
  const r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Couldn't bring main up to date[\s\S]*back as it was/);
  assert.doesNotMatch(r.out, /GitHub turned this copy away/);
});

test('finish runs the kit\'s check, records the finish and pushes, and leaves the page to the coordinator', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  const work = git(p.thread, 'rev-parse', '--short', 'HEAD');
  const r = piece(p, 'finish', 'P1.1', '--summary', 'The app shell opens every screen');
  assert.equal(r.code, 0, r.out);
  const lines = r.out.split('\n');
  const at = (re) => lines.findIndex((l) => re.test(l));
  assert.ok(at(new RegExp(`check passed on ${work}: References ok`)) >= 0, r.out);
  assert.ok(at(/check passed/) < at(/Recorded and pushed: status: P1\.1 done/) && at(/Recorded and pushed/) < at(/^Leave the status page alone/), r.out);
  assert.match(r.out, LOCAL ? /the coordinator rebuilds it once this round's reports are in/ : /the coordinator publishes it once this round's reports are in/);
  const head = git(p.thread, 'rev-parse', '--short', 'HEAD');
  assert.match(r.out, new RegExp(`Last commit: ${head} on main`));
  assert.equal(git(p.origin, 'rev-parse', '--short', 'main'), head);
  const rec = originJson(p, 'status/pieces/P1.1.json');
  assert.deepEqual([rec.state, rec.summary], ['done', 'The app shell opens every screen']);
  assert.ok(originHas(p, 'app/shell.txt'), 'the work went with it');
  // No helper writes the page, so helpers that finish together never publish it at once (D-42).
  assert.doesNotMatch(r.out, /Wrote the status page/);
  assert.equal(existsSync(join(p.thread, 'launchwright-pages')), false, 'no page in the project');
  assert.deepEqual(readdirSync(pages).filter((f) => /status\.html$/.test(f) || f === 'launchwright'), [], 'no page in the temporary folder');
});

test('the relay records the start and the page link before any piece, and publishes the records it owes at once', () => {
  // Pieces sync a copy and alert from it, so the link must be pushed before the first piece starts,
  // and a record the coordinator owes never waits in a piece's brief, where nothing publishes it (D-42).
  const relay = readFileSync(join(ROOT, 'skills', 'build-relay', 'SKILL.md'), 'utf8');
  const start = relay.split('\n').find((l) => /^3\. \*\*Record the start/.test(l));
  assert.match(start, /before any piece starts/, start);
  if (!LOCAL) assert.match(start, /page-link[\s\S]*reports the link/, start);
  assert.match(relay, /Start the first pieces\*\* at once \(section 3\), and never before step 3's records are in/);
  const owed = relay.split('\n').find((l) => /^\*\*The coordinator doesn't edit files\.\*\*/.test(l));
  assert.match(owed, /as soon as the record is owed[\s\S]*as soon as (it reports|they're in)[\s\S]*Never carry a record in a piece's brief/, owed);
});

test('finish stops when the kit\'s check fails, and records nothing until it passes', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  const agents = readFileSync(join(p.thread, 'AGENTS.md'), 'utf8');
  commit(p, 'AGENTS.md', `${agents}\nSee \`launchwright/skills/no-such-skill/SKILL.md\`.\n`, 'P1.1: a broken reference');
  let r = piece(p, 'finish', 'P1.1', '--summary', 'Done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /kit's check failed on [0-9a-f]+, so P1\.1 isn't marked finished[\s\S]*no-such-skill/);
  assert.doesNotMatch(r.out, /Recorded and pushed|Wrote the status page/);
  assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'running');
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
  commit(p, 'AGENTS.md', agents, 'P1.1: the reference fixed');
  r = piece(p, 'finish', 'P1.1', '--summary', 'Done');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
});

test('finish stops before the checks when a change isn\'t committed, or the piece never started', () => {
  const p = project();
  let r = piece(p, 'finish', 'P1.1', '--summary', 'Done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /no record of P1\.1 starting/);
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  put(p.thread, 'app/shell.txt', 'not committed\n');
  r = piece(p, 'finish', 'P1.1', '--summary', 'Done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /aren't in a commit yet[\s\S]*app\/shell\.txt/);
  assert.doesNotMatch(r.out, /kit's check/);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
  r = piece(p, 'finish', 'P1.1');
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /--summary/);
});

test('a later thread can finish a piece, but not with work left on a branch of its own', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  git(p.thread, 'push', '-q', 'origin', 'main');
  // A new thread, on its own branch with an old copy, as when a checkpoint run finishes after the user answers.
  const later = { ...p, thread: join(dirname(p.thread), 'later') };
  git(dirname(p.thread), 'clone', '-q', p.origin, later.thread);
  identity(later.thread);
  git(later.thread, 'reset', '-q', '--hard', 'HEAD~2');
  git(later.thread, 'switch', '-q', '-c', 'claude/project-thread-2');
  commit(later, 'app/stray.txt', 'stray\n', 'stray work');
  let r = piece(later, 'finish', 'P1.1', '--summary', 'The app shell works');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /holds commits that aren't on main/);
  git(later.thread, 'reset', '-q', '--hard', 'HEAD~1');
  r = piece(later, 'finish', 'P1.1', '--summary', 'The app shell works');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^Sync: on main/m);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(originHas(p, 'app/stray.txt'), false);
});

test('finish waits for a go-in review\'s marker commit to be pushed on its own first', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'none').code, 0);
  git(p.thread, 'commit', '-q', '--allow-empty', '-m', 'in.1: reviewed, ready to go in [reviewed]');
  let r = piece(p, 'finish', 'in.1', '--summary', 'Everything passed');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /marker, and it isn't pushed yet/);
  assert.equal(originJson(p, 'status/pieces/in.1.json').state, 'running');
  git(p.thread, 'push', '-q', 'origin', 'main');
  r = piece(p, 'finish', 'in.1', '--summary', 'Everything passed');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/pieces/in.1.json').state, 'done');
});

// The stand-in GitHub turns every push away, as a dropped connection or a full queue would.
const refusePushes = (p, on) => {
  const hook = join(p.origin, 'hooks', 'pre-receive');
  if (on) {
    writeFileSync(hook, '#!/bin/sh\necho "turned away" >&2\nexit 1\n');
    chmodSync(hook, 0o755);
  } else rmSync(hook, { force: true });
};

test('a finish whose push was turned away is pushed by running finish again', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  refusePushes(p, true);
  let r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /turned away three times/);
  assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
  refusePushes(p, false);
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /kit's check passed[\s\S]*Recorded and pushed: status: P1\.1 done/);
  assert.match(r.out, /^Leave the status page alone/m);
  const head = git(p.thread, 'rev-parse', '--short', 'HEAD');
  assert.match(r.out, new RegExp(`Last commit: ${head} on main`));
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  assert.ok(originHas(p, 'app/shell.txt'));
  // Once pushed, another run only says so.
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /already recorded as finished and pushed[\s\S]*Leave the status page alone[\s\S]*Last commit/);
});

test('a start whose push was turned away is pushed by running start again, as one try', () => {
  const p = project();
  refusePushes(p, true);
  let r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.equal(originHas(p, 'status/pieces/P1.1.json'), false);
  refusePushes(p, false);
  r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /already recorded here/);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').attempts, 1);
});

test('sync alone brings a records-only thread onto the working branch, so its record reaches it', () => {
  const p = project();
  pushFromElsewhere(p, 'app/newer.txt', 'newer\n', 'P1.1: newer');
  const r = piece(p, 'sync');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^Sync: on main, up to date with GitHub/m);
  assert.equal(git(p.thread, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
  assert.ok(existsSync(join(p.thread, 'app', 'newer.txt')));
  const s = spawnSync(process.execPath, [join(p.thread, 'launchwright', 'scripts', 'status.mjs'), 'mode', 'running', '--note', 'Resumed'], { cwd: p.thread, encoding: 'utf8' });
  assert.equal(s.status, 0, s.stderr);
  assert.equal(originJson(p, 'status/run.json').note, 'Resumed');
  assert.equal(originHas(p, 'app/newer.txt'), true, 'nothing older was pushed over it');
});

test('with no working branch, pieces run on the copy as it is, and nothing is pushed', () => {
  const p = project({ guard: { workingBranch: null } });
  const before = git(p.origin, 'rev-parse', 'main');
  let r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^Sync: skipped/m);
  assert.match(r.out, /Recorded, not pushed \(only the user pushes here\): status: P1\.1 started/);
  // The coordinator's copy can't see records that aren't pushed, so in a Claude version this one
  // piece publishes the page, right after its start and owed records, and again at its finish (D-42).
  const solo = /^There's no working branch, so only this copy holds the records and you own the status page[\s\S]*if no link is recorded yet, publish it and record the link with page-link first; publish after any "Before your piece, record" lines, and again before your turn ends, whatever happens\.$/m;
  if (LOCAL) assert.doesNotMatch(r.out, /no working branch, so only this copy/);
  else assert.match(r.out, solo);
  assert.equal(git(p.thread, 'rev-parse', '--abbrev-ref', 'HEAD'), 'claude/project-thread-1');
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Recorded, not pushed[\s\S]*only the user pushes here, so say so in your report[\s\S]*Last commit: [0-9a-f]+ on claude\/project-thread-1/);
  assert.match(r.out, LOCAL ? /^Leave the status page alone/m : solo);
  assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(git(p.origin, 'rev-parse', 'main'), before, 'nothing reached GitHub');
  assert.match(piece(p, 'sync').out, /^Sync: skipped/m);
  // Held by the user's pause, the next piece still runs the records that resume the build, and owns the page.
  commit(p, 'status/run.json', `${JSON.stringify({ mode: 'paused', since: '2026-11-29T10:00:00Z', note: 'Paused by you' })}\n`, 'status: mode paused');
  r = piece(p, 'start', 'P1.2');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /^Sync: skipped[\s\S]*paused Launchwright/m);
  if (LOCAL) assert.doesNotMatch(r.out, /no working branch, so only this copy/);
  else assert.match(r.out, solo);
});

test('with no GitHub copy, start and finish work on this copy alone', () => {
  const dir = join(scratch, `p${++n}`);
  mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  identity(dir);
  const k = spawnSync(process.execPath, [join(ROOT, 'scripts', 'kit.mjs'), 'setup', dir, '--type', 'expo', '--name', 'Streak'], { encoding: 'utf8' });
  assert.equal(k.status, 0, k.stderr);
  put(dir, 'project/plan.json', `${JSON.stringify(PLAN, null, 2)}\n`);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'kit');
  const p = { thread: dir };
  let r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^Sync: on main\. There's no GitHub copy/m);
  assert.match(r.out, /Recorded \(no remote to push to\): status: P1\.1 started/);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.equal(read(dir, 'status/pieces/P1.1.json').state, 'done');
});

test('finish says plainly when the copy isn\'t on a branch, or GitHub can\'t be reached', () => {
  let p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  git(p.thread, 'switch', '-q', '--detach');
  let r = piece(p, 'finish', 'P1.1', '--summary', 'Done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /isn't on a branch/);
  p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  git(p.thread, 'switch', '-q', '-c', 'claude/project-thread-2');
  rmSync(p.origin, { recursive: true, force: true });
  r = piece(p, 'finish', 'P1.1', '--summary', 'Done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /Couldn't get the latest of main from GitHub/);
  assert.doesNotMatch(r.out, /holds commits/);
});

// A stand-in GitHub that turns every request away with 403, as GitHub does once Claude's access to the
// repository has ended, in a process of its own (the pieces run synchronously here).
const refusing = await (async () => {
  const code = "const s=require('http').createServer((q,r)=>{r.statusCode=403;r.end('Forbidden')});s.listen(0,'127.0.0.1',()=>console.log(s.address().port))";
  const child = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
  process.on('exit', () => child.kill());
  const port = await new Promise((res, rej) => {
    child.stdout.once('data', (d) => res(Number(String(d).trim())));
    child.once('error', rej);
  });
  // Nothing more is read from it, so it never keeps this test running once the tests are done.
  child.stdout.destroy();
  child.unref();
  return `http://127.0.0.1:${port}/owner/streak.git`;
})();
for (const k of ['NO_PROXY', 'no_proxy']) process.env[k] = [process.env[k], '127.0.0.1'].filter(Boolean).join(',');
process.env.GIT_TERMINAL_PROMPT = '0';

test('GitHub turning the copy away for its access stops start and finish in plain words, never as a clash', () => {
  // At the start's sync: nothing recorded, and it doesn't say to try again.
  let p = project();
  git(p.thread, 'remote', 'set-url', 'origin', refusing);
  let r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 4, r.out);
  assert.match(r.out, /GitHub turned this copy away: Claude's access to owner\/streak has ended or changed\. Nothing was recorded/);
  assert.doesNotMatch(r.out, /Couldn't get the latest|clash|Try once more/);
  assert.equal(existsSync(join(p.thread, 'status', 'pieces', 'P1.1.json')), false);
  // At the finish's push: the finish is committed here, not pushed, and no rebase is left half done.
  p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  git(p.thread, 'remote', 'set-url', 'origin', refusing);
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 4, r.out);
  assert.match(r.out, /Claude's access to owner\/streak has ended or changed\. Nothing is lost: the status change is committed here, not pushed/);
  assert.doesNotMatch(r.out, /clash|Newer commits/);
  assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(git(p.thread, 'status', '--porcelain'), '');
  assert.equal(existsSync(join(p.thread, '.git', 'rebase-merge')), false);
  // Once access is back, finish again pushes what was recorded.
  git(p.thread, 'remote', 'set-url', 'origin', p.origin);
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
});

test(LOCAL ? 'in a shared folder, other helpers\' edits are left alone, and only the piece\'s own files count' : 'a change outside the piece\'s files stops start and finish too, since nothing else works in this copy', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  put(p.thread, 'project/notes-from-another-helper.md', 'half written\n');
  let r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.equal(readFileSync(join(p.thread, 'project/notes-from-another-helper.md'), 'utf8'), 'half written\n', 'their edit is untouched');
    r = piece(p, 'start', 'P1.2', '--inputs', 'none');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Other helpers' changes are in this folder/);
    put(p.thread, 'app/data/half.txt', 'half\n');
    r = piece(p, 'finish', 'P1.2', '--summary', 'Data');
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /app\/data\/half\.txt[\s\S]*Commit yours; leave the rest alone and report them/);
    assert.doesNotMatch(r.out, /notes-from-another-helper/);
  } else {
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /notes-from-another-helper\.md[\s\S]*Commit yours; leave the rest alone and report them/);
  }
});

test('a change not in a commit counts even when it is the first in git\'s list, or its name is one letter', () => {
  // git starts each entry with two status letters, either of which may be a space: " M app/data/food.js".
  let p = project();
  doneElsewhere(p, 'P1.1');
  pushFromElsewhere(p, 'app/data/README.md', 'food\n', 'P1.1: the data folder');
  assert.equal(piece(p, 'start', 'P1.2').code, 0);
  commit(p, 'app/data/food.js', 'export const food = [];\n', 'P1.2: the food');
  put(p.thread, 'app/data/food.js', 'export const food = ["half"];\n');
  let r = piece(p, 'finish', 'P1.2', '--summary', 'Data');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /report names:\n  app\/data\/food\.js\n/);
  assert.equal(originJson(p, 'status/pieces/P1.2.json').state, 'running');
  p = project();
  assert.equal(piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'none', '--files', 'x').code, 0);
  commit(p, 'x', 'one\n', 'in.1: x');
  put(p.thread, 'x', 'two\n');
  r = piece(p, 'finish', 'in.1', '--summary', 'Done', '--files', 'x');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /report names:\n  x\n/);
  r = piece(p, 'start', 'in.2', '--inputs', 'none', '--files', 'x');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /changes that aren't in a commit[\s\S]*\n  x\n/);
  assert.equal(piece(p, 'start', 'in.2', '--inputs', 'none', '--files').code, 2);
});

test('finish run again on a finished piece stops when commits came after its record, pushed or not', () => {
  let p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'The shell works').code, 0);
  const pushed = git(p.origin, 'rev-parse', 'main');
  commit(p, 'app/later.txt', 'never checked\n', 'later work');
  let r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /already finished, and this copy has 1 newer commit since[\s\S]*P1\.1\.fix1/);
  assert.doesNotMatch(r.out, /Last commit/);
  assert.equal(git(p.origin, 'rev-parse', 'main'), pushed, 'nothing went up');
  // The same when the finish itself never reached GitHub.
  p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'The shell works').code, 1);
  refusePushes(p, false);
  commit(p, 'app/later.txt', 'never checked\n', 'later work');
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /P1\.1\.fix1/);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
  assert.equal(originHas(p, 'app/later.txt'), false);
});

test('a checkpoint run\'s own files are its checkpoint folder and the lessons', () => {
  assert.deepEqual(planEntry(PLAN, 'C1.run').files, ['project/checkpoints/C1/', 'project/lessons.md']);
  const p = project();
  doneElsewhere(p, 'P1.1');
  doneElsewhere(p, 'P1.2');
  pushFromElsewhere(p, 'app/data/README.md', 'food\n', 'P1.2: the data folder');
  assert.equal(piece(p, 'start', 'C1.run', '--title', 'Checkpoint C1').code, 0);
  put(p.thread, 'project/checkpoints/C1/feedback.md', 'The list is empty\n');
  const r = piece(p, 'finish', 'C1.run', '--summary', 'The user tried it');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /report names:\n  project\/checkpoints\/C1\/feedback\.md\n/);
  // An app fix it made in the design review counts too once --files names it, with the plan's files kept.
  git(p.thread, 'add', '-A');
  git(p.thread, 'commit', '-q', '-m', 'C1.run: feedback');
  commit(p, 'app/data/list.js', 'export const list = [];\n', 'C1.run: the empty list');
  put(p.thread, 'app/data/list.js', 'export const list = ["fixed"];\n');
  put(p.thread, 'project/lessons.md', 'C1: half written\n');
  const f = piece(p, 'finish', 'C1.run', '--summary', 'The user tried it', '--files', 'app/data/list.js');
  assert.equal(f.code, 1, f.out);
  assert.match(f.out, /app\/data\/list\.js/);
  assert.match(f.out, /project\/lessons\.md/);
});

test(LOCAL ? 'in a shared folder, a piece the plan doesn\'t list names its own files with --files' : '--files changes nothing where one helper works in the copy', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'none', '--files', 'app/shared/').code, 0);
  commit(p, 'app/shared/check.txt', 'checked\n', 'in.1: checked');
  put(p.thread, 'project/notes-from-another-helper.md', 'half written\n');
  let r = piece(p, 'finish', 'in.1', '--summary', 'Everything passed');
  assert.equal(r.code, 1, r.out, 'without --files, every change counts as its own');
  assert.match(r.out, /notes-from-another-helper\.md/);
  r = piece(p, 'finish', 'in.1', '--summary', 'Everything passed', '--files', 'app/shared/');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.equal(originJson(p, 'status/pieces/in.1.json').state, 'done');
  } else {
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /notes-from-another-helper\.md/);
  }
});

// git with no editor, for a hand rebase or merge in a test.
const gitHand = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_EDITOR: 'true' } });
const tryGit = (cwd, ...a) => {
  try {
    gitHand(cwd, ...a);
    return true;
  } catch {
    return false;
  }
};
// A piece whose finish clashes with a newer commit on GitHub at the push, after its check passed.
function clashAtFinish() {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/clash.txt', 'mine\n', 'P1.1: mine');
  pushFromElsewhere(p, 'app/clash.txt', 'theirs\n', 'P0: theirs');
  const r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /clash with this copy's own[\s\S]*git pull --rebase origin main[\s\S]*git rebase --continue \(not a merge\), then run piece finish P1\.1 again/);
  assert.doesNotMatch(r.out, /merge by hand/);
  assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
  return p;
}

test('after a clash at the finish\'s push, a hand rebase and finish again runs the kit\'s check, then pushes', () => {
  const p = clashAtFinish();
  assert.equal(tryGit(p.thread, 'pull', '-q', '--rebase', 'origin', 'main'), false, 'the clash is real');
  put(p.thread, 'app/clash.txt', 'mine and theirs\n');
  gitHand(p.thread, 'add', 'app/clash.txt');
  gitHand(p.thread, 'rebase', '--continue');
  const r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  const lines = r.out.split('\n');
  const at = (re) => lines.findIndex((l) => re.test(l));
  assert.ok(at(/kit's check passed on/) >= 0 && at(/kit's check passed/) < at(/Recorded and pushed: status: P1\.1 done/), r.out);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(git(p.origin, 'show', 'main:app/clash.txt'), 'mine and theirs');
});

test('after a clash, a hand merge works too, and a resolution that breaks the kit\'s check isn\'t pushed', () => {
  let p = clashAtFinish();
  assert.equal(tryGit(p.thread, 'pull', '-q', '--no-rebase', 'origin', 'main'), false, 'the clash is real');
  put(p.thread, 'app/clash.txt', 'mine and theirs\n');
  gitHand(p.thread, 'add', 'app/clash.txt');
  gitHand(p.thread, 'commit', '-q', '--no-edit');
  let r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /kit's check passed[\s\S]*Recorded and pushed: status: P1\.1 done/);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  // The clash settled with a broken reference: the check runs again and stops it.
  p = clashAtFinish();
  assert.equal(tryGit(p.thread, 'pull', '-q', '--rebase', 'origin', 'main'), false);
  put(p.thread, 'app/clash.txt', 'mine and theirs\n');
  const agents = readFileSync(join(p.thread, 'AGENTS.md'), 'utf8');
  put(p.thread, 'AGENTS.md', `${agents}\nSee \`launchwright/skills/no-such-skill/SKILL.md\`.\n`);
  gitHand(p.thread, 'add', 'app/clash.txt', 'AGENTS.md');
  gitHand(p.thread, 'rebase', '--continue');
  r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /kit's check failed on [0-9a-f]+, so P1\.1's finish recorded here isn't pushed[\s\S]*no-such-skill/);
  assert.doesNotMatch(r.out, /Recorded and pushed|Last commit/);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
});

test('a push turned away while other changes sit uncommitted here says so, and leaves them alone', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  pushFromElsewhere(p, 'app/newer.txt', 'newer\n', 'P1.3: newer');
  const theirs = `${readFileSync(join(p.thread, 'AGENTS.md'), 'utf8')}\nAnother helper's half-written line.\n`;
  put(p.thread, 'AGENTS.md', theirs);
  const expect = (r, again) => {
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, new RegExp(`committed here, not pushed: GitHub has newer commits on main, and changes in this folder that aren't in a commit[\\s\\S]*If they're yours, commit them; leave other helpers' alone\\. Then ${again}\\.`));
    assert.doesNotMatch(r.out, /clash|merge by hand/);
    assert.equal(readFileSync(join(p.thread, 'AGENTS.md'), 'utf8'), theirs, 'their edit is untouched');
  };
  if (LOCAL) {
    // In a shared folder the finish goes ahead with another helper's edit in the folder.
    expect(piece(p, 'finish', 'P1.1', '--summary', 'The shell works'), 'run piece finish P1\\.1 again');
    assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'done');
    assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
  }
  // The status script alone, the same.
  const s = spawnSync(process.execPath, [join(p.thread, 'launchwright', 'scripts', 'status.mjs'), 'mode', 'running', '--note', 'Resumed'], { cwd: p.thread, encoding: 'utf8' });
  expect({ code: s.status, out: `${s.stdout}${s.stderr}` }, 'run the same status command again');
  assert.equal(originHas(p, 'status/run.json') && originJson(p, 'status/run.json').note === 'Resumed', false);
});

test('--files takes . as the whole folder, drops a leading / or ./, and refuses a path outside the project', () => {
  assert.equal(inPaths('app/x.js', ['.']), true);
  assert.equal(inPaths('README.md', ['./']), true);
  assert.equal(inPaths('app/x.js', ['/app/']), true);
  assert.equal(inPaths('app/x.js', ['./app']), true);
  assert.equal(inPaths('project/x.md', ['/app/']), false);
  const p = project();
  let r = piece(p, 'start', 'in.1', '--inputs', 'none', '--files', '../elsewhere');
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /--files takes paths inside the project; \.\.\/elsewhere isn't/);
  r = piece(p, 'start', 'in.1', '--inputs', 'none', '--files', join(dirname(p.thread), 'setup'));
  assert.equal(r.code, 2, r.out);
  assert.equal(piece(p, 'start', 'in.1', '--title', 'Go-in review', '--inputs', 'none', '--files', '.').code, 0);
  commit(p, 'app/shared/check.txt', 'checked\n', 'in.1: checked');
  put(p.thread, 'project/notes.md', 'not committed\n');
  for (const files of ['.', '/project', join(p.thread, 'project')]) {
    r = piece(p, 'finish', 'in.1', '--summary', 'Everything passed', '--files', files);
    assert.equal(r.code, 1, `${files}: ${r.out}`);
    assert.match(r.out, /report names:\n  project\/notes\.md\n/, files);
  }
});

// The status script writing a record whose commit then fails, as on another helper's lock or a hook.
const recordNotCommitted = (p, ...args) => {
  const s = spawnSync(process.execPath, [join(p.thread, 'launchwright', 'scripts', 'status.mjs'), ...args, '--no-push'], { cwd: p.thread, encoding: 'utf8' });
  assert.equal(s.status, 0, s.stderr);
};

test('a finish whose record never got into a commit is checked and recorded again on the next run', () => {
  const p = project();
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/shell.txt', 'the shell\n', 'P1.1: the shell');
  recordNotCommitted(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(read(p.thread, 'status/pieces/P1.1.json').state, 'done');
  const r = piece(p, 'finish', 'P1.1', '--summary', 'The shell works');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /record here never got into a commit[\s\S]*kit's check passed[\s\S]*Recorded and pushed: status: P1\.1 done/);
  assert.doesNotMatch(r.out, /already recorded|fix piece/);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  assert.equal(git(p.thread, 'status', '--porcelain', '--', 'status/pieces/P1.1.json'), '');
});

test('a start whose record never got into a commit runs the handoff check and records it once', () => {
  let p = project();
  recordNotCommitted(p, 'start', 'P1.2', '--title', 'The food the app keeps');
  let r = piece(p, 'start', 'P1.2');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /record here never got into a commit[\s\S]*Not starting P1\.2[\s\S]*P1\.1 hasn't started/);
  assert.doesNotMatch(r.out, /Recorded and pushed/);
  assert.equal(existsSync(join(p.thread, 'status', 'pieces', 'P1.2.json')), false, 'the stray record is gone');
  assert.equal(originHas(p, 'status/pieces/P1.2.json'), false);
  p = project();
  doneElsewhere(p, 'P1.1');
  pushFromElsewhere(p, 'app/data/README.md', 'food\n', 'P1.1: the data folder');
  git(p.thread, 'switch', '-q', 'main');
  git(p.thread, 'pull', '-q', 'origin', 'main');
  recordNotCommitted(p, 'start', 'P1.2', '--title', 'The food the app keeps');
  r = piece(p, 'start', 'P1.2');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /never got into a commit[\s\S]*Handoff check: P1\.1 done[\s\S]*Recorded and pushed: status: P1\.2 started/);
  assert.equal(originJson(p, 'status/pieces/P1.2.json').attempts, 1, 'one try, not two');
});

const statusRun = (p, ...args) => {
  const s = spawnSync(process.execPath, [join(p.thread, 'launchwright', 'scripts', 'status.mjs'), ...args], { cwd: p.thread, encoding: 'utf8' });
  return { code: s.status, out: `${s.stdout}${s.stderr}` };
};

test('a start stopped by the pause, then the owed resume record, then the start again, goes ahead', () => {
  // The brief's own start line and the builder agent carry the exception, since a thread reads those.
  const brief = readFileSync(join(ROOT, 'skills', 'build-relay', 'brief.md'), 'utf8').split('\n');
  const startNote = brief[brief.findIndex((l) => l.startsWith('Start with:')) + 1];
  assert.match(startNote, /"Sync:"[\s\S]*"Before your piece, record"[\s\S]*start line once more/, startNote);
  const builder = join(ROOT, 'agents', 'builder.md');
  if (existsSync(builder)) assert.match(readFileSync(builder, 'utf8'), /printed a line starting "Sync:"[\s\S]*"Before your piece, record"[\s\S]*start once more/);
  // So do the other places that say what a stopped start means: the project's rules, twice, and the checkpoint's start.
  const said = [
    ...readFileSync(join(ROOT, 'templates', 'project', 'AGENTS.md'), 'utf8').split('\n').filter((l) => /piece starts and finishes with one command|records nothing: report what it said/.test(l)),
    readFileSync(join(ROOT, 'skills', 'checkpoint', 'SKILL.md'), 'utf8').split('\n').find((l) => /records the start with the checkpoint's phase/.test(l)),
  ];
  assert.equal(said.length, 3, said.join('\n'));
  for (const l of said) assert.match(l, /"Sync:"[^\n]*"Before your piece, record"[^\n]*start once more/, l);
  const p = project();
  pushFromElsewhere(p, 'status/run.json', `${JSON.stringify({ mode: 'paused', since: '2026-11-29T10:00:00Z', note: 'Paused by you' })}\n`, 'status: mode paused');
  let r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /^Sync: on main[\s\S]*paused Launchwright/m);
  r = statusRun(p, 'mode', 'running', '--note', 'Resumed by you');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/run.json').note, 'Resumed by you');
  r = piece(p, 'start', 'P1.1');
  assert.equal(r.code, 0, r.out);
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'running');
});

test('a checkpoint answer whose push meets newer commits and its own uncommitted feedback says to commit it, then goes in', () => {
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  commit(p, 'project/checkpoints/C1/feedback.md', '# Feedback\n', 'C1: folder');
  assert.equal(statusRun(p, 'ask', 'C1', '--level', 'fyi', '--text', 'Try the test version').code, 0);
  assert.equal(piece(p, 'sync').code, 0);
  put(p.thread, 'project/checkpoints/C1/feedback.md', '# Feedback\n- the button is too small\n');
  pushFromElsewhere(p, 'app/other.txt', 'x\n', 'P2.1: another piece keeps going');
  let r = statusRun(p, 'answered', 'C1', '--note', 'button too small');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /If they're yours, commit them; leave other helpers' alone\. Then run the same status command again\./);
  commit(p, 'project/checkpoints/C1/feedback.md', '# Feedback\n- the button is too small\n', 'C1: feedback');
  r = statusRun(p, 'answered', 'C1', '--note', 'button too small');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Recorded and pushed/);
  assert.equal(originHas(p, 'project/checkpoints/C1/feedback.md') && git(p.origin, 'show', 'main:project/checkpoints/C1/feedback.md').includes('too small'), true);
  assert.equal(git(p.origin, 'log', '-1', '--format=%s', 'main').startsWith('status:'), true);
  // The checkpoint skill commits feedback.md before it records the answer.
  assert.match(readFileSync(join(ROOT, 'skills', 'checkpoint', 'SKILL.md'), 'utf8'), /Commit feedback\.md, then record answered C1/);
});

test('in a shared folder, another helper\'s commit after a turned-away finish doesn\'t count as this piece\'s new work', () => {
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  assert.equal(piece(p, 'start', 'P1.3', '--inputs', 'none').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'A done').code, 1);
  commit(p, 'project/notes-b.md', 'b\n', 'helper B: notes, not pushed yet');
  refusePushes(p, false);
  let r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /kit's check passed[\s\S]*Recorded and pushed: status: P1\.1 done/);
    assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  } else {
    // One helper to a copy: any commit after the finish is this piece's own, unchecked.
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /P1\.1\.fix1/);
  }
  // A later commit to the piece's own files still counts, in both versions.
  commit(p, 'app/late.txt', 'late\n', 'P1.1: late');
  r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /newer commit[\s\S]*P1\.1\.fix1/);
});

test('in a shared folder, a commit of a piece whose files sit inside this one\'s doesn\'t stop its finish again', () => {
  // P1.1 owns app/, and P1.2 owns app/data/ inside it.
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'A done').code, 1);
  refusePushes(p, false);
  // P1.2 starts, and its push takes P1.1's record up with it; then it commits without pushing.
  assert.equal(piece(p, 'start', 'P1.2').code, 0, 'P1.2 starts');
  assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  commit(p, 'app/data/x.txt', 'x\n', 'P1.2: x');
  let r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /kit's check passed[\s\S]*already recorded as finished and pushed/);
    assert.equal(originHas(p, 'app/data/x.txt'), false, 'P1.2\'s commit is P1.2\'s to push');
  } else {
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /P1\.1\.fix1/);
  }
  commit(p, 'app/late.txt', 'late\n', 'P1.1: late');
  r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /newer commit[\s\S]*P1\.1\.fix1/);
});

test('a reviewer\'s late commit in a done piece\'s folder still stops its finish again', () => {
  // P1.R reviews and fixes across app/, including P1.2's app/data/, which is done.
  const plan = { ...PLAN, pieces: [...PLAN.pieces, { id: 'P1.R', title: 'Phase 1 review', phase: 'P1', role: 'reviewer', inputs: ['P1.2'], files: ['app/'] }] };
  const p = project({ plan });
  doneElsewhere(p, 'P1.1');
  doneElsewhere(p, 'P1.2');
  pushFromElsewhere(p, 'app/data/README.md', 'food\n', 'P1.2: the data folder');
  git(p.thread, 'switch', '-q', 'main');
  git(p.thread, 'pull', '-q', 'origin', 'main');
  assert.equal(piece(p, 'start', 'P1.R').code, 0);
  commit(p, 'app/data/fix.txt', 'fixed\n', 'P1.R: a fix in the data folder');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.R', '--summary', 'Reviewed').code, 1);
  refusePushes(p, false);
  commit(p, 'app/data/late.txt', 'never checked\n', 'P1.R: late');
  const r = piece(p, 'finish', 'P1.R', '--summary', 'Reviewed');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /newer commit[\s\S]*P1\.R\.fix1/);
  assert.equal(originHas(p, 'app/data/late.txt'), false);
  assert.equal(originJson(p, 'status/pieces/P1.R.json').state, 'running');
});

test('in a shared folder, a nested piece\'s work that its own finish checked doesn\'t count against the outer piece\'s rerun', () => {
  // P1.1 owns app/, and P1.3 owns app/shared/ inside it. Both finish while GitHub turns pushes away.
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  assert.equal(piece(p, 'start', 'P1.3', '--inputs', 'none').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'A done').code, 1);
  commit(p, 'app/shared/s.txt', 's\n', 'P1.3: s');
  assert.equal(piece(p, 'finish', 'P1.3', '--summary', 'Shared done').code, 1);
  refusePushes(p, false);
  let r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /kit's check passed[\s\S]*Recorded and pushed: status: P1\.1 done/);
    assert.equal(originJson(p, 'status/pieces/P1.1.json').state, 'done');
  } else {
    // One helper to a copy: any commit after the finish is this piece's own, unchecked.
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /P1\.1\.fix1/);
  }
  // A commit in app/shared/ after P1.3's own finish wasn't checked by anyone: it still counts.
  commit(p, 'app/shared/late.txt', 'late\n', 'late, after both finishes');
  r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /newer commit[\s\S]*P1\.1\.fix1/);
});

test('in a shared folder, pieces nested two deep that each finished don\'t count against the outer piece\'s rerun', () => {
  // P1.1 owns app/, P1.2 app/data/, and P1.4 app/data/cache/. All three finish while pushes are turned away.
  const plan = { ...PLAN, pieces: [...PLAN.pieces, { id: 'P1.4', title: 'The cache', phase: 'P1', role: 'builder', inputs: [], files: ['app/data/cache/'] }] };
  const p = project({ plan });
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  assert.equal(piece(p, 'start', 'P1.2', '--inputs', 'none').code, 0);
  assert.equal(piece(p, 'start', 'P1.4').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'A done').code, 1);
  commit(p, 'app/data/d.txt', 'd\n', 'P1.2: d');
  assert.equal(piece(p, 'finish', 'P1.2', '--summary', 'Data done').code, 1);
  commit(p, 'app/data/cache/c.txt', 'c\n', 'P1.4: c');
  assert.equal(piece(p, 'finish', 'P1.4', '--summary', 'Cache done').code, 1);
  refusePushes(p, false);
  let r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Recorded and pushed: status: P1\.1 done/);
  } else {
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /P1\.1\.fix1/);
  }
  // A commit in the inner folder after both its own finishes counts.
  commit(p, 'app/data/cache/late.txt', 'late\n', 'late, after every finish');
  r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /newer commit[\s\S]*P1\.1\.fix1/);
});

test('in a shared folder, a nested piece whose finish record never got into a commit still counts as running', () => {
  // P1.3 (app/shared/) wrote its finish, but the commit failed: its work isn't checked or recorded yet.
  const p = project();
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  assert.equal(piece(p, 'start', 'P1.3', '--inputs', 'none').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'A done').code, 1);
  refusePushes(p, false);
  commit(p, 'app/shared/s.txt', 's\n', 'P1.3: s');
  recordNotCommitted(p, 'finish', 'P1.3', '--summary', 'Shared done');
  assert.equal(read(p.thread, 'status/pieces/P1.3.json').state, 'done');
  const r = piece(p, 'finish', 'P1.1', '--summary', 'A done');
  if (LOCAL) {
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Recorded and pushed: status: P1\.1 done/);
    assert.equal(read(p.thread, 'status/pieces/P1.3.json').state, 'done', 'P1.3\'s record is left alone');
  } else {
    // One helper to a copy: the stray record is part of this copy's own uncommitted changes.
    assert.equal(r.code, 1, r.out);
  }
});

test('in a shared folder, a running nested piece\'s uncommitted files are left alone by the outer piece\'s finish, its rerun and a fix\'s start', () => {
  // P1.1 owns app/; P1.2 runs in app/data/ with a file it hasn't committed yet.
  const leftAlone = (p, r) => {
    if (LOCAL) {
      assert.equal(r.code, 0, r.out);
      assert.doesNotMatch(r.out, /wip\.txt/);
      assert.equal(readFileSync(join(p.thread, 'app/data/wip.txt'), 'utf8'), 'half done\n', 'their file is untouched');
      assert.match(git(p.thread, 'status', '--porcelain', '--', 'app/data/wip.txt'), /^\?\? /, 'and not committed');
      assert.equal(originHas(p, 'app/data/wip.txt'), false, 'and not pushed');
    } else {
      // One helper to a copy: an uncommitted file is this piece's own.
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /app\/data\/wip\.txt[\s\S]*Commit yours/);
    }
  };
  // The first finish.
  let p = project();
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  assert.equal(piece(p, 'start', 'P1.2', '--inputs', 'none').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  put(p.thread, 'app/data/wip.txt', 'half done\n');
  leftAlone(p, piece(p, 'finish', 'P1.1', '--summary', 'A done'));
  // A rerun after a turned-away push.
  p = project();
  git(p.thread, 'switch', '-q', 'main');
  assert.equal(piece(p, 'start', 'P1.1').code, 0);
  commit(p, 'app/a.txt', 'a\n', 'P1.1: a');
  refusePushes(p, true);
  assert.equal(piece(p, 'finish', 'P1.1', '--summary', 'A done').code, 1);
  refusePushes(p, false);
  assert.equal(piece(p, 'start', 'P1.2').code, 0);
  put(p.thread, 'app/data/wip.txt', 'half done\n');
  leftAlone(p, piece(p, 'finish', 'P1.1', '--summary', 'A done'));
  // A fix of the outer piece starting.
  if (LOCAL) leftAlone(p, piece(p, 'start', 'P1.1.fix1'));
});

test('a project folder with no repo of its own, inside another repo, is refused and that repo is left alone (D-86)', () => {
  const p = project();
  const nested = join(p.thread, 'nested');
  mkdirSync(nested);
  const r0 = spawnSync(process.execPath, [join(ROOT, 'scripts', 'kit.mjs'), 'setup', nested, '--type', 'expo', '--name', 'Streak'], { encoding: 'utf8' });
  assert.equal(r0.status, 0, r0.stderr);
  put(nested, 'project/plan.json', `${JSON.stringify(PLAN, null, 2)}\n`);
  const head = git(p.thread, 'rev-parse', 'HEAD');
  const refs = git(p.origin, 'for-each-ref', '--format=%(refname) %(objectname)');
  const inNested = (...args) => {
    const r = spawnSync(process.execPath, [join(nested, 'launchwright', 'scripts', 'piece.mjs'), ...args], { cwd: nested, encoding: 'utf8', env: { ...process.env, TMPDIR: pages } });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  for (const args of [['start', 'P1.1'], ['finish', 'P1.1', '--summary', 'Done'], ['sync']]) {
    const r = inNested(...args);
    assert.notEqual(r.code, 0, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, /isn't a git repo/, `${args.join(' ')}: ${r.out}`);
  }
  assert.equal(existsSync(join(nested, 'status')), false, 'nothing under status/');
  assert.equal(git(p.thread, 'rev-parse', 'HEAD'), head, 'no commit in the outer repo');
  assert.equal(git(p.origin, 'for-each-ref', '--format=%(refname) %(objectname)'), refs, 'nothing pushed to its remote');
  assert.equal(git(p.thread, 'status', '--porcelain'), '?? nested/');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
