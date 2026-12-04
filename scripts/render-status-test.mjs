#!/usr/bin/env node
// Tests for render-status.mjs. Builds a sample project in a scratch folder and checks the page.
// Usage: node render-status-test.mjs                 run the tests
//        node render-status-test.mjs --sample <file>  write the sample project's page, for a look on a phone-sized screen
// Plain Node 20+, no packages.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { model, page, QUIET_MS } from './render-status.mjs';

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
const put = (root, rel, value) => {
  const f = join(root, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(value, null, 2));
};
const iso = (s) => new Date(s).toISOString();

// A sample habit-tracker build, two days in, written as status.mjs would write it.
export const SAMPLE_NOW = '2026-12-01T14:30:00Z';
export function sampleProject() {
  const root = mkdtempSync(join(tmpdir(), 'lw-render-'));
  put(root, 'launchwright/kit.json', { version: '0.2.0', type: 'expo', timezone: 'America/Chicago' });
  put(root, 'project/plan.json', {
    project: 'Streak, the habit app',
    live: '2026-12-08',
    version1: { coreJob: 'Tick off today’s habits in one tap', includes: ['Daily check-in', 'Reminders', 'Sign-in'], later: [{ idea: 'Share streaks with friends', from: 'you' }, 'A dark theme'] },
    phases: [
      { id: 'design', name: 'Mockup and plan', start: '2026-11-28', end: '2026-11-28' },
      { id: 'build', name: 'Building the app', start: '2026-11-29', end: '2026-12-02' },
      { id: 'test', name: 'Testing on your phone', start: '2026-12-03', end: '2026-12-05' },
      { id: 'launch', name: 'Store launch', start: '2026-12-06', end: '2026-12-08' },
    ],
    userTasks: [
      { id: 'testers', text: 'Invite your 12 testers', doBy: '2026-12-03', minutes: 20, neededFor: 'Google’s testing period' },
      { id: 'icon', text: 'Pick the app icon', doBy: '2026-12-02', minutes: 5 },
      { id: 'privacy', text: 'Approve the privacy text', doBy: '2026-12-06', minutes: 10 },
      { id: 'mockup', text: 'Comment on the mockup', doBy: '2026-11-29', minutes: 15 },
    ],
  });
  put(root, 'status/phases/design.json', { id: 'design', started: iso('2026-11-28T15:00:00Z'), finished: iso('2026-11-30T16:00:00Z') });
  put(root, 'status/phases/build.json', { id: 'build', started: iso('2026-11-30T16:00:00Z'), finished: null });
  put(root, 'status/pieces/1.json', { id: '1', title: 'Mockup', state: 'done', started: iso('2026-11-28T15:00:00Z'), finished: iso('2026-11-28T17:00:00Z') });
  put(root, 'status/pieces/2.json', { id: '2', title: 'Sign-in screens', state: 'done', started: iso('2026-11-30T16:00:00Z'), finished: iso('2026-11-30T23:00:00Z') });
  put(root, 'status/pieces/3.json', { id: '3', title: 'Daily check-in screen', state: 'running', started: iso('2026-12-01T13:50:00Z'), finished: null });
  put(root, 'status/pieces/4.json', { id: '4', title: 'Reminders', state: 'running', started: iso('2026-12-01T14:10:00Z'), finished: null });
  put(root, 'status/waiting/signin.json', { id: 'signin', level: 'blocking', text: 'Which sign-in should the app offer: Apple and Google, or email only?', since: iso('2026-12-01T12:05:00Z'), doBy: null, holding: 'The account screens', state: 'answered', answered: iso('2026-12-01T13:45:00Z'), note: 'Apple and Google' });
  put(root, 'status/waiting/name.json', { id: 'name', level: 'do-by', text: 'Choose the app’s store name from the three suggestions', since: iso('2026-12-01T10:00:00Z'), doBy: '2026-12-04', holding: 'The store listing', state: 'open', answered: null, note: null });
  put(root, 'status/tasks/mockup.json', { id: 'mockup', done: iso('2026-11-29T18:00:00Z') });
  put(root, 'status/later/weekly-summary-email.json', { id: 'weekly-summary-email', idea: 'A weekly summary email', from: 'design-review', state: 'waiting', added: iso('2026-12-01T11:00:00Z') });
  put(root, 'status/run.json', { mode: 'running', since: iso('2026-11-30T16:00:00Z'), note: null });
  put(root, 'status/modes/a.json', { mode: 'running', at: iso('2026-11-28T15:00:00Z'), note: null });
  put(root, 'status/modes/b.json', { mode: 'paused', at: iso('2026-11-29T02:00:00Z'), note: 'Overnight, waiting for comments on the mockup' });
  put(root, 'status/modes/c.json', { mode: 'running', at: iso('2026-11-30T16:00:00Z'), note: null });
  return root;
}

const sampleArg = process.argv.indexOf('--sample');
if (sampleArg >= 0) {
  const out = resolve(process.argv[sampleArg + 1] || 'status-sample.html');
  const root = sampleProject();
  writeFileSync(out, page(model(root, Date.parse(SAMPLE_NOW))));
  rmSync(root, { recursive: true, force: true });
  console.log(`Wrote ${out}`);
  process.exit(0);
}

let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok   ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${e.message.split('\n').join('\n     ')}`);
  }
}

const NOW = Date.parse(SAMPLE_NOW);
const root = sampleProject();
const m = model(root, NOW);
const html = page(m);
const text = html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

await test('the page has the eight parts of the spec, in order', () => {
  const marks = ['Building', 'Last reported in', 'Expected finish', 'Waiting on you now', 'Coming up for you', 'The phases', 'Later', 'Where the time went'];
  let at = -1;
  for (const k of marks) {
    const i = text.indexOf(k, at + 1);
    assert.ok(i > at, `"${k}" missing or out of order`);
    at = i;
  }
});

await test('the state is Building, naming what is being worked on', () => {
  assert.equal(m.state, 'building');
  assert.match(text, /Working on: Daily check-in screen · Reminders/);
});

await test('last reported in is worked out from the newest status change, in the project’s time zone', () => {
  assert.equal(m.lastHeard, Date.parse('2026-12-01T14:10:00Z'));
  assert.equal(m.quiet, '20 min');
  assert.match(text, /Dec 1, 8:10 AM CST/);
});

await test('the expected finish is measured against the plan', () => {
  // building started a day after its planned start, so the finish moves a day
  assert.deepEqual({ planned: m.finish.planned, expected: m.finish.expected, words: m.finish.words }, { planned: 'Dec 8', expected: 'Dec 9', words: '1 day late' });
  assert.match(text, /Now expected Dec 9/);
  assert.equal(m.phases[1].expectedEnd, 'Dec 3');
});

await test('waiting on you shows how long each item has waited and what it holds up; answered items are gone', () => {
  assert.equal(m.waiting.length, 1);
  assert.match(text, /Do by Dec 4 Choose the app’s store name/);
  assert.match(text, /Waiting 4 h 30 min · Holds up: The store listing/);
  assert.doesNotMatch(text, /Which sign-in/);
});

await test('coming up lists the open tasks by date, flags late ones, and leaves out finished ones', () => {
  assert.deepEqual(m.upcoming.map((u) => u.text), ['Pick the app icon', 'Invite your 12 testers', 'Approve the privacy text']);
  assert.match(text, /Do by Dec 2 \(soon\) · about 5 min/);
  assert.match(text, /Needed for: Google’s testing period/);
  assert.doesNotMatch(text, /Comment on the mockup/);
});

await test('a task tied to the start or end of a phase shows it, with its planned day and an updated day that moves with the build', () => {
  const root = sampleProject();
  const plan = JSON.parse(readFileSync(join(root, 'project/plan.json'), 'utf8'));
  plan.userTasks.push(
    // building started a day late, so the start of testing (planned Dec 3) is now Dec 4, and a task due the day before moves to Dec 3
    { id: 'phone', text: 'Have your phone ready for the test version', doBy: '2026-12-02', minutes: 5, needed: { phase: 'test', at: 'start' } },
    // the mockup phase has ended, so a task needed at its end is needed now
    { id: 'colours', text: 'Say which colours you like', doBy: '2026-11-28', needed: { phase: 'design', at: 'end' } },
    // a phase that isn't in the plan is ignored, and the task shows its planned day
    { id: 'other', text: 'Something else', doBy: '2026-12-07', needed: { phase: 'nope', at: 'start' } },
  );
  put(root, 'project/plan.json', plan);
  put(root, 'status/waiting/name.json', { id: 'name', level: 'do-by', text: 'Choose the store name', since: iso('2026-12-01T10:00:00Z'), doBy: '2026-12-04', holding: null, needed: { phase: 'launch', at: 'start' }, state: 'open', answered: null, note: null });
  const mm = model(root, NOW);
  const byText = Object.fromEntries(mm.upcoming.map((u) => [u.text, u]));
  assert.deepEqual(byText['Have your phone ready for the test version'].needed, { at: 'start', phase: 'Testing on your phone', updated: 'Dec 3', moved: true, now: false });
  assert.equal(byText['Say which colours you like'].needed.now, true);
  assert.equal(byText['Something else'].needed, null);
  assert.deepEqual(mm.waiting[0].needed, { at: 'start', phase: 'Store launch', updated: 'Dec 5', now: false });
  const shown = page(mm).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(shown, /Needed at the start of Testing on your phone Have your phone ready for the test version Now Dec 3 \(soon\) · planned Dec 2/);
  assert.match(shown, /Needed at the end of Mockup and plan Say which colours you like Needed now \(planned Nov 28\)/);
  assert.match(shown, /Needed at the start of Store launch, now Dec 5/);
  rmSync(root, { recursive: true, force: true });
});

await test('a task closed by a question counts as done once that question is answered (lesson 30)', () => {
  const root = sampleProject();
  const plan = JSON.parse(readFileSync(join(root, 'project/plan.json'), 'utf8'));
  plan.userTasks.push(
    { id: 'pick-signin', text: 'Pick the sign-in method', doBy: '2026-12-05', closedBy: 'signin' },
    { id: 'pick-name', text: 'Pick the store name', doBy: '2026-12-04', closedBy: 'name' },
  );
  put(root, 'project/plan.json', plan);
  const upcoming = model(root, NOW).upcoming.map((u) => u.text);
  assert.ok(!upcoming.includes('Pick the sign-in method'), 'its question was answered');
  assert.ok(upcoming.includes('Pick the store name'), 'its question is still open');
  rmSync(root, { recursive: true, force: true });
});

await test('a planned task the relay has asked for is listed once, under Waiting on you now, and is done once answered', () => {
  const r = sampleProject();
  // the day the icon is needed: the relay asks for it under the task's own id (the status-page skill, section 4)
  const day = Date.parse('2026-12-02T15:00:00Z');
  const ask = { id: 'icon', level: 'do-by', text: 'Pick the app icon', since: iso('2026-12-02T14:00:00Z'), doBy: '2026-12-02', holding: null, state: 'open', answered: null, note: null };
  put(r, 'status/waiting/icon.json', ask);
  const asked = model(r, day);
  const shown = page(asked).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  assert.ok(asked.waiting.some((w) => w.text === 'Pick the app icon'), 'under Waiting on you now');
  assert.ok(!asked.upcoming.some((u) => u.text === 'Pick the app icon'), 'not also under Coming up for you');
  assert.equal(shown.split('Pick the app icon').length - 1, 1, 'the page shows it once');
  put(r, 'status/waiting/icon.json', { ...ask, state: 'answered', answered: iso('2026-12-02T14:40:00Z'), note: 'The green one' });
  const answered = model(r, day);
  rmSync(r, { recursive: true, force: true });
  assert.ok(!answered.waiting.some((w) => w.text === 'Pick the app icon'), 'gone from Waiting on you now');
  assert.ok(!answered.upcoming.some((u) => u.text === 'Pick the app icon'), 'and not back under Coming up for you');
});

await test('the phases show planned against actual', () => {
  assert.deepEqual(m.phases.map((p) => [p.state, p.actual]), [['done', 'Nov 28 to Nov 30'], ['now', 'Nov 30 to now'], ['later', 'Not started'], ['later', 'Not started']]);
});

await test('Later lists each idea with who suggested it, under a line saying version 1 comes first', () => {
  assert.equal(m.later.passed, null);
  assert.deepEqual(m.later.items, [
    { idea: 'Share streaks with friends', by: 'you', state: 'waiting' },
    { idea: 'A dark theme', by: 'you', state: 'waiting' },
    { idea: 'A weekly summary email', by: 'the design review', state: 'waiting' },
  ]);
  assert.match(text, /Later Version 1 comes first\. These ideas wait until the App Store has approved version 1, or, for an app only on the web, until the site is live\. Then you pick them, one at a time\./);
  assert.match(text, /Share streaks with friends Suggested by you/);
  assert.match(text, /A weekly summary email Suggested by the design review/);
});

await test('once version 1 is out, Later says since when, shows the idea being built first, and leaves out dropped ones', () => {
  const r = sampleProject();
  put(r, 'status/v1.json', { passed: iso('2026-12-01T02:00:00Z'), checkpoint: 'C2', note: 'Sent to the App Store' });
  put(r, 'status/later/a-dark-theme.json', { id: 'a-dark-theme', idea: 'a dark  theme.', from: 'you', state: 'building', added: iso('2026-12-01T12:00:00Z') });
  put(r, 'status/later/share.json', { id: 'share', idea: 'Share streaks with friends', from: 'reviewer', state: 'dropped', added: iso('2026-12-01T12:10:00Z') });
  const mm = model(r, NOW);
  const t = page(mm).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  rmSync(r, { recursive: true, force: true });
  assert.equal(mm.later.passed, 'Nov 30', 'the day it passed, in the project’s time zone');
  assert.deepEqual(mm.later.items.map((x) => [x.idea, x.by, x.state]), [['A dark theme', 'you', 'building'], ['A weekly summary email', 'the design review', 'waiting']]);
  assert.match(t, /Version 1 is out since Nov 30\. Next ideas start once the App Store has approved it, or, for an app only on the web, now that it’s live: one at a time, in the order you pick\./);
  assert.match(t, /A dark theme Suggested by you · Being built now/);
  assert.doesNotMatch(t, /Share streaks/);
});

await test('an older plan with no version1 or Later list, a v1 record with no readable date, and one from before this rule, still render', () => {
  const r = sampleProject();
  const old = JSON.parse(readFileSync(join(r, 'project', 'plan.json'), 'utf8'));
  delete old.version1;
  put(r, 'project/plan.json', old);
  let mm = model(r, NOW);
  let h = page(mm);
  assert.equal(mm.later.passed, null);
  assert.deepEqual(mm.later.items.map((x) => x.idea), ['A weekly summary email'], 'only the recorded idea');
  assert.match(h, /Version 1 comes first\./);
  put(r, 'status/v1.json', { passed: 'soon', checkpoint: 'C3', note: 'Sent to the App Store' });
  mm = model(r, NOW);
  h = page(mm);
  assert.equal(mm.later.passed, '');
  assert.match(h, /Version 1 is out\. Next ideas start once the App Store has approved it/);
  put(r, 'status/v1.json', { passed: iso('2026-12-01T02:00:00Z'), checkpoint: null, alreadyLive: true, note: 'launched before this rule' });
  mm = model(r, NOW);
  h = page(mm);
  rmSync(r, { recursive: true, force: true });
  assert.match(h, /Version 1 was out before this rule\. Next ideas, in the order you pick, one at a time\./);
  assert.doesNotMatch(h, /out since/);
  assert.match(h, /ul\.later\{[^}]*overflow-wrap:anywhere/);
});

await test('a project from before the rule, or an existing app just set up, says nothing about version 1; a plan made under the rule says it comes first', () => {
  const r = sampleProject();
  const old = JSON.parse(readFileSync(join(r, 'project', 'plan.json'), 'utf8'));
  delete old.version1;
  put(r, 'project/plan.json', old);
  rmSync(join(r, 'status', 'later'), { recursive: true, force: true });
  let h = page(model(r, NOW));
  assert.equal(model(r, NOW).later.shown, false);
  assert.doesNotMatch(h, /Version 1|<h2>Later<\/h2>/);
  assert.match(h, /<h2>Where the time went<\/h2>/);
  // An older kit's { includes, waits }, and the kit's empty template an existing app gets at setup, stay quiet.
  for (const version1 of [{ includes: ['Daily check-in'], waits: ['A dark theme'] }, { coreJob: null, includes: [], later: [] }]) {
    put(r, 'project/plan.json', { ...old, version1 });
    const mm = model(r, NOW);
    assert.equal(mm.later.shown, false, JSON.stringify(version1));
    assert.deepEqual(mm.later.items, [], 'the old waits aren\'t shown as Later ideas');
    assert.doesNotMatch(page(mm), /Version 1|<h2>Later<\/h2>|A dark theme/, JSON.stringify(version1));
  }
  // A plan made under the rule names its core job: then the Later part shows.
  put(r, 'project/plan.json', { ...old, version1: { coreJob: 'Tick off today’s habits', includes: [], later: [] } });
  h = page(model(r, NOW));
  rmSync(r, { recursive: true, force: true });
  assert.match(h, /<h2>Later<\/h2>[\s\S]*Version 1 comes first\.[\s\S]*Nothing on the Later list yet\./);
});

await test('where the time went splits building, waiting on you, paused and stuck', () => {
  const h = (ms) => Math.round(ms / 6e4);
  assert.deepEqual({ b: h(m.time.building), w: h(m.time.waiting), p: h(m.time.paused), s: h(m.time.stuck) }, { b: 580, w: 100, p: 2280, s: 1330 });
});

await test('the time bar matches the hours shown: no colour beside 0.0 h', () => {
  const bar = (h) => h.match(/<div class="bar"[^>]*>([\s\S]*?)<\/div>/)[1];
  assert.match(bar(html), /var\(--bar1\)/, 'the sample build colours its bar');
  const r = mkdtempSync(join(tmpdir(), 'lw-render-fresh-'));
  put(r, 'launchwright/kit.json', { version: '0.2.0', timezone: 'America/Chicago' });
  put(r, 'status/pieces/1.json', { id: '1', title: 'Mockup', state: 'running', started: iso('2026-12-01T14:28:00Z'), finished: null });
  const fresh = page(model(r, NOW));
  rmSync(r, { recursive: true, force: true });
  assert.match(fresh, /Building<\/div><div class="v">0\.0 h/);
  assert.equal(bar(fresh), '', 'two minutes in, every total shows 0.0 h and the bar has no colour');
});

await test('the page is self-contained and sized for a phone', () => {
  assert.doesNotMatch(html, /<link|<img|src=|@import|url\(|https?:\/\//);
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/);
  assert.ok(Buffer.byteLength(html) < 40 * 1024, 'page under 40 KiB');
});

await test('the page has no file paths, git words, slash commands or ids in what it shows', () => {
  assert.doesNotMatch(text, /status\/|\.json|\bcommit|\bbranch|\bpush\b|\brepo\b|(^|\s)\/[a-z]/i);
  assert.doesNotMatch(text, /\bsignin\b|\btesters\b(?! )/);
});

await test('text from the status files is escaped', () => {
  const r = sampleProject();
  put(r, 'status/waiting/x.json', { id: 'x', level: 'fyi', text: '<b>bold</b> & "quoted"', since: iso('2026-12-01T14:00:00Z'), state: 'open' });
  const h = page(model(r, NOW));
  rmSync(r, { recursive: true, force: true });
  assert.match(h, /&lt;b&gt;bold&lt;\/b&gt; &amp; &quot;quoted&quot;/);
});

await test('a build quiet for 3 hours shows as maybe stuck, and the page carries what it needs to work that out when opened', () => {
  const later = model(root, Date.parse('2026-12-01T14:10:00Z') + QUIET_MS);
  assert.equal(later.state, 'stuck');
  assert.match(html, new RegExp(`var made=${NOW},last=${Date.parse('2026-12-01T14:10:00Z')},quietMs=${QUIET_MS}`));
});

await test('the page’s own age script turns Building into maybe stuck when opened late', () => {
  // run the inline script against a tiny stand-in for the page, 5 hours after it was made
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const el = (attrs = {}) => ({ attrs, hidden: true, className: attrs.class || '', textContent: '', getAttribute: (k) => attrs[k] ?? null });
  const nodes = { state: el({ 'data-state': 'building', class: 'card building' }), 'state-word': el(), 'state-line': el(), 'stale-note': el(), 'page-age': el() };
  const ago = [el({ 'data-ago': String(Date.parse('2026-12-01T14:10:00Z')), class: 'big' })];
  const document = { getElementById: (id) => nodes[id], querySelectorAll: () => ago };
  const fakeDate = { now: () => NOW + 5 * 36e5 };
  new Function('document', 'Date', script)(document, fakeDate);
  assert.equal(nodes['state-word'].textContent, 'Quiet, maybe stuck');
  assert.equal(nodes.state.className, 'card stuck');
  assert.equal(ago[0].textContent, '5 h 20 min ago');
  assert.equal(nodes['stale-note'].hidden, false);
  assert.match(nodes['stale-note'].textContent, /hasn’t been updated for 5 h/);
});

await test('waiting on a blocking question shows Waiting on you, never Stuck', () => {
  const r = sampleProject();
  put(r, 'status/waiting/q.json', { id: 'q', level: 'blocking', text: 'Pick a colour', since: iso('2026-12-01T09:00:00Z'), state: 'open' });
  const mm = model(r, NOW + 10 * 36e5);
  rmSync(r, { recursive: true, force: true });
  assert.equal(mm.state, 'waiting');
});

await test('a new project with no status yet renders without errors', () => {
  const r = mkdtempSync(join(tmpdir(), 'lw-render-empty-'));
  put(r, 'launchwright/kit.json', { version: '0.2.0' });
  const mm = model(r, NOW);
  const h = page(mm);
  rmSync(r, { recursive: true, force: true });
  assert.equal(mm.state, 'not-started');
  assert.match(h, /Not started yet/);
  assert.doesNotMatch(h, /Version 1|id="later"/, 'no plan, so nothing about version 1');
  assert.match(h, /There’s no finish date in the plan yet/);
});

await test('the command line refuses a folder without the kit', () => {
  const r = mkdtempSync(join(tmpdir(), 'lw-render-none-'));
  let code = 0;
  try {
    execFileSync(process.execPath, [join(HERE, 'render-status.mjs'), '--root', r], { stdio: 'pipe' });
  } catch (e) {
    code = e.status;
  }
  rmSync(r, { recursive: true, force: true });
  assert.equal(code, 3);
});

await test('a status page written into launchwright-pages gets a .gitignore holding *', () => {
  const r = sampleProject();
  execFileSync(process.execPath, [join(HERE, 'render-status.mjs'), '--root', r, '--out', join(r, 'launchwright-pages', 'status.html')], { stdio: 'pipe' });
  assert.equal(readFileSync(join(r, 'launchwright-pages', '.gitignore'), 'utf8'), '*\n');
  rmSync(r, { recursive: true, force: true });
});

await test('Expo builds this month: used and left per platform for the whole account, a warning at 3 left, none without a count or a plan for it', () => {
  // the sample counts no Expo builds and has no record: no part for it
  assert.equal(m.builds, null);
  assert.doesNotMatch(text, /Expo builds this month/);
  const r = sampleProject();
  const plan = JSON.parse(readFileSync(join(r, 'project/plan.json'), 'utf8'));
  put(r, 'project/plan.json', { ...plan, estimate: { expoBuilds: { ios: 5, android: 4 } } });
  let mm = model(r, NOW);
  assert.match(page(mm), /Not counted yet/);
  put(r, 'status/builds.json', { month: '2026-12', ios: 12, android: 4, from: 'expo', read: iso('2026-12-01T09:00:00Z'), plan: 'free', since: { ios: 1, android: 0 } });
  mm = model(r, NOW);
  const words = page(mm).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.deepEqual(mm.builds.rows.map((x) => [x.name, x.used, x.left, x.warn]), [['iPhone', 12, 3, true], ['Android', 4, 11, false]]);
  assert.match(words, /Expo builds this month For your whole Expo account: every app on it shares them, and failed builds count too\. iPhone 12 used · 3 left Android 4 used · 11 left/);
  assert.match(words, /Only 3 iPhone builds left this month\./);
  assert.match(words, /Read from Expo, Dec 1, plus 1 started since\. Expo’s free plan: 15 of each a month\./);
  // it sits after "Coming up for you" and before the phases
  assert.ok(words.indexOf('Coming up for you') < words.indexOf('Expo builds this month') && words.indexOf('Expo builds this month') < words.indexOf('The phases'));
  // none left on either: said plainly
  put(r, 'status/builds.json', { month: '2026-12', ios: 15, android: 16, from: 'usage-page', read: iso('2026-12-01T09:00:00Z'), plan: 'free', since: { ios: 0, android: 0 } });
  assert.match(page(model(r, NOW)), /No iPhone builds and no Android builds left this month\./);
  // none left on one, a few on the other: the one with none comes first
  put(r, 'status/builds.json', { month: '2026-12', ios: 15, android: 13, from: 'expo', read: iso('2026-12-01T09:00:00Z'), plan: 'free', since: { ios: 0, android: 0 } });
  assert.match(page(model(r, NOW)), /No iPhone builds and only 2 Android builds left this month\./);
  put(r, 'status/builds.json', { month: '2026-12', ios: 14, android: 15, from: 'expo', read: iso('2026-12-01T09:00:00Z'), plan: 'free', since: { ios: 0, android: 0 } });
  assert.match(page(model(r, NOW)), /No Android builds and only 1 iPhone build left this month\./);
  // a count from last month: this month isn't read yet
  put(r, 'status/builds.json', { month: '2026-11', ios: 9, android: 2, from: 'expo', read: iso('2026-11-20T09:00:00Z'), plan: 'free', since: { ios: 0, android: 0 } });
  mm = model(r, NOW);
  assert.deepEqual([mm.builds.counted, mm.builds.rows[0].used, mm.builds.rows[0].left], [false, 0, 15]);
  assert.match(page(mm), /Not read from Expo yet this month/);
  // a paid plan shows what's used, with no "left" and no warning
  put(r, 'status/builds.json', { month: '2026-12', ios: 14, android: 2, from: 'expo', read: iso('2026-12-01T09:00:00Z'), plan: 'paid', since: { ios: 0, android: 0 } });
  const paid = page(model(r, NOW));
  assert.match(paid, /iPhone<\/div><div class="v">14 used<\/div>/);
  assert.doesNotMatch(paid, /builds-warning/);
  assert.match(paid, /builds come from its credit/);
  rmSync(r, { recursive: true, force: true });
});

await test('store rules still open: shown once there are findings, each with its place in the plan, between the phases and Later', () => {
  assert.equal(m.rules.shown, false, 'no findings file: no part');
  assert.doesNotMatch(html, /Store rules still open/);
  const r = sampleProject();
  const plan = JSON.parse(readFileSync(join(r, 'project/plan.json'), 'utf8'));
  plan.pieces = [{ id: 'P3.4', title: 'Account deletion in Settings', phase: 'build', carries: [{ id: 'F-P1.A-1', text: 'Settings has no way to delete the account' }] }];
  put(r, 'project/plan.json', plan);
  const f = join(r, 'project', 'findings.md');
  writeFileSync(f, '# Findings\n\n## Open\n\n### F-P1.A-1 · Settings has no way to delete the account\n- **Result:** not met\n\n### F-P1.A-2 · Minimum functionality, once the main flow is built\n- **Result:** not yet testable\n\n### F-C1-1 · A hidden button\n- **Result:** defect\n\n## Closed\n');
  const mm = model(r, NOW);
  assert.deepEqual(mm.rules.items.map((x) => [x.text, x.result, x.places.join()]), [
    ['Settings has no way to delete the account', 'not met', 'Account deletion in Settings (Building the app)'],
    ['Minimum functionality, once the main flow is built', 'not yet testable', ''],
  ], 'only open rule items, not other findings');
  const t = page(mm).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(t, /The phases .* Store rules still open Settings has no way to delete the account Not met yet · In the plan: Account deletion in Settings \(Building the app\) .*Can’t be tested yet · Not in the plan yet Later Version 1 comes first/);
  writeFileSync(f, '# Findings\n\n## Open\n\n## Closed\n\n### F-P1.A-1 · Settings has no way to delete the account\n- **Result:** not met\n');
  assert.match(page(model(r, NOW)), /Nothing open\. Every store rule checked so far is met, planned or doesn’t apply\./);
  rmSync(r, { recursive: true, force: true });
});

await test('time to wow: from the idea to the first test version on the phone, with the part spent waiting on you', () => {
  const r = sampleProject();
  // No idea milestone (an existing app, an older project): no line.
  put(r, 'status/waiting/C1.json', { id: 'C1', level: 'blocking', text: 'Try the first test version', since: iso('2026-11-30T20:00:00Z'), state: 'answered', answered: iso('2026-11-30T22:00:00Z') });
  assert.equal(model(r, NOW).wow, null);
  put(r, 'status/milestones/idea.json', { id: 'idea', at: iso('2026-11-28T14:00:00Z'), dateOnly: false });
  // The earliest checkpoint is the end, whatever order they were written in.
  put(r, 'status/waiting/C2.json', { id: 'C2', level: 'blocking', text: 'Try C2', since: iso('2026-12-01T09:00:00Z'), state: 'open' });
  // A blocking ask inside the window counts as waiting on you (12:05 to 13:45 is outside it; this one is inside).
  put(r, 'status/waiting/icon-q.json', { id: 'icon-q', level: 'blocking', text: 'Which icon?', since: iso('2026-11-29T10:00:00Z'), state: 'answered', answered: iso('2026-11-29T12:10:00Z') });
  const mm = model(r, NOW);
  // Nov 28 8:00 AM to Nov 30 2:00 PM in Chicago: 2 days 6 h; the paused mode isn't waiting on you.
  assert.equal(mm.wow, 'From your idea to the app on your phone: 2 days 6 h (Nov 28, 8:00 AM to Nov 30, 2:00 PM). 2 h 10 min of it was waiting on you.');
  const t = page(mm).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(t, /Where the time went From your idea to the app on your phone: 2 days 6 h/);
  // A start with only a date gives "about".
  put(r, 'status/milestones/idea.json', { id: 'idea', at: '2026-11-28', dateOnly: true });
  assert.equal(model(r, NOW).wow, 'From your idea to the app on your phone: about 3 days (Nov 28 to Nov 30). 2 h 10 min of it was waiting on you.');
  rmSync(r, { recursive: true, force: true });
});

await test('a paused or waiting build says why, in the words its mode was recorded with', () => {
  const r = sampleProject();
  put(r, 'status/run.json', { mode: 'paused', since: iso('2026-12-01T14:00:00Z'), note: 'usage limit, carries on about 3 pm' });
  put(r, 'status/modes/d.json', { mode: 'paused', at: iso('2026-12-01T14:00:00Z'), note: 'usage limit, carries on about 3 pm' });
  let mm = model(r, NOW);
  assert.equal(mm.state, 'paused');
  assert.match(page(mm), /Nothing is being built right now\. Why: usage limit, carries on about 3 pm\./);
  // A running build's old note isn't shown as a reason.
  put(r, 'status/run.json', { mode: 'running', since: iso('2026-12-01T14:20:00Z'), note: 'C1 answered' });
  put(r, 'status/waiting/q.json', { id: 'q', level: 'blocking', text: 'A question', since: iso('2026-12-01T14:20:00Z'), state: 'open' });
  mm = model(r, NOW);
  assert.equal(mm.state, 'waiting');
  assert.equal(mm.modeNote, null);
  rmSync(r, { recursive: true, force: true });
});

rmSync(root, { recursive: true, force: true });
console.log(failures.length ? `\n${failures.length} of ${passed + failures.length} render tests failed.` : `\nAll ${passed} render tests passed.`);
process.exit(failures.length ? 1 : 0);
