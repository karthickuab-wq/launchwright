#!/usr/bin/env node
// The test for scripts/check-plan-rules.mjs (D-61): every rule and open finding has a place in the plan.
// - The rules list and findings file are read in the kit's format (templates/project/project/rules.md and
//   findings.md), the sample rules list in the rules-check skill's example included.
// - Each way a plan can drop or misname a rule or finding is caught, and a complete plan passes.
// - The gates: the audit must be written, and no "not met" (or, at the store send, "not yet testable") is open.
// - A piece's brief lines carry each rule word for word; the status page's open items name their places.
// - The script itself, run as a project runs it.
// Usage: node scripts/check-plan-rules-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { briefLines, check, gateProblems, main, openRuleItems, parseFindings, parseRules, resultOf } from './check-plan-rules.mjs';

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
const SCRIPT = join(ROOT, 'scripts', 'check-plan-rules.mjs');
const failures = [];
let passed = 0;
const check_ = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };

const RULES = `# The rules list

First check: Dec 2, 2026.

## Rules that change something for this app
Each rule in plain words.

### R-apple-delete · People can delete their account in the app (Apple)
- **The rule:** if the app lets people make an account, it must let them start deleting it from inside the app.
- **For this app:** a "Delete my account" button in Settings.
- **Who acts:** the build (the settings screen)

### R-google-testers · 12 testers for 14 days before launch (Google)
- **The rule:** a personal Play account made after Nov 13, 2023 must run a closed test with at least 12 testers for 14 days.
- **Who acts:** the plan

### R-apple-minimum · The app does enough to be an app (Apple)
- **The rule:** an app must be useful, unique or app-like, not a repackaged website.
- **Who acts:** the design review

## Other rules checked
| Id | Rule | Why nothing is needed | Source | Read |
| --- | --- | --- | --- | --- |
| R-apple-push | Push notification rules | The app sends no notifications | Apple 4.5.4 | Dec 2, 2026 |
| R-google-ads | Ads declaration | The app shows no ads | Google Play Console Help | Dec 2, 2026 |

## Changes since the last check
### R-apple-old · A removed rule, noted here only
First check: Dec 2, 2026.
`;

const FINDINGS = `# Findings

## Open

### F-P1.A-1 · Settings has no way to delete the account
- **Rule:** R-apple-delete
- **Result:** not met
- **From:** the store audit before the first builds (P1.A), Dec 3, 2026

### F-P1.A-2 · The minimum-functionality rule can't be judged until the main flow is built
- **Rule:** R-apple-minimum
- **Result:** not yet testable (checked at the store audit)

## Closed

### F-C1-1 · The Today screen's add button was hidden behind the tab bar
- **Result:** defect
- **Closed:** fixed by P2.4, Dec 4, 2026
`;

const carry = (id, text) => ({ id, text });
const T = {
  delete: 'People can delete their account in the app (Apple)',
  testers: '12 testers for 14 days before launch (Google)',
  minimum: 'The app does enough to be an app (Apple)',
  push: 'Push notification rules',
  ads: 'Ads declaration',
  f1: 'Settings has no way to delete the account',
  f2: 'The minimum-functionality rule can’t be judged until the main flow is built',
  c1: "The Today screen's add button was hidden behind the tab bar",
};
const goodPlan = () => ({
  phases: [{ id: 'P1', name: 'Foundations', start: '2026-12-02', end: '2026-12-03' }, { id: 'P3', name: 'The rest of version 1', start: '2026-12-04', end: '2026-12-06' }],
  notApplicable: [{ id: 'R-apple-push', text: T.push, why: 'No notifications' }, { id: 'R-google-ads', text: T.ads, why: 'No ads' }],
  pieces: [
    { id: 'P1.A', title: 'Store audit before the first builds', phase: 'P1', audit: 'first-build', carries: [carry('R-apple-delete', T.delete)] },
    { id: 'P3.4', title: 'Account deletion in Settings', phase: 'P3', carries: [carry('R-apple-delete', T.delete), carry('F-P1.A-1', T.f1)] },
    { id: 'P4.A', title: 'Store audit before the send', phase: 'P4', audit: 'store-send', carries: [carry('F-P1.A-2', 'The minimum-functionality rule can\'t be judged until the main flow is built')] },
  ],
  checkpoints: [{ id: 'C1', phase: 'P2', carries: [carry('R-apple-minimum', T.minimum)] }],
  userTasks: [{ id: 'U-testers', text: 'Find your 12 testers', carries: [carry('R-google-testers', T.testers)] }],
});

// ---------- reading the files ----------
const pr = parseRules(RULES);
check_('the rules list: five rules, from both sections, none from the changes', pr.rules.map((r) => r.id).join() === 'R-apple-delete,R-google-testers,R-apple-minimum,R-apple-push,R-google-ads', pr.rules.map((r) => r.id).join());
check_('the rules list: a rule keeps its one line and its rule words', pr.rules[0].text === T.delete && pr.rules[0].rule.startsWith('if the app lets people make an account'));
check_('the rules list: a table row keeps its one line', pr.rules[3].text === T.push);
check_('the rules list: no problems with its shape', pr.problems.length === 0, pr.problems.join('; '));
const pf = parseFindings(FINDINGS);
check_('the findings: three, two open', pf.findings.length === 3 && pf.findings.filter((f) => f.open).length === 2);
check_('the findings: results read in lower case, without the note after them', pf.findings[0].result === 'not met' && pf.findings[1].result === 'not yet testable' && pf.findings[2].result === 'defect', pf.findings.map((f) => f.result).join());
check_('the findings: "not met" and "not yet testable" are read from the start of the line, whatever follows', (() => { const got = ['Not met: no delete button', 'not met — the button is hidden', 'NOT MET', 'Not yet testable: needs the store\'s review', 'not yet testable — after P3'].map(resultOf).join(); return got === 'not met,not met,not met,not yet testable,not yet testable' || got; })() === true);
check_('the findings: other results keep their first words', resultOf('Defect: the button overlaps') === 'defect' && resultOf('feedback (from a tester)') === 'feedback' && resultOf('not metered yet') !== 'not met');
const loose = parseFindings('## Open\n### F-C2-1 · No delete button\n- **Result:** Not met: no delete button\n');
check_('a "Not met: …" finding holds the first-build gate', loose.findings[0].result === 'not met' && gateProblems({ root: '/nonexistent', plan: { pieces: [{ id: 'P1.A', audit: 'first-build' }] }, findings: loose.findings, gate: 'first-build' }).some((x) => x.includes('F-C2-1')));
check_('the findings: a finding names its rule', pf.findings[0].rule === 'R-apple-delete' && pf.findings[2].rule === null);
check_('the rules list: a rule heading with no id is a problem', parseRules('## Rules that change something for this app\n### Delete your account (Apple)\n').problems.length === 1);
check_('the rules list: an id twice is a problem', parseRules(`${RULES}\n## Rules that change something for this app\n### R-apple-delete · again\n`).problems.some((p) => p.includes('twice')));
const noId = parseRules('## Other rules checked\n| Id | Rule | Why nothing is needed |\n| --- | --- | --- |\n| R-apple-push | Push rules | No notifications |\n| Ads declaration | No ads |\n');
check_('the rules list: a row under "Other rules checked" with no id is a problem (the header and separator aren\'t)', noId.rules.length === 1 && noId.problems.length === 1 && noId.problems[0].includes('Ads declaration'), noId.problems.join('; '));
check_('the findings: a finding with no id is a problem', parseFindings('## Open\n### Something is off\n').problems.length === 1);
const template = parseRules(readFileSync(join(ROOT, 'templates', 'project', 'project', 'rules.md'), 'utf8'));
check_('the kit\'s empty rules list reads as no rules and no problems', template.rules.length === 0 && template.problems.length === 0);
const tf = parseFindings(readFileSync(join(ROOT, 'templates', 'project', 'project', 'findings.md'), 'utf8'));
check_('the kit\'s empty findings file reads as no findings and no problems', tf.findings.length === 0 && tf.problems.length === 0);
const example = readFileSync(join(ROOT, 'skills', 'rules-check', 'examples', 'usewell.md'), 'utf8');
const ex = parseRules(example);
check_('the rules check\'s example list reads, every rule with its text and rule words, and every row with its id', ex.rules.length >= 5 && ex.rules.filter((r) => r.section === 'change').every((r) => r.text && r.rule) && ex.problems.length === 0, `${ex.rules.length} rules; ${ex.problems.join('; ')}`);
// The build plan's dry run gives every rule of that example list its place, in both editions' plan.json.
const planExample = readFileSync(join(ROOT, 'skills', 'build-plan', 'examples', 'usewell.md'), 'utf8');
const planJson = planExample.slice(planExample.indexOf('```json') + 7, planExample.indexOf('```', planExample.indexOf('```json') + 7));
const edition = (text, keep, drop) => text.replace(new RegExp(`<!-- ${drop} -->[\\s\\S]*?<!-- /${drop} -->\\n?`, 'g'), '').replace(new RegExp(`<!-- /?${keep} -->\\n?`, 'g'), '');
for (const [keep, drop] of [['not:local', 'for:local'], ['for:local', 'not:local']]) {
  let plan = null;
  try { plan = JSON.parse(edition(planJson, keep, drop)); } catch (e) { check_(`the build plan's example plan.json (${keep}) is JSON`, false, e.message); continue; }
  const got = check({ rules: ex.rules, findings: [], plan });
  check_(`the build plan's example plan.json (${keep}) gives every rule of the rules check's example its place`, got.length === 0, got.join('; '));
  const audits = (plan.pieces || []).filter((p) => p.audit).map((p) => `${p.id}:${p.audit}`).join(' ');
  check_(`the build plan's example (${keep}) has both store audits`, audits === 'P1.A:first-build P4.A:store-send', audits);
}

// ---------- the check ----------
const data = (plan) => ({ rules: pr.rules, findings: pf.findings, plan });
const ok = check(data(goodPlan()));
check_('a plan with a place for every rule and open finding passes (curly and straight quotes are the same text)', ok.length === 0, ok.join('; '));
const cases = [
  ['a rule with no place', (p) => { p.userTasks = []; }, 'R-google-testers'],
  ['an open finding with no place', (p) => { p.pieces[1].carries = [carry('R-apple-delete', T.delete)]; }, 'F-P1.A-1'],
  ['an id in the plan that the lists don\'t have', (p) => { p.pieces[0].carries.push(carry('R-apple-gone', 'Gone')); }, 'R-apple-gone'],
  ['a finding id that the findings file doesn\'t have', (p) => { p.pieces[0].carries.push(carry('F-C9-1', 'Made up')); }, 'F-C9-1'],
  ['an entry without its text', (p) => { p.pieces[0].carries[0] = { id: 'R-apple-delete' }; }, 'without its text'],
  ['an entry whose text isn\'t the list\'s', (p) => { p.pieces[0].carries[0] = carry('R-apple-delete', 'Delete account'); }, 'word for word'],
  ['an id that\'s neither a rule nor a finding', (p) => { p.pieces[0].carries.push(carry('Q-signin', 'Sign-in')); }, 'neither a rule id'],
  ['an entry with no id', (p) => { p.pieces[0].carries.push({ text: 'x' }); }, 'without an id'],
  ['carries that isn\'t a list', (p) => { p.pieces[0].carries = 'R-apple-delete'; }, "isn't a list"],
  ['not applicable with no reason', (p) => { p.notApplicable[0].why = ' '; }, 'no reason'],
  ['not applicable twice', (p) => { p.notApplicable.push({ ...p.notApplicable[0] }); }, 'twice'],
  ['not applicable and carried', (p) => { p.pieces[0].carries.push(carry('R-apple-push', T.push)); }, "It's one or the other"],
  ['an open finding listed as not applicable', (p) => { p.notApplicable.push({ id: 'F-P1.A-1', text: T.f1, why: 'x' }); }, "can't be listed as not applicable"],
  ['a closed finding listed as not applicable', (p) => { p.notApplicable.push({ id: 'F-C1-1', text: T.c1, why: 'x' }); }, 'closed finding needs no place'],
  ['notApplicable that isn\'t a list', (p) => { p.notApplicable = {}; }, "notApplicable isn't a list"],
];
for (const [what, change, says] of cases) {
  const plan = goodPlan();
  change(plan);
  const problems = check(data(plan));
  check_(`stops for ${what}`, problems.some((x) => x.includes(says)), problems.join('; ') || 'no problem found');
}
check_('a closed finding needs no place in the plan', check(data(goodPlan())).every((x) => !x.includes('F-C1-1')));
check_('a closed finding may stay in the plan', check(data((() => { const p = goodPlan(); p.pieces[1].carries.push(carry('F-C1-1', T.c1)); return p; })())).length === 0);
check_('a plan made before this rule, with no places, names every rule and open finding', check(data({ pieces: [{ id: 'P1.1' }] })).length === 7);

// ---------- the gates, in a scratch project ----------
const project = mkdtempSync(join(tmpdir(), 'lw-plan-rules-'));
const put = (rel, text) => { mkdirSync(dirname(join(project, rel)), { recursive: true }); writeFileSync(join(project, rel), text); };
put('launchwright/kit.json', JSON.stringify({ type: 'expo', appPath: 'app' }));
put('project/rules.md', RULES);
put('project/findings.md', FINDINGS);
put('project/plan.json', JSON.stringify(goodPlan(), null, 2));
const g = (gate, findings = pf.findings, plan = goodPlan()) => gateProblems({ root: project, plan, findings, gate });
check_('the first-build gate stops while its audit hasn\'t written its results', g('first-build').some((x) => x.includes('project/audits/P1.A.md')));
put('project/audits/P1.A.md', '# Store audit P1.A\n');
check_('the first-build gate stops for an open "not met"', g('first-build').some((x) => x.includes('F-P1.A-1')) && !g('first-build').some((x) => x.includes('F-P1.A-2')));
const fixed = pf.findings.map((f) => (f.id === 'F-P1.A-1' ? { ...f, open: false } : f));
check_('the first-build gate is clear once the "not met" is closed (a "not yet testable" waits for the store send)', g('first-build', fixed).length === 0, g('first-build', fixed).join('; '));
check_('the store-send gate stops while its audit hasn\'t written its results', g('store-send', fixed).some((x) => x.includes('project/audits/P4.A.md')));
put('project/audits/P4.A.md', '# Store audit P4.A\n');
check_('the store-send gate stops for an open "not yet testable"', g('store-send', fixed).some((x) => x.includes('F-P1.A-2')));
check_('the store-send gate is clear with nothing open that blocks', g('store-send', fixed.map((f) => ({ ...f, open: false }))).length === 0);
check_('a gate stops when the plan has no audit for it', g('first-build', [], { pieces: [] }).some((x) => x.includes('"audit": "first-build"')));
check_('a gate reads the newest audit for it (an update\'s, after version 1\'s)', g('store-send', [], (() => { const p = goodPlan(); p.pieces.push({ id: 'U1.A', audit: 'store-send' }); return p; })()).some((x) => x.includes('U1.A')));

// ---------- the brief's lines, and the status page's open items ----------
const lines = briefLines(data(goodPlan()), 'P3.4');
check_('a piece\'s brief carries each rule word for word, with the rule\'s own words', lines[0] === `R-apple-delete · ${T.delete}. The rule: if the app lets people make an account, it must let them start deleting it from inside the app.`, lines[0]);
check_('a piece\'s brief carries each finding, with its result and the rule it\'s about', lines[1].startsWith(`F-P1.A-1 · ${T.f1} (a finding, not met, about R-apple-delete). The rule: if the app`), lines[1]);
check_('a fix piece carries what its piece carries', JSON.stringify(briefLines(data(goodPlan()), 'P3.4.fix2')) === JSON.stringify(lines));
check_('a fix of a checkpoint run carries what its checkpoint carries', JSON.stringify(briefLines(data(goodPlan()), 'C1.run.fix1')) === JSON.stringify(briefLines(data(goodPlan()), 'C1.run')) && briefLines(data(goodPlan()), 'C1.run.fix1') !== null);
check_('a checkpoint run carries what its checkpoint carries', briefLines(data(goodPlan()), 'C1.run')[0].startsWith('R-apple-minimum · '));
check_('a piece the plan doesn\'t have carries nothing known', briefLines(data(goodPlan()), 'P9.9') === null);
const items = openRuleItems(project);
check_('the status page lists the open rule items, each with its place in the plan and its phase', items.length === 2 && items[0].result === 'not met' && items[0].places.join() === 'Account deletion in Settings (The rest of version 1)' && items[1].places.join() === 'Store audit before the send', JSON.stringify(items));

// ---------- run as a project runs it ----------
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: join(project, 'project'), encoding: 'utf8' });
let r = run();
check_('run in a project: the plain check passes and says so', r.status === 0 && /all 5 rules and 2 open findings have a place/.test(r.stdout), `${r.status} ${r.stdout}${r.stderr}`);
r = run('--gate', 'first-build');
check_('run in a project: the first-build gate stops for the open "not met", and exits 1', r.status === 1 && r.stderr.includes('F-P1.A-1'), `${r.status} ${r.stderr}`);
r = run('--piece', 'P3.4');
check_('run in a project: --piece prints the brief\'s lines', r.status === 0 && r.stdout.trim().split('\n').length === 2);
r = run('--piece', 'P1.1');
check_('run in a project: --piece for a piece the plan doesn\'t have exits 1', r.status === 1);
r = run('--gate', 'later');
check_('run in a project: an unknown gate is a usage mistake', r.status === 2);
put('project/plan.json', JSON.stringify({ ...goodPlan(), userTasks: [] }));
r = run();
check_('run in a project: a dropped rule stops it, named, with what to do', r.status === 1 && r.stderr.includes('R-google-testers · 12 testers') && r.stderr.includes('notApplicable'), r.stderr);
put('project/plan.json', '{ not json');
r = run();
check_('run in a project: a plan that isn\'t JSON stops it', r.status === 1 && r.stderr.includes("isn't valid JSON"));
rmSync(join(project, 'project', 'plan.json'));
r = run();
check_('run in a project: no plan yet is nothing to check', r.status === 2);
const notProject = mkdtempSync(join(tmpdir(), 'lw-plan-rules-none-'));
check_('run outside a project: says so, exit 2', main(['node', 'x'], notProject).code === 2);
rmSync(project, { recursive: true, force: true });
rmSync(notProject, { recursive: true, force: true });

if (failures.length) {
  console.error(`${failures.length} failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`check-plan-rules: all ${passed} cases passed.`);
