#!/usr/bin/env node
// Tests for status.mjs, in scratch projects. No network: the phone alert is replaced by a stand-in.
// Usage: node status-test.mjs. Plain Node 20+, no packages.

import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACCESS_CODE, authRefused, buildsStatus, findRoot, laterInFlight, laterList, loadProject, run, SOLO_PAGE_NOTE, StatusError, v1Status } from './status.mjs';

// The test's scratch folders go under the temporary folder. Inside a git repo the test didn't make, a
// script run there could find that repo and commit or push to it, so the test doesn't run (D-86).
{
  const outer = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: tmpdir(), encoding: 'utf8' });
  if (outer.status === 0) {
    console.error(`Not run: the temporary folder ${tmpdir()} is inside the git repo at ${outer.stdout.trim()}. Set TMPDIR to a folder outside any git repo and run it again.`);
    process.exit(1);
  }
}

const HERE = dirname(fileURLToPath(import.meta.url));
const scratch = [];
const tmp = (p) => {
  const d = mkdtempSync(join(tmpdir(), p));
  scratch.push(d);
  return d;
};
const put = (root, rel, value) => {
  const f = join(root, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, typeof value === 'string' ? value : JSON.stringify(value, null, 2));
};
const read = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function project({ withGit = false } = {}) {
  const root = tmp('lw-status-');
  put(root, 'launchwright/kit.json', { version: '0.2.0', type: 'expo', timezone: 'Europe/London' });
  put(root, 'project/plan.json', {
    project: 'Streak',
    live: '2026-12-08',
    phases: [{ id: 'build', name: 'Building', start: '2026-11-29', end: '2026-12-02' }],
    userTasks: [{ id: 'testers', text: 'Invite your testers', doBy: '2026-12-03' }],
  });
  if (withGit) {
    git(root, 'init', '-q', '-b', 'work');
    git(root, 'config', 'user.email', 'test@example.invalid');
    git(root, 'config', 'user.name', 'Test');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'kit');
  }
  return root;
}
let clock = Date.parse('2026-12-01T10:00:00Z');
const deps = (root, extra = {}) => {
  const lines = [];
  return { lines, cwd: root, now: () => new Date((clock += 6e4)).toISOString(), log: (s) => lines.push(s), ...extra };
};
const go = (root, args, extra) => {
  const d = deps(root, extra);
  return run(args, d).then(() => d.lines);
};
const refuses = async (root, args, pattern, code = 2) => {
  await assert.rejects(go(root, args), (e) => e instanceof StatusError && e.code === code && pattern.test(e.message));
};

let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok   ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${String(e.message).split('\n').join('\n     ')}`);
  }
}

await test('finds the project from a folder inside it, and nothing outside a project', () => {
  const root = project();
  mkdirSync(join(root, 'app', 'screens'), { recursive: true });
  assert.equal(findRoot(join(root, 'app', 'screens')), root);
  assert.equal(findRoot(tmp('lw-none-')), null);
});

await test('does nothing in a repo without the kit', async () => {
  const none = tmp('lw-none-');
  await refuses(none, ['start', '1', '--title', 'x', '--no-push'], /isn't a Launchwright project/, 3);
  assert.equal(existsSync(join(none, 'status')), false);
});

await test('start, finish, fail and block write one file per piece', async () => {
  const root = project();
  await go(root, ['start', '2', '--title', 'Sign-in screens', '--phase', 'build', '--model', 'top, medium', '--no-push']);
  let p = read(root, 'status/pieces/2.json');
  assert.deepEqual([p.state, p.title, p.phase, p.attempts], ['running', 'Sign-in screens', 'build', 1]);
  await go(root, ['finish', '2', '--summary', 'Both  sign-in   screens work', '--no-push']);
  p = read(root, 'status/pieces/2.json');
  assert.deepEqual([p.state, p.summary], ['done', 'Both sign-in screens work']);
  await go(root, ['start', '2', '--title', 'Sign-in screens', '--no-push']);
  assert.equal(read(root, 'status/pieces/2.json').attempts, 2);
  await go(root, ['block', '2', '--summary', 'Waits for the sign-in choice', '--no-push']);
  assert.equal(read(root, 'status/pieces/2.json').state, 'blocked');
  await go(root, ['start', '3', '--title', 'Reminders', '--no-push']);
  await go(root, ['fail', '3', '--summary', 'The test build broke', '--no-push']);
  assert.equal(read(root, 'status/pieces/3.json').state, 'failed');
  await refuses(root, ['finish', '9', '--summary', 'x', '--no-push'], /no record of 9 starting/);
  await refuses(root, ['finish', '3', '--no-push'], /--summary/);
  await refuses(root, ['start', '../x', '--no-push'], /letters, digits/);
});

await test('ask records the item and alerts the phone for blocking and do-by, but not fyi', async () => {
  const root = project();
  put(root, 'status/page-link.json', { url: 'https://claude.ai/artifact/example' });
  const sent = [];
  const sendAlert = async (level, text, o) => (sent.push({ level, text, ...o }), { ok: true });
  await go(root, ['ask', 'signin', '--level', 'blocking', '--text', 'Which sign-in should the app offer?', '--holding', 'The account screens', '--no-push'], { sendAlert });
  await go(root, ['ask', 'name', '--level', 'do-by', '--do-by', '2026-12-04', '--text', 'Choose the store name', '--no-push'], { sendAlert });
  await go(root, ['ask', 'market', '--level', 'fyi', '--text', 'The market check is ready', '--no-push'], { sendAlert });
  const w = read(root, 'status/waiting/signin.json');
  assert.deepEqual([w.level, w.state, w.holding], ['blocking', 'open', 'The account screens']);
  assert.deepEqual(sent.map((s) => [s.level, s.doBy, s.project, s.link]), [
    ['blocking', null, 'Streak', 'https://claude.ai/artifact/example'],
    ['do-by', '2026-12-04', 'Streak', 'https://claude.ai/artifact/example'],
  ]);
  await refuses(root, ['ask', 'x', '--level', 'do-by', '--text', 'Something', '--no-push'], /needs --do-by/);
  await refuses(root, ['ask', 'x', '--level', 'urgent', '--text', 'Something', '--no-push'], /--level blocking, do-by or fyi/);
});

await test('ask still records the item when the alert can’t go out, and says why', async () => {
  const root = project();
  const lines = await go(root, ['ask', 'q', '--level', 'blocking', '--text', 'Pick a colour', '--no-push'], { sendAlert: async () => ({ ok: false, reason: 'No alert channel is set up' }) });
  assert.equal(read(root, 'status/waiting/q.json').state, 'open');
  assert.ok(lines.some((l) => /No phone alert: No alert channel/.test(l)));
});

await test('answered closes the item with the user’s words', async () => {
  const root = project();
  await go(root, ['ask', 'q', '--level', 'fyi', '--text', 'Pick a colour', '--no-push']);
  await go(root, ['answered', 'q', '--note', 'Green', '--no-push']);
  const w = read(root, 'status/waiting/q.json');
  assert.deepEqual([w.state, w.note, typeof w.answered], ['answered', 'Green', 'string']);
  await refuses(root, ['answered', 'nope', '--no-push'], /no open item called nope/);
});

await test('phase opens one phase and closes the one before', async () => {
  const root = project();
  await go(root, ['phase', 'design', '--no-push']);
  await go(root, ['phase', 'build', '--no-push']);
  assert.equal(typeof read(root, 'status/phases/design.json').finished, 'string');
  assert.equal(read(root, 'status/phases/build.json').finished, null);
  const lines = await go(root, ['phase', 'build', '--no-push']);
  assert.match(lines.join(' '), /already the open phase/);
});

await test('mode keeps the current mode and a history of changes', async () => {
  const root = project();
  await go(root, ['mode', 'running', '--note', 'Plan agreed', '--no-push']);
  await go(root, ['mode', 'paused', '--note', 'Overnight', '--no-push']);
  assert.deepEqual(read(root, 'status/run.json').mode, 'paused');
  const history = execFileSync('ls', [join(root, 'status', 'modes')], { encoding: 'utf8' }).trim().split('\n');
  assert.equal(history.length, 2);
  await refuses(root, ['mode', 'sleeping', '--no-push'], /running, waiting, paused or done/);
});

await test('task-done accepts only the user’s tasks in the plan', async () => {
  const root = project();
  await go(root, ['task-done', 'testers', '--no-push']);
  assert.equal(read(root, 'status/tasks/testers.json').id, 'testers');
  await refuses(root, ['task-done', 'nope', '--no-push'], /no task of the user's called nope/);
});

await test('rebaseline fixes a baseline the page then measures against, and keeps the old one', async () => {
  const root = project();
  const plan = { project: 'Streak', live: '2026-12-10', phases: [{ id: 'build', name: 'Building', start: '2026-11-29', end: '2026-12-04' }] };
  put(root, 'new-plan.json', plan);
  await go(root, ['rebaseline', 'new-plan.json', '--no-push']);
  assert.equal(loadProject(root).plan.live, '2026-12-10');
  assert.equal(loadProject(root).hasBaseline, true);
  put(root, 'new-plan.json', { ...plan, live: '2026-12-11' });
  await go(root, ['rebaseline', 'new-plan.json', '--no-push']);
  assert.equal(read(root, 'status/baseline.json').live, '2026-12-11');
  assert.ok(existsSync(join(root, 'status', 'baseline-history')));
  put(root, 'bad-plan.json', { phases: [{ id: 'x', start: '2026-12-05', end: '2026-12-01' }] });
  await refuses(root, ['rebaseline', 'bad-plan.json', '--no-push'], /Give a plan file/);
});

await test('reads the kit’s plan shape, with the dates under baseline', () => {
  const root = project();
  put(root, 'launchwright/kit.json', { kitVersion: '0.2.0', name: 'Streak', timeZone: 'Asia/Kolkata' });
  put(root, 'project/plan.json', { approved: '2026-11-28', baseline: { finish: '2026-12-09', phases: [{ id: 'build', name: 'Building', start: '2026-11-29', end: '2026-12-02' }] }, pieces: [], userTasks: [] });
  const p = loadProject(root);
  assert.deepEqual([p.name, p.timeZone, p.plan.live, p.plan.phases.length], ['Streak', 'Asia/Kolkata', '2026-12-09', 1]);
});

await test('later puts an idea on the Later list with who suggested it, one file per idea', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), version1: { coreJob: 'Tick off today’s habits', later: [{ idea: 'Share with friends', from: 'you' }, 'A dark theme'] } });
  await go(root, ['later', 'A weekly summary email', '--from', 'design-review', '--no-push']);
  let r = read(root, 'status/later/a-weekly-summary-email.json');
  assert.deepEqual([r.idea, r.from, r.state], ['A weekly summary email', 'design-review', 'waiting']);
  // The same idea again changes the same file; an idea already in the plan needs no --from.
  await go(root, ['later', 'a weekly  summary email.', '--state', 'dropped', '--no-push']);
  r = read(root, 'status/later/a-weekly-summary-email.json');
  assert.deepEqual([r.idea, r.from, r.state], ['A weekly summary email', 'design-review', 'dropped']);
  await go(root, ['later', 'A dark theme', '--state', 'dropped', '--no-push']);
  assert.deepEqual(laterList(root).map((x) => [x.idea, x.from, x.state]), [
    ['Share with friends', 'you', 'waiting'],
    ['A dark theme', 'you', 'dropped'],
    ['A weekly summary email', 'design-review', 'dropped'],
  ]);
  await refuses(root, ['later', 'Widgets', '--no-push'], /needs --from/);
  await refuses(root, ['later', 'Widgets', '--from', 'boss', '--no-push'], /--from takes you, reviewer, design-review, rules-check, plan, market-check/);
  await refuses(root, ['later', 'Widgets', '--from', 'you', '--state', 'soon', '--no-push'], /--state takes waiting, building, built, dropped/);
  await refuses(root, ['later', '--from', 'you', '--no-push'], /Give the idea/);
  assert.equal(existsSync(join(root, 'status', 'later', 'widgets.json')), false);
});

await test('version 1 first: no Later idea is built before v1-passed, and then only one at a time', async () => {
  const root = project();
  await go(root, ['later', 'Share with friends', '--from', 'you', '--no-push']);
  await go(root, ['later', 'A dark theme', '--from', 'reviewer', '--no-push']);
  await refuses(root, ['later', 'Share with friends', '--state', 'building', '--no-push'], /Version 1 comes first/);
  assert.equal(read(root, 'status/later/share-with-friends.json').state, 'waiting');
  // v1-passed (recorded at version 1's first send) needs the last checkpoint answered, and a note.
  await refuses(root, ['v1-passed', 'C2', '--note', 'Works', '--no-push'], /C2 isn't answered yet/);
  await go(root, ['ask', 'C2', '--level', 'blocking', '--text', 'Checkpoint 2: try the app', '--no-alert', '--no-push']);
  await refuses(root, ['v1-passed', 'C2', '--note', 'Works', '--no-push'], /C2 isn't answered yet/);
  await go(root, ['answered', 'C2', '--note', 'It all works', '--no-push']);
  await refuses(root, ['v1-passed', 'C2', '--no-push'], /--note/);
  await refuses(root, ['v1-passed', 'C9', '--note', 'Works', '--no-push'], /C9 isn't answered yet/);
  await refuses(root, ['v1-passed', 'store', '--note', 'Works', '--no-push'], /last checkpoint, such as C2/);
  await refuses(root, ['v1-passed', 'C2', '--already-live', '--note', 'existing app', '--no-push'], /--already-live takes no checkpoint id/);
  assert.equal(v1Status(root), null);
  await go(root, ['v1-passed', 'C2', '--note', 'Sent to the App Store', '--no-push']);
  assert.deepEqual([v1Status(root).checkpoint, v1Status(root).note], ['C2', 'Sent to the App Store']);
  // Only the first send counts: Google Play's later phase changes nothing.
  const again = await go(root, ['v1-passed', 'C2', '--note', 'Sent to Google Play', '--no-push']);
  assert.match(again.join('\n'), /already out/);
  assert.equal(v1Status(root).note, 'Sent to the App Store');
  await go(root, ['later', 'Share with friends', '--state', 'building', '--no-push']);
  await refuses(root, ['later', 'A dark theme', '--state', 'building', '--no-push'], /One idea at a time: "Share with friends"/);
  await go(root, ['later', 'Share with friends', '--state', 'built', '--no-push']);
  await go(root, ['later', 'A dark theme', '--state', 'building', '--no-push']);
  const lines = await go(root, ['show']);
  assert.ok(lines.includes('Version 1: out since 2026-12-01 (last checkpoint C2), so the Later list\'s ideas can be offered, one at a time, once Apple has approved it (or, for a web-only app, the site is live)'), lines.join('\n'));
  assert.ok(lines.includes('Later: 0 waiting; building: A dark theme'), lines.join('\n'));
});

await test('an older project already live, or an existing app, records version 1 with --already-live and no checkpoint', async () => {
  const root = project();
  await go(root, ['later', 'Share with friends', '--from', 'you', '--no-push']);
  await refuses(root, ['later', 'Share with friends', '--state', 'building', '--no-push'], /Version 1 comes first/);
  await refuses(root, ['v1-passed', '--already-live', '--no-push'], /--note/);
  await refuses(root, ['v1-passed', '--already-live', 'C4', '--note', 'existing app', '--no-push'], /takes no checkpoint id/);
  assert.equal(v1Status(root), null);
  await go(root, ['v1-passed', '--already-live', '--note', 'launched before this rule', '--no-push']);
  assert.deepEqual([v1Status(root).checkpoint, v1Status(root).alreadyLive, v1Status(root).note], [null, true, 'launched before this rule']);
  await go(root, ['later', 'Share with friends', '--state', 'building', '--no-push']);
  const lines = await go(root, ['show']);
  assert.ok(lines.some((l) => /^Version 1: out before this rule \(launched before this rule\)/.test(l)), lines.join('\n'));
});

await test('send-check refuses a store or web send while an idea is being built, and names both ways out', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), pieces: [{ id: '4.1', title: 'Store-ready' }, { id: 'L1.1', title: 'Sharing', later: 'Share with friends' }, { id: 'L2.1', title: 'Dark theme', later: 'A dark theme' }] });
  const ready = ['Ready to send: no idea from the Later list is being built.'];
  assert.deepEqual(await go(root, ['send-check']), ready);
  // An ordinary piece running doesn't stop a send.
  await go(root, ['start', '4.1', '--title', 'Store-ready', '--no-push']);
  assert.deepEqual(laterInFlight(root), []);
  // A Later piece whose idea has no record stops it, until a later try of the same piece is done.
  await go(root, ['start', 'L1.1', '--title', 'Sharing', '--no-push']);
  await refuses(root, ['send-check'], /Not sending: .*piece L1\.1 \(running\), which builds "Share with friends", an idea with no record.*Nothing was sent\. Two ways out\. Finish it.*set it aside: a revert piece the coordinator starts/, 1);
  await go(root, ['fail', 'L1.1', '--summary', 'Tests fail', '--no-push']);
  await refuses(root, ['send-check'], /piece L1\.1 \(failed\)/, 1);
  await go(root, ['start', 'L1.1.fix1', '--title', 'Sharing (fix 1)', '--no-push']);
  await go(root, ['finish', 'L1.1.fix1', '--summary', 'Sharing works', '--no-push']);
  assert.deepEqual(laterInFlight(root), [], 'the failed first try is left out once its fix is done');
});

await test('send-check: fail, then a fix done, then built, lets the send go', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), pieces: [{ id: 'L1.1', title: 'Sharing', later: 'Share with friends' }] });
  put(root, 'status/v1.json', { passed: '2026-12-01T10:00:00Z', checkpoint: 'C4', note: 'Sent' });
  await go(root, ['later', 'Share with friends', '--from', 'you', '--state', 'building', '--no-push']);
  // Building, with its piece running: refused.
  await go(root, ['start', 'L1.1', '--title', 'Sharing', '--no-push']);
  await refuses(root, ['send-check'], /"Share with friends", recorded as being built/, 1);
  await go(root, ['fail', 'L1.1', '--summary', 'Tests fail', '--no-push']);
  await go(root, ['start', 'L1.1.fix1', '--title', 'Sharing (fix 1)', '--no-push']);
  await go(root, ['finish', 'L1.1.fix1', '--summary', 'Sharing works', '--no-push']);
  // Every piece done, but its checkpoint hasn't passed yet: still refused, for the idea only.
  assert.deepEqual(laterInFlight(root), ['"Share with friends", recorded as being built']);
  await go(root, ['later', 'Share with friends', '--state', 'built', '--no-push']);
  assert.equal(read(root, 'status/pieces/L1.1.json').state, 'failed', 'the first try stays failed');
  assert.deepEqual(await go(root, ['send-check']), ['Ready to send: no idea from the Later list is being built.']);
});

await test('send-check: a blocked piece, then its idea set aside or dropped (its commits reverted), lets the send go', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), pieces: [{ id: 'L2.1', title: 'Dark theme', later: 'A dark theme' }] });
  put(root, 'status/v1.json', { passed: '2026-12-01T10:00:00Z', checkpoint: 'C4', note: 'Sent' });
  await go(root, ['later', 'A dark theme', '--from', 'you', '--state', 'building', '--no-push']);
  await go(root, ['start', 'L2.1', '--title', 'Dark theme', '--no-push']);
  await go(root, ['block', 'L2.1', '--summary', 'Waits for a colour choice', '--no-push']);
  await refuses(root, ['send-check'], /"A dark theme", recorded as being built/, 1);
  // A blocked piece may have pushed commits: no set-aside or drop until a revert piece is done.
  for (const state of ['waiting', 'dropped']) await refuses(root, ['later', 'A dark theme', '--state', state, '--no-push'], /has pieces started \(L2\.1, blocked\).*aside\.<n>/);
  // Set aside: the revert piece takes its commits off the branch, and the idea waits again.
  await go(root, ['start', 'aside.1', '--title', 'Set the dark theme aside', '--no-push']);
  await go(root, ['finish', 'aside.1', '--summary', 'Dark theme reverted', '--no-push']);
  await go(root, ['later', 'A dark theme', '--state', 'waiting', '--no-push']);
  assert.deepEqual(await go(root, ['send-check']), ['Ready to send: no idea from the Later list is being built.']);
  await go(root, ['later', 'A dark theme', '--state', 'dropped', '--no-push']);
  assert.equal(read(root, 'status/pieces/L2.1.json').state, 'blocked', 'the piece stays blocked');
  assert.deepEqual(await go(root, ['send-check']), ['Ready to send: no idea from the Later list is being built.']);
});

await test('an idea whose pieces only failed still needs the revert piece, and a retried revert piece counts', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), pieces: [{ id: 'L4.1', title: 'Widgets', later: 'Widgets' }] });
  put(root, 'status/v1.json', { passed: '2026-12-01T10:00:00Z', checkpoint: 'C4', note: 'Sent' });
  await go(root, ['later', 'Widgets', '--from', 'you', '--state', 'building', '--no-push']);
  await go(root, ['start', 'L4.1', '--title', 'Widgets', '--no-push']);
  await go(root, ['fail', 'L4.1', '--summary', 'Stopped part-way', '--no-push']);
  await refuses(root, ['later', 'Widgets', '--state', 'dropped', '--no-push'], /"Widgets" has pieces started \(L4\.1, failed\)/);
  // The revert piece fails once and is tried again as aside.1.fix1: its done retry counts.
  await go(root, ['start', 'aside.1', '--title', 'Set widgets aside', '--no-push']);
  await go(root, ['fail', 'aside.1', '--summary', 'Tests failed after the revert', '--no-push']);
  await refuses(root, ['later', 'Widgets', '--state', 'dropped', '--no-push'], /no revert piece/);
  await go(root, ['start', 'aside.1.fix1', '--title', 'Set widgets aside (fix 1)', '--no-push']);
  await go(root, ['finish', 'aside.1.fix1', '--summary', 'Widgets reverted', '--no-push']);
  await go(root, ['later', 'Widgets', '--state', 'dropped', '--no-push']);
  assert.deepEqual(await go(root, ['send-check']), ['Ready to send: no idea from the Later list is being built.']);
  // An idea brought back by a retried un-revert needs a revert after that retry.
  await go(root, ['later', 'Widgets', '--state', 'building', '--no-push']);
  await go(root, ['start', 'unaside.1.fix1', '--title', 'Bring widgets back (fix 1)', '--no-push']);
  await go(root, ['finish', 'unaside.1.fix1', '--summary', 'Widgets back', '--no-push']);
  await refuses(root, ['later', 'Widgets', '--state', 'waiting', '--no-push'], /no revert piece/);
});

await test('an idea with no record yet is checked the same way, and a running un-revert piece holds a set-aside', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), pieces: [{ id: 'L5.1', title: 'Maps', later: 'Maps' }] });
  // A Later piece the plan names, running (an older start), for an idea never recorded.
  put(root, 'status/pieces/L5.1.json', { id: 'L5.1', state: 'running', started: '2026-12-01T09:00:00Z' });
  for (const state of ['waiting', 'dropped', 'built']) {
    await refuses(root, ['later', 'Maps', '--from', 'you', '--state', state, '--no-push'], /"Maps" still has a piece running: L5\.1\./);
  }
  assert.equal(existsSync(join(root, 'status', 'later', 'maps.json')), false);
  // Stopped and recorded as failed: it still needs the revert piece first.
  await go(root, ['fail', 'L5.1', '--summary', 'Stopped', '--no-push']);
  await refuses(root, ['later', 'Maps', '--from', 'you', '--state', 'dropped', '--no-push'], /"Maps" has pieces started \(L5\.1, failed\)/);
  // A running un-revert piece is the idea's work too.
  put(root, 'status/v1.json', { passed: '2026-12-01T10:00:00Z', checkpoint: 'C4', note: 'Sent' });
  await go(root, ['later', 'Dark mode', '--from', 'you', '--state', 'building', '--no-push']);
  await go(root, ['start', 'unaside.1', '--title', 'Bring dark mode back', '--no-push']);
  await refuses(root, ['later', 'Dark mode', '--state', 'waiting', '--no-push'], /"Dark mode" still has a piece running: unaside\.1\./);
});

await test('an idea isn\'t set aside, dropped or built while one of its pieces still runs, and a running piece always holds a send', async () => {
  const root = project();
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), pieces: [{ id: 'L3.1', title: 'Bigger 1', later: 'Bigger' }, { id: 'L3.2', title: 'Bigger 2', later: 'Bigger' }] });
  put(root, 'status/v1.json', { passed: '2026-12-01T10:00:00Z', checkpoint: 'C4', note: 'Sent' });
  await go(root, ['later', 'Bigger', '--from', 'you', '--state', 'building', '--no-push']);
  await go(root, ['start', 'L3.1', '--title', 'Bigger 1', '--no-push']);
  await go(root, ['finish', 'L3.1', '--summary', 'Part one', '--no-push']);
  await go(root, ['start', 'L3.2', '--title', 'Bigger 2', '--no-push']);
  for (const state of ['waiting', 'dropped', 'built']) {
    await refuses(root, ['later', 'Bigger', '--state', state, '--no-push'], new RegExp(`"Bigger" still has a piece running: L3\\.2\\. .*before recording it as ${state}.*Nothing was recorded`));
  }
  assert.equal(read(root, 'status/later/bigger.json').state, 'building');
  // Once it's stopped and recorded as failed, it can be set aside, but only after the revert piece.
  await go(root, ['fail', 'L3.2', '--summary', 'Stopped to set the idea aside', '--no-push']);
  for (const state of ['waiting', 'dropped']) {
    await refuses(root, ['later', 'Bigger', '--state', state, '--no-push'], /"Bigger" has pieces started \(L3\.1, done; L3\.2, failed\), and no revert piece has taken their commits off.*aside\.<n>.*Nothing was recorded/);
  }
  await go(root, ['start', 'aside.1', '--title', 'Set Bigger aside', '--no-push']);
  await refuses(root, ['later', 'Bigger', '--state', 'waiting', '--no-push'], /no revert piece/);
  await go(root, ['finish', 'aside.1', '--summary', 'Bigger reverted', '--no-push']);
  await go(root, ['later', 'Bigger', '--state', 'waiting', '--no-push']);
  // Already set aside: dropping it needs no second revert.
  await go(root, ['later', 'Bigger', '--state', 'dropped', '--no-push']);
  await go(root, ['later', 'Bigger', '--state', 'waiting', '--no-push']);
  assert.deepEqual(laterInFlight(root), []);
  // A piece of it that runs anyway (recorded running after the set-aside) still holds every send.
  put(root, 'status/pieces/L3.2.fix1.json', { id: 'L3.2.fix1', state: 'running', started: '2026-12-01T11:00:00Z' });
  await refuses(root, ['send-check'], /piece L3\.2\.fix1 \(running\), which builds "Bigger", recorded as waiting/, 1);
});

await test('a Later record whose id isn\'t a safe name is never used as a file name', async () => {
  const root = project();
  put(root, 'status/later/odd.json', { id: '../../evil', idea: 'Widgets', from: 'you', state: 'waiting', added: '2026-12-01T09:00:00Z' });
  assert.equal(laterList(root)[0].id, null);
  await go(root, ['later', 'Widgets', '--state', 'dropped', '--no-push']);
  assert.equal(read(root, 'status/later/widgets.json').state, 'dropped');
  assert.equal(existsSync(join(root, '..', 'evil.json')), false);
});

await test('page-link takes only an https link', async () => {
  const root = project();
  await go(root, ['page-link', 'https://claude.ai/artifact/example', '--no-push']);
  assert.equal(loadProject(root).pageLink, 'https://claude.ai/artifact/example');
  await refuses(root, ['page-link', 'http://example.com', '--no-push'], /https link/);
});

await test('the project’s name and time zone come from its plan and kit', () => {
  const root = project();
  const p = loadProject(root);
  assert.deepEqual([p.name, p.timeZone], ['Streak', 'Europe/London']);
  put(root, 'launchwright/kit.json', { timezone: 'Not/AZone' });
  assert.equal(loadProject(root).timeZone, 'UTC');
});

await test('without --no-push it commits only its own file and pushes to the branch it’s on', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare');
  const root = project({ withGit: true });
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', 'origin', 'work');
  put(root, 'app/unsaved.txt', 'the user’s work in progress');
  const lines = await go(root, ['start', '1', '--title', 'Mockup']);
  assert.match(lines.join(' '), /Recorded and pushed: status: 1 started/);
  assert.equal(git(remote, 'log', '-1', '--format=%s', 'work'), 'status: 1 started');
  assert.equal(git(remote, 'show', '--name-only', '--format=', 'work'), 'status/pieces/1.json');
  assert.match(git(root, 'status', '--porcelain'), /\?\? app\//);
});

await test('a turned-away push pulls the newer commits and tries again', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare');
  const root = project({ withGit: true });
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', 'origin', 'work');
  const other = tmp('lw-other-');
  execFileSync('git', ['clone', '-q', '-b', 'work', remote, other]);
  git(other, 'config', 'user.email', 'test@example.invalid');
  git(other, 'config', 'user.name', 'Test');
  await go(other, ['start', '7', '--title', 'Another thread']);
  await go(root, ['start', '8', '--title', 'This thread']);
  assert.match(git(remote, 'log', '--format=%s', 'work'), /status: 8 started\nstatus: 7 started/);
});

await test('run again with nothing new after a turned-away push, it pushes what the first run committed', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare');
  const root = project({ withGit: true });
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', 'origin', 'work');
  const hook = join(remote, 'hooks', 'pre-receive');
  writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  // The same moment both times, so the second run writes nothing new.
  const same = { now: () => '2026-12-01T09:00:00.000Z' };
  await assert.rejects(go(root, ['page-link', 'https://example.com/status'], same), (e) => e instanceof StatusError && /turned away three times[\s\S]*run the same status command again later/.test(e.message));
  rmSync(hook);
  const lines = await go(root, ['page-link', 'https://example.com/status'], same);
  assert.match(lines.join(' '), /Recorded and pushed: .*\(already committed here\)/);
  assert.equal(git(remote, 'show', 'work:status/page-link.json').includes('https://example.com/status'), true);
});

// A stand-in GitHub that turns every request away with 403, as GitHub does once Claude's access to the
// repository has ended. It runs in a process of its own: git runs synchronously in this one, so a server
// here couldn't answer.
async function refusingGitHub() {
  const code = "const s=require('http').createServer((q,r)=>{r.statusCode=403;r.end('Forbidden')});s.listen(0,'127.0.0.1',()=>console.log(s.address().port))";
  const child = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
  const port = await new Promise((res, rej) => {
    child.stdout.once('data', (d) => res(Number(String(d).trim())));
    child.once('error', rej);
  });
  return { url: `http://127.0.0.1:${port}/owner/streak.git`, port, stop: () => child.kill() };
}
// git goes straight to the stand-in, never through a proxy, and never asks for a password.
for (const k of ['NO_PROXY', 'no_proxy']) process.env[k] = [process.env[k], '127.0.0.1'].filter(Boolean).join(',');
process.env.GIT_TERMINAL_PROMPT = '0';

await test('GitHub turning the copy away for its access is said plainly, not called a clash, and nothing is lost', async () => {
  // What git says when access has gone, and what it says for newer commits, which isn't that.
  for (const t of ["fatal: unable to access 'https://github.com/o/r.git/': The requested URL returned error: 403", 'remote: Permission to o/r.git denied to someone.', 'remote: Repository not found.', 'fatal: Authentication failed for', 'fatal: could not read Username for']) assert.ok(authRefused(t), t);
  for (const t of ['! [rejected] HEAD -> work (fetch first)', 'error: failed to push some refs', 'CONFLICT (content): Merge conflict in status/run.json']) assert.ok(!authRefused(t), t);
  // A commit's subject that git prints is never read as GitHub's answer: a rebase clash on a commit about access.
  assert.ok(!authRefused('error: could not apply 3f2a9c1... Show message when camera access denied\nhint: Resolve all conflicts manually, mark them as resolved with'), 'a rebase clash naming "access denied" in a subject');
  assert.ok(!authRefused('Command failed: git rebase origin/work\nCONFLICT (content): Merge conflict in app/camera.tsx\nerror: could not apply 3f2a9c1... Permission to camera denied screen'), 'a subject like "Permission to ... denied"');
  assert.ok(authRefused('error: RPC failed; HTTP 403 curl 22 The requested URL returned error: 403\nsend-pack: unexpected disconnect while reading sideband packet\nfatal: the remote end hung up unexpectedly'), 'a push refused over HTTP, said only on the RPC line');
  assert.ok(!authRefused('error: RPC failed; HTTP 500 curl 22 The requested URL returned error: 500\nfatal: the remote end hung up unexpectedly'), 'a server error is not a refusal of access');
  assert.ok(authRefused("Command failed: git push origin work\nfatal: unable to access 'https://github.com/o/r.git/': The requested URL returned error: 403"), 'the fatal line inside an error message');
  const gh = await refusingGitHub();
  try {
    const root = project({ withGit: true });
    // An address with a token in it, as a cloud copy may have: the message names the repository only.
    git(root, 'remote', 'add', 'origin', gh.url.replace('http://', 'http://x-access-token:not-a-real-token@'));
    const before = git(root, 'rev-list', '--count', 'HEAD');
    await assert.rejects(go(root, ['mode', 'running']), (e) => {
      assert.ok(e instanceof StatusError, String(e));
      assert.equal(e.code, ACCESS_CODE);
      assert.match(e.message, /GitHub turned this copy away: Claude's access to owner\/streak has ended or changed\. Nothing is lost: the status change is committed here, not pushed\./);
      assert.match(e.message, /coordinator asks the user to check Claude's GitHub access/);
      assert.doesNotMatch(e.message, /clash|Newer commits|not-a-real-token/);
      return true;
    });
    // The record is committed here, and no rebase was left half done.
    assert.equal(Number(git(root, 'rev-list', '--count', 'HEAD')), Number(before) + 1);
    assert.equal(git(root, 'log', '-1', '--format=%s'), 'status: mode running');
    assert.equal(existsSync(join(root, '.git', 'rebase-merge')) || existsSync(join(root, '.git', 'rebase-apply')), false);
    // The command line exits with its own code.
    let r;
    try {
      execFileSync(process.execPath, [join(HERE, 'status.mjs'), 'mode', 'waiting'], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
      r = { code: 0 };
    } catch (e) {
      r = { code: e.status, out: `${e.stdout}${e.stderr}` };
    }
    assert.equal(r.code, ACCESS_CODE, r.out);
    assert.match(r.out, /Claude's access to owner\/streak/);
  } finally {
    gh.stop();
  }
});

await test('where only the user pushes (no working branch), it commits and pushes nothing', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare');
  const root = project({ withGit: true });
  put(root, 'launchwright/guard/guard.json', { workingBranch: null });
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'no working branch');
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', 'origin', 'work');
  const lines = await go(root, ['start', '1', '--title', 'Mockup']);
  assert.match(lines.join(' '), /Recorded, not pushed \(only the user pushes here\): status: 1 started/);
  assert.equal(git(root, 'log', '-1', '--format=%s'), 'status: 1 started');
  assert.equal(git(remote, 'log', '-1', '--format=%s', 'work'), 'no working branch');
  // Nothing reaches the coordinator's copy here, so in a Claude version the one piece running
  // publishes the page after a question, a fail or a block too (D-42); a local version needs no note.
  const solo = /no working branch, so only this copy holds the records and you own the status page/;
  // A mode such as done or waiting may be the last record of a records-only thread's turn, so it says so too.
  for (const args of [['ask', 'keep-photos', '--level', 'fyi', '--text', 'Keep photos?'], ['block', '1', '--summary', 'Stuck on the photos'], ['fail', '1', '--summary', 'The check failed'], ['mode', 'waiting', '--note', 'Waiting on you'], ['mode', 'done', '--note', 'All built']]) {
    const said = (await go(root, args)).join('\n');
    if (SOLO_PAGE_NOTE) assert.match(said, solo, args[0]);
    else assert.doesNotMatch(said, solo, args[0]);
  }
  assert.equal(git(remote, 'log', '-1', '--format=%s', 'work'), 'no working branch');
});

await test('with a working branch, a question, a fail, a block or a mode leaves the page to the coordinator', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare');
  const root = project({ withGit: true });
  put(root, 'launchwright/guard/guard.json', { workingBranch: 'work' });
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'working branch');
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', 'origin', 'work');
  await go(root, ['start', '1', '--title', 'Mockup']);
  for (const args of [['ask', 'keep-photos', '--level', 'fyi', '--text', 'Keep photos?'], ['block', '1', '--summary', 'Stuck on the photos'], ['fail', '1', '--summary', 'The check failed'], ['mode', 'done', '--note', 'All built']]) {
    const said = (await go(root, args)).join('\n');
    assert.match(said, /Recorded and pushed/, args[0]);
    assert.doesNotMatch(said, /you own the status page/, args[0]);
  }
  assert.equal(git(remote, 'log', '-1', '--format=%s', 'work'), 'status: mode done');
});

await test('a change it can\'t commit is refused before anything is written (lesson 28)', async () => {
  const plain = project();
  await refuses(plain, ['start', '1.1', '--title', 'Sign-in'], /isn't a git repo of its own, so nothing was recorded/, 1);
  await refuses(plain, ['mode', 'running'], /nothing was recorded/, 1);
  assert.equal(existsSync(join(plain, 'status')), false, 'nothing under status/');
  const detached = project({ withGit: true });
  git(detached, 'checkout', '-q', '--detach');
  await refuses(detached, ['ask', 'sign-in', '--level', 'fyi', '--text', 'Which sign-in?'], /isn't on a branch, so nothing was recorded/, 1);
  assert.equal(existsSync(join(detached, 'status')), false, 'nothing under status/');
  assert.equal(git(detached, 'status', '--porcelain'), '');
});

await test('a project folder with no repo of its own, inside another repo, is refused and that repo is left alone (D-86)', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare', '-b', 'main');
  const outer = tmp('lw-outer-');
  git(outer, 'init', '-q', '-b', 'main');
  git(outer, 'config', 'user.email', 'test@example.invalid');
  git(outer, 'config', 'user.name', 'Test');
  put(outer, 'README.md', 'the outer repo\n');
  git(outer, 'add', '.');
  git(outer, 'commit', '-q', '-m', 'outer');
  git(outer, 'remote', 'add', 'origin', remote);
  git(outer, 'push', '-q', 'origin', 'main');
  const head = git(outer, 'rev-parse', 'HEAD');
  const root = join(outer, 'nested');
  put(root, 'launchwright/kit.json', { version: '0.2.0', type: 'expo', timezone: 'UTC' });
  put(root, 'project/plan.json', { project: 'Streak', phases: [] });
  for (const args of [['start', '1.1', '--title', 'Sign-in'], ['mode', 'running'], ['ask', 'sign-in', '--level', 'fyi', '--text', 'Which sign-in?']]) {
    await refuses(root, args, /isn't a git repo of its own, so nothing was recorded/, 1);
  }
  assert.equal(existsSync(join(root, 'status')), false, 'nothing under status/');
  assert.equal(git(outer, 'rev-parse', 'HEAD'), head, 'no commit in the outer repo');
  assert.equal(git(remote, 'rev-parse', 'main'), head, 'nothing pushed to its remote');
  assert.equal(git(remote, 'for-each-ref', '--format=%(refname)'), 'refs/heads/main', 'no new branch on its remote');
  assert.equal(git(outer, 'status', '--porcelain'), '?? nested/');
  const { ownsRepo } = await import('./status.mjs');
  assert.equal(ownsRepo(root), false);
  assert.equal(ownsRepo(outer), true);
  assert.equal(ownsRepo(tmp('lw-none-')), false);
});

await test('GIT_DIR pointing at another repo doesn\'t get round the check: refused, and that repo is left alone (D-86)', async () => {
  const remote = tmp('lw-remote-');
  git(remote, 'init', '-q', '--bare', '-b', 'main');
  const outer = tmp('lw-outer-');
  git(outer, 'init', '-q', '-b', 'main');
  git(outer, 'config', 'user.email', 'test@example.invalid');
  git(outer, 'config', 'user.name', 'Test');
  put(outer, 'README.md', 'the outer repo\n');
  git(outer, 'add', '.');
  git(outer, 'commit', '-q', '-m', 'outer');
  git(outer, 'remote', 'add', 'origin', remote);
  git(outer, 'push', '-q', 'origin', 'main');
  const head = git(outer, 'rev-parse', 'HEAD');
  const refs = git(outer, 'for-each-ref', '--format=%(refname) %(objectname)');
  const root = project();
  const saved = { ...process.env };
  try {
    process.env.GIT_DIR = join(outer, '.git');
    delete process.env.GIT_WORK_TREE;
    await refuses(root, ['start', '1.1', '--title', 'Sign-in'], /isn't a git repo of its own, so nothing was recorded/, 1);
    await refuses(root, ['mode', 'running'], /isn't a git repo of its own/, 1);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
  const cli = spawnSync(process.execPath, [join(HERE, 'status.mjs'), 'start', '1.2', '--title', 'Photos'], { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_DIR: join(outer, '.git') } });
  assert.equal(cli.status, 1, `${cli.stdout}${cli.stderr}`);
  assert.match(`${cli.stdout}${cli.stderr}`, /isn't a git repo of its own/);
  assert.equal(existsSync(join(root, 'status')), false, 'nothing under status/');
  assert.equal(git(outer, 'rev-parse', 'HEAD'), head, 'no commit in the outer repo');
  assert.equal(git(outer, 'for-each-ref', '--format=%(refname) %(objectname)'), refs, 'no new ref in the outer repo');
  assert.equal(git(remote, 'for-each-ref', '--format=%(refname) %(objectname)'), `refs/heads/main ${head}`, 'nothing pushed to its remote');
  assert.equal(git(outer, 'status', '--porcelain'), '');
});

await test('the command line prints plain words and exit codes', () => {
  const root = project();
  const cli = (...a) => {
    try {
      return { code: 0, out: execFileSync(process.execPath, [join(HERE, 'status.mjs'), ...a], { cwd: root, encoding: 'utf8', stdio: 'pipe' }) };
    } catch (e) {
      return { code: e.status, out: `${e.stdout}${e.stderr}` };
    }
  };
  assert.equal(cli('start', '1', '--title', 'Mockup', '--no-push').code, 0);
  const show = cli('show');
  assert.match(show.out, /Running: 1/);
  // This plan is an older one, with no version1, no v1 record and no Later records, like a project
  // launched before the rule: show says nothing about version 1, rather than that it isn't out.
  assert.doesNotMatch(show.out, /Version 1|Later:/);
  assert.equal(cli('send-check').code, 0);
  // The kit's empty template (an existing app just set up) and an older kit's { includes, waits } stay
  // quiet too, and the old waits aren't shown as Later ideas.
  for (const version1 of [{ coreJob: null, includes: [], later: [] }, { includes: ['Daily check-in'], waits: ['A dark theme', 'Widgets'] }]) {
    put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), version1 });
    assert.doesNotMatch(cli('show').out, /Version 1|Later:/, JSON.stringify(version1));
    assert.deepEqual(laterList(root), [], JSON.stringify(version1));
  }
  // Once it's recorded as live before the rule, the old waits are its Later list.
  put(root, 'status/v1.json', { passed: '2026-12-01T10:00:00Z', checkpoint: null, alreadyLive: true, note: 'launched before this rule' });
  assert.match(cli('show').out, /Version 1: out before this rule \(launched before this rule\)[\s\S]*Later: 2 waiting/);
  rmSync(join(root, 'status', 'v1.json'));
  put(root, 'project/plan.json', { ...read(root, 'project/plan.json'), version1: { coreJob: 'Tick off today’s habits', includes: [], later: [] } });
  const show2 = cli('show');
  assert.match(show2.out, /Version 1: not out yet, so no new feature starts; new ideas go on the Later list/);
  assert.match(show2.out, /Later: 0 waiting\n/);
  assert.equal(cli('fly').code, 2);
  assert.equal(cli('start', '1', '--root', tmp('lw-none-')).code, 3);
});

await test('builds records the whole Expo account\'s count, adds builds started since, and starts again each month', async () => {
  const root = project();
  // nothing counted yet: build-check refuses, and nothing is written
  await refuses(root, ['build-check', '--ios', '1'], /aren't counted yet/, 1);
  await go(root, ['builds', '--add', 'android', '--no-push']);
  await refuses(root, ['build-check', '--android', '1'], /only this app's own builds/, 1);
  await go(root, ['builds', '--ios', '4', '--android', '11', '--from', 'expo', '--no-push']);
  let r = read(root, 'status/builds.json');
  assert.deepEqual([r.month, r.ios, r.android, r.from, r.plan, r.since], ['2026-12', 4, 11, 'expo', 'free', { ios: 0, android: 0 }]);
  await go(root, ['builds', '--add', 'both', '--no-push']);
  let b = buildsStatus(root, '2026-12-05T00:00:00Z');
  assert.deepEqual([b.ios.used, b.ios.left, b.ios.since, b.ios.warn], [5, 10, 1, false]);
  assert.deepEqual([b.android.used, b.android.left, b.android.warn], [12, 3, true]);
  // enough left: it passes, and says when the next one leaves 3 or fewer
  let lines = await go(root, ['build-check', '--ios', '1']);
  assert.match(lines.join('\n'), /Enough free Expo builds: iPhone 10 left\.$/);
  lines = await go(root, ['build-check', '--ios', '1', '--android', '1']);
  assert.match(lines.join('\n'), /After this, Android has 2 left this month/);
  // too few: refuses, with waiting as the free choice
  await refuses(root, ['build-check', '--android', '4'], /Android needs 4, 3 left[\s\S]*wait until the 1st \(recommended\)/, 1);
  // show says it too
  assert.match((await go(root, ['show'])).join('\n'), /Expo builds this month, whole account: iPhone 5 used, 10 left; Android 12 used, 3 left/);
  // a paid plan: no "left", and the check reminds that past the credit it's the user's yes
  await go(root, ['builds', '--plan', 'paid', '--no-push']);
  lines = await go(root, ['build-check', '--android', '9']);
  assert.match(lines.join('\n'), /paid plan: Android 12 used[\s\S]*user's yes first/);
  assert.equal(buildsStatus(root, '2026-12-05T00:00:00Z').android.left, null);
  // a new month (UTC): the count starts again, and isn't read yet
  b = buildsStatus(root, '2027-01-01T00:30:00Z');
  assert.deepEqual([b.thisMonth, b.read, b.ios.used, b.ios.since], [false, null, 0, 0]);
  // mistakes are refused
  await refuses(root, ['builds', '--ios', '4', '--android', '2', '--no-push'], /--from takes expo, usage-page:/);
  await refuses(root, ['builds', '--ios', '4', '--android', '2', '--from', 'guess', '--no-push'], /--from takes expo, usage-page:/);
  await refuses(root, ['builds', '--ios', 'four', '--android', '2', '--from', 'expo', '--no-push'], /--ios needs the number/);
  await refuses(root, ['builds', '--add', 'web', '--no-push'], /--add takes ios, android or both/);
  await refuses(root, ['builds', '--add', 'ios', '--ios', '3', '--no-push'], /--add takes no counts/);
  await refuses(root, ['builds', '--no-push'], /Give the counts/);
  await refuses(root, ['builds', '--plan', 'gold', '--no-push'], /--plan takes free or paid/);
  await refuses(root, ['build-check'], /Give --ios <n>, --android <n> or both/);
});

await test('milestone idea records when the idea came in, once, and refuses a time that isn\'t one or is still to come', async () => {
  const root = project();
  await refuses(root, ['milestone', 'idea', '--no-push'], /--at needs the time the idea came in/);
  await refuses(root, ['milestone', 'idea', '--at', 'yesterday', '--no-push'], /--at needs the time/);
  await refuses(root, ['milestone', 'idea', '--at', '2026-13-45T99:00Z', '--no-push'], /--at needs the time/);
  await refuses(root, ['milestone', 'launch', '--at', '2026-11-30T10:00:00Z', '--no-push'], /Give the milestone: idea/);
  await refuses(root, ['milestone', 'idea', '--at', '2030-01-01T00:00:00Z', '--no-push'], /in the future/);
  await go(root, ['milestone', 'idea', '--at', '2026-11-30T18:20:00+01:00', '--no-push']);
  assert.deepEqual([read(root, 'status/milestones/idea.json').at, read(root, 'status/milestones/idea.json').dateOnly], ['2026-11-30T17:20:00.000Z', false]);
  // Only the first counts.
  const lines = await go(root, ['milestone', 'idea', '--at', '2026-11-30', '--no-push']);
  assert.match(lines.join(' '), /already recorded \(2026-11-30T17:20:00\.000Z\)/);
  assert.equal(read(root, 'status/milestones/idea.json').dateOnly, false);
  // A date alone is fine on a fresh project.
  const other = project();
  await go(other, ['milestone', 'idea', '--at', '2026-11-29', '--no-push']);
  assert.deepEqual([read(other, 'status/milestones/idea.json').at, read(other, 'status/milestones/idea.json').dateOnly], ['2026-11-29', true]);
});

await test('show gives the time from the idea to the first test version, and nothing without both ends', async () => {
  const root = project();
  assert.doesNotMatch((await go(root, ['show'])).join('\n'), /From your idea/);
  put(root, 'status/milestones/idea.json', { id: 'idea', at: '2026-11-30T09:00:00.000Z', dateOnly: false });
  assert.doesNotMatch((await go(root, ['show'])).join('\n'), /From your idea/, 'no checkpoint yet');
  put(root, 'status/waiting/C1.json', { id: 'C1', level: 'blocking', text: 'Try it', since: '2026-12-01T09:30:00.000Z', state: 'open' });
  put(root, 'status/waiting/ask.json', { id: 'ask', level: 'blocking', text: 'Which sign-in?', since: '2026-11-30T10:00:00.000Z', state: 'answered', answered: '2026-11-30T11:00:00.000Z' });
  put(root, 'status/waiting/late.json', { id: 'late', level: 'blocking', text: 'After it', since: '2026-12-01T10:00:00.000Z', state: 'open' });
  assert.match((await go(root, ['show'])).join('\n'), /From your idea to the app on your phone: 1 day (\(|30 min)/);
  const line = (await go(root, ['show'])).find((l) => l.startsWith('From your idea'));
  assert.equal(line, 'From your idea to the app on your phone: 1 day (Nov 30, 9:00 AM to Dec 1, 9:30 AM). 1 h of it was waiting on you.');
});

await test('a second start of a piece that started less than an hour ago warns, and still goes ahead', async () => {
  const root = project();
  await go(root, ['start', 'P2.3', '--title', 'Photos', '--no-push']);
  const lines = await go(root, ['start', 'P2.3', '--title', 'Photos', '--no-push']);
  assert.match(lines.join(' '), /P2\.3 is already running since 2026-12-01T\S+: if that thread is still working, stop this one/);
  assert.equal(read(root, 'status/pieces/P2.3.json').attempts, 2);
  // Over an hour later, a restart is ordinary: no warning.
  clock += 2 * 36e5;
  assert.doesNotMatch((await go(root, ['start', 'P2.3', '--title', 'Photos', '--no-push'])).join(' '), /already running/);
});

await test('show names a piece with two or more failed tries, until a try is done', async () => {
  const root = project();
  await go(root, ['start', 'P2.3', '--title', 'Photos', '--no-push']);
  await go(root, ['fail', 'P2.3', '--summary', 'Tests failed', '--no-push']);
  assert.doesNotMatch((await go(root, ['show'])).join('\n'), /failed tries/);
  await go(root, ['start', 'P2.3.fix1', '--title', 'Photos', '--no-push']);
  await go(root, ['fail', 'P2.3.fix1', '--summary', 'Still failing', '--no-push']);
  assert.match((await go(root, ['show'])).join('\n'), /^P2\.3: 2 failed tries; the next try follows the build-relay skill, section 5/m);
  await go(root, ['start', 'P2.3.fix2', '--title', 'Photos', '--no-push']);
  await go(root, ['finish', 'P2.3.fix2', '--summary', 'Works', '--no-push']);
  assert.doesNotMatch((await go(root, ['show'])).join('\n'), /failed tries/);
});

await test('build-check on the free plan with none left refuses, with waiting until the 1st first', async () => {
  const root = project();
  await go(root, ['builds', '--ios', '15', '--android', '2', '--from', 'usage-page', '--plan', 'free', '--no-push']);
  await refuses(root, ['build-check', '--ios', '1'], /iPhone needs 1, 0 left[\s\S]*wait until the 1st \(recommended\)[\s\S]*Nothing was pushed/, 1);
});

for (const d of scratch) rmSync(d, { recursive: true, force: true });
console.log(failures.length ? `\n${failures.length} of ${passed + failures.length} status tests failed.` : `\nAll ${passed} status tests passed.`);
process.exit(failures.length ? 1 : 0);
