#!/usr/bin/env node
// The plan's rules check: every rule in the project's rules list and every open finding has a place in the
// plan, so nothing the rules check, a store audit, a design review or a checkpoint found is forgotten
// (D-61; the build-plan skill, section 10a).
//
// It reads three of the project's files:
// - project/rules.md, the rules list. Each rule under "Rules that change something for this app" is a heading
//   "### R-<id> · <one line>", with its "- **The rule:** …" line under it; each rule under "Other rules checked"
//   is a table row whose first cell is its id and whose second is its one line.
// - project/findings.md, the findings file. Each finding is a heading "### F-<id> · <one line>", under
//   "## Open" or "## Closed", with "- **Result:** not met | not yet testable | …" and, when it's about a rule,
//   "- **Rule:** R-<id>". No findings file means no findings yet.
// - project/plan.json. A piece, a checkpoint or a task of the user's names what it carries:
//   "carries": [ { "id": "R-apple-delete", "text": "<the list's one line, word for word>" } ]. A rule that
//   doesn't apply to the app is listed once, at the top: "notApplicable": [ { "id", "text", "why" } ].
//   A store audit's piece says which gate it is: "audit": "first-build" or "store-send".
//
// It fails, naming each problem, when a rule or an open finding has no place in the plan; when an id in the
// plan isn't in the rules list or the findings file; when an entry's text isn't the list's one line; when a
// rule not applicable has no reason, is listed twice, or is also carried somewhere; or when an open finding
// is listed as not applicable.
//
//   node launchwright/scripts/check-plan-rules.mjs                      the check, before the plan is shown and approved, and before every build
//   node launchwright/scripts/check-plan-rules.mjs --gate first-build   also: the audit before the first builds is written, and no "not met" is open
//   node launchwright/scripts/check-plan-rules.mjs --gate store-send    also: the audit before the store send is written, and no "not met" or "not yet testable" is open
//   node launchwright/scripts/check-plan-rules.mjs --piece <id>         print what a piece's brief carries, word for word (nothing checked)
//   --root <project folder> checks another project (default: the one this folder is in).
//
// Exit code: 0 all good, 1 problems (each listed), 2 a usage mistake or no plan to check. Plain Node 20+, no packages.
// The kit copies this file to launchwright/scripts/ in a project.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const RULE_ID = /^R-[A-Za-z0-9][A-Za-z0-9._-]{0,60}$/;
export const FINDING_ID = /^F-[A-Za-z0-9][A-Za-z0-9._-]{0,60}$/;
export const GATES = ['first-build', 'store-send'];
// The results that keep a finding open at a gate: "not met" at both, "not yet testable" at the store send.
const BLOCKS = { 'first-build': ['not met'], 'store-send': ['not met', 'not yet testable'] };

const same = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const HEADING = /^###\s+([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:·|—|–|:|-)\s*(.+?)\s*$/;
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim().replace(/^`|`$/g, '').replace(/^\*\*|\*\*$/g, ''));

// The rules list: [{ id, text, rule, section }], and problems with its own shape.
export function parseRules(text) {
  const rules = [];
  const problems = [];
  let section = null;
  let current = null;
  const lines = String(text ?? '').split(/\r?\n/);
  const separator = (l) => /^\s*\|/.test(l || '') && cells(l).every((c) => /^:?-{3,}:?$/.test(c));
  for (const [k, raw] of lines.entries()) {
    const line = raw.trimEnd();
    if (/^##\s/.test(line) && !/^###/.test(line)) {
      const name = line.replace(/^##\s+/, '').toLowerCase();
      section = name.startsWith('rules that change something') ? 'change' : name.startsWith('other rules checked') ? 'other' : null;
      current = null;
      continue;
    }
    if (!section) continue;
    if (section === 'change' && /^###\s/.test(line)) {
      const m = line.match(HEADING);
      if (!m || !RULE_ID.test(m[1])) {
        problems.push(`The rules list has a rule without an id, or with one that doesn't start with R-: "${line.replace(/^###\s+/, '')}". Write it as "### R-<who>-<word> · <one line>".`);
        current = null;
        continue;
      }
      current = { id: m[1], text: same(m[2]), rule: null, section };
      rules.push(current);
      continue;
    }
    if (section === 'change' && current) {
      const r = line.match(/^\s*-\s+\*\*The rule:\*\*\s*(.+)$/);
      if (r && !current.rule) current.rule = same(r[1]);
      continue;
    }
    if (section === 'other' && /^\s*\|/.test(line)) {
      // A header row (the one above |---|) and the separator itself aren't rules; every other row is one.
      if (separator(line) || separator(lines[k + 1])) continue;
      const c = cells(line);
      if (RULE_ID.test(c[0] || '')) rules.push({ id: c[0], text: same(c[1]), rule: same(c[2]) || null, section });
      else problems.push(`The rules list has a row under "Other rules checked" without an id, or with one that doesn't start with R-: "${c.filter(Boolean).slice(0, 2).join(' | ')}". Put its id in the first column: "| R-<who>-<word> | <one line> | …".`);
    }
  }
  const seen = new Set();
  for (const r of rules) {
    if (seen.has(r.id)) problems.push(`The rules list has ${r.id} twice. Each rule has one id of its own.`);
    seen.add(r.id);
    if (!r.text) problems.push(`${r.id} in the rules list has no one-line text.`);
  }
  return { rules, problems };
}

// A finding's result, read from the start of its line: "Not met: no delete button" and "not met — …" are
// "not met", as "Not yet testable (checked at the store send)" is "not yet testable". Any other result keeps
// its first words, without the note after them.
export function resultOf(line) {
  const t = same(line).toLowerCase();
  for (const known of ['not yet testable', 'not met']) if (t.startsWith(known) && !/^[a-z0-9]/.test(t.slice(known.length))) return known;
  return t.replace(/\s*[.;,:(—–].*$/, '').trim();
}

// The findings file: [{ id, text, open, result, rule }], and problems with its own shape.
export function parseFindings(text) {
  const findings = [];
  const problems = [];
  let state = null;
  let current = null;
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (/^##\s/.test(line) && !/^###/.test(line)) {
      const name = line.replace(/^##\s+/, '').toLowerCase();
      state = name.startsWith('open') ? 'open' : name.startsWith('closed') ? 'closed' : null;
      current = null;
      continue;
    }
    if (!state) continue;
    if (/^###\s/.test(line)) {
      const m = line.match(HEADING);
      if (!m || !FINDING_ID.test(m[1])) {
        problems.push(`The findings file has a finding without an id, or with one that doesn't start with F-: "${line.replace(/^###\s+/, '')}". Write it as "### F-<where it came from>-<n> · <one line>".`);
        current = null;
        continue;
      }
      current = { id: m[1], text: same(m[2]), open: state === 'open', result: null, rule: null };
      findings.push(current);
      continue;
    }
    if (!current) continue;
    const r = line.match(/^\s*-\s+\*\*Result:\*\*\s*(.+)$/);
    if (r) current.result = resultOf(r[1]);
    const k = line.match(/^\s*-\s+\*\*Rule:\*\*\s*(R-[A-Za-z0-9._-]+)/);
    if (k) current.rule = k[1];
  }
  const seen = new Set();
  for (const f of findings) {
    if (seen.has(f.id)) problems.push(`The findings file has ${f.id} twice. Each finding has one id of its own.`);
    seen.add(f.id);
  }
  return { findings, problems };
}

// Every place in the plan that carries something: [{ kind, id, label, phase, carries }].
export function places(plan) {
  const out = [];
  const add = (kind, list) => {
    for (const x of Array.isArray(list) ? list : []) {
      if (!x || typeof x !== 'object') continue;
      out.push({ kind, id: x.id, label: kind === 'task' ? x.text || x.id : kind === 'checkpoint' ? `Checkpoint ${x.id}` : x.title || x.id, phase: x.phase || null, carries: x.carries, audit: x.audit });
    }
  };
  add('piece', plan?.pieces);
  add('checkpoint', plan?.checkpoints);
  add('task', plan?.userTasks);
  return out;
}

const where = (p) => `${p.kind === 'task' ? 'the task' : p.kind === 'checkpoint' ? 'the checkpoint' : 'the piece'} ${p.id ?? '(no id)'}`;

// The check itself. Returns a list of problems in plain words; empty means every rule and open finding has a place.
export function check({ rules = [], findings = [], plan = {} }) {
  const problems = [];
  const ruleById = new Map(rules.map((r) => [r.id, r]));
  const findingById = new Map(findings.map((f) => [f.id, f]));
  const carried = new Map(); // id -> [place]
  const entryProblem = (e, at) => {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string') return `${at} carries an entry without an id: each is { "id": "R-…" or "F-…", "text": "<its one line>" }.`;
    const known = ruleById.get(e.id) || findingById.get(e.id);
    if (!RULE_ID.test(e.id) && !FINDING_ID.test(e.id)) return `${at} carries "${e.id}", which is neither a rule id (R-…) nor a finding id (F-…).`;
    if (!known) return `${at} carries ${e.id}, which is in neither the rules list nor the findings file. Take it out, or add it to the list it belongs in.`;
    if (!same(e.text)) return `${at} carries ${e.id} without its text: copy its one line from the ${ruleById.has(e.id) ? 'rules list' : 'findings file'}, word for word.`;
    if (same(e.text) !== known.text) return `${at} carries ${e.id} as "${same(e.text)}", but the ${ruleById.has(e.id) ? 'rules list' : 'findings file'} says "${known.text}". Copy it again, word for word.`;
    return null;
  };

  for (const p of places(plan)) {
    if (p.carries === undefined || p.carries === null) continue;
    if (!Array.isArray(p.carries)) {
      problems.push(`${where(p)}'s carries isn't a list.`);
      continue;
    }
    for (const e of p.carries) {
      const bad = entryProblem(e, where(p));
      if (bad) problems.push(bad);
      if (e && typeof e.id === 'string') carried.set(e.id, [...(carried.get(e.id) || []), p]);
    }
  }

  const na = plan?.notApplicable;
  const naIds = new Map();
  if (na !== undefined && na !== null && !Array.isArray(na)) problems.push('The plan\'s notApplicable isn\'t a list.');
  for (const e of Array.isArray(na) ? na : []) {
    const bad = entryProblem(e, 'The plan\'s notApplicable list');
    if (bad) { problems.push(bad); continue; }
    if (FINDING_ID.test(e.id)) {
      const f = findingById.get(e.id);
      if (f?.open) problems.push(`${e.id} is an open finding, so it can't be listed as not applicable: give it a place in the plan, or close it in the findings file with the reason.`);
      else problems.push(`${e.id} is a finding: a closed finding needs no place in the plan, so take it out of notApplicable.`);
      continue;
    }
    if (!same(e.why)) problems.push(`${e.id} is listed as not applicable with no reason: add "why", in a few plain words.`);
    if (naIds.has(e.id)) problems.push(`${e.id} is listed as not applicable twice: list it once.`);
    naIds.set(e.id, e);
    const also = carried.get(e.id);
    if (also?.length) problems.push(`${e.id} is listed as not applicable, but ${also.map(where).join(' and ')} carries it. It's one or the other.`);
  }

  for (const r of rules) {
    if (!carried.has(r.id) && !naIds.has(r.id))
      problems.push(`${r.id} · ${r.text}: it has no place in the plan. Give it to the piece that builds it, the checkpoint that checks it, or the launch step or task of the user's that does it; or, if it doesn't apply to this app, list it once under notApplicable with why.`);
  }
  for (const f of findings) {
    if (f.open && !carried.has(f.id))
      problems.push(`${f.id} · ${f.text}: this open finding has no place in the plan. Give it to the piece that fixes it, the checkpoint or audit that checks it, or the user's task that decides it.`);
  }
  return problems;
}

// The extra checks at a gate: the gate's audit is written, and nothing it found that blocks is still open.
export function gateProblems({ root, plan, findings, gate }) {
  const problems = [];
  const audits = places(plan).filter((p) => p.kind === 'piece' && p.audit === gate);
  const audit = audits.at(-1);
  if (!audit) problems.push(`The plan has no store audit for this gate: a piece with "audit": "${gate}" (the build-plan skill, section 4).`);
  else if (!existsSync(join(root, 'project', 'audits', `${audit.id}.md`))) problems.push(`The store audit ${audit.id} hasn't written its results yet (project/audits/${audit.id}.md): it runs before this.`);
  for (const f of findings.filter((x) => x.open && BLOCKS[gate].includes(x.result)))
    problems.push(`${f.id} · ${f.text}: still ${f.result}. It's fixed first, or the user decides it, before ${gate === 'first-build' ? 'the first test builds' : 'the store send'}.`);
  return problems;
}

// What a piece's brief carries, word for word: one line each, with the rule's own words for a rule.
export function briefLines({ rules = [], findings = [], plan = {} }, pieceId) {
  const all = places(plan);
  let id = pieceId;
  let place = all.find((p) => p.id === id);
  while (!place && /\.fix\d+$/.test(id)) {
    id = id.replace(/\.fix\d+$/, '');
    place = all.find((p) => p.id === id);
  }
  if (!place && /\.run$/.test(id)) place = all.find((p) => p.kind === 'checkpoint' && p.id === id.replace(/\.run$/, ''));
  if (!place) return null;
  const ruleById = new Map(rules.map((r) => [r.id, r]));
  const findingById = new Map(findings.map((f) => [f.id, f]));
  return (Array.isArray(place.carries) ? place.carries : []).filter((e) => e && typeof e.id === 'string').map((e) => {
    const r = ruleById.get(e.id);
    const f = findingById.get(e.id);
    const head = `${e.id} · ${same(e.text)}`;
    if (r) return r.rule ? `${head}. The rule: ${r.rule}` : head;
    if (f) {
      const about = f.rule && ruleById.get(f.rule);
      return `${head} (a finding${f.result ? `, ${f.result}` : ''}${f.rule ? `, about ${f.rule}` : ''})${about?.rule ? `. The rule: ${about.rule}` : ''}`;
    }
    return head;
  });
}

// What the project's files say, read once.
export function load(root) {
  const read = (rel) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : null);
  const rulesText = read('project/rules.md');
  const findingsText = read('project/findings.md');
  const planText = read('project/plan.json');
  let plan = null;
  try {
    plan = planText === null ? null : JSON.parse(planText);
  } catch {
    plan = undefined;
  }
  const r = parseRules(rulesText ?? '');
  const f = parseFindings(findingsText ?? '');
  return { rulesText, findingsText, plan, rules: r.rules, findings: f.findings, shapeProblems: [...r.problems, ...f.problems] };
}

// The open rule items the status page lists: open findings that are "not met" or "not yet testable", with
// where each is in the plan (the current plan, project/plan.json, since fix pieces are added mid-build).
export function openRuleItems(root) {
  const { plan, findings } = load(root);
  const phases = new Map(((plan && (plan.phases || plan.baseline?.phases)) || []).filter((p) => p && p.id).map((p) => [p.id, p.name || p.id]));
  const all = plan ? places(plan) : [];
  return findings
    .filter((f) => f.open && ['not met', 'not yet testable'].includes(f.result))
    .map((f) => ({
      id: f.id,
      text: f.text,
      result: f.result,
      places: all.filter((p) => Array.isArray(p.carries) && p.carries.some((e) => e && e.id === f.id)).map((p) => (p.phase && phases.has(p.phase) ? `${p.label} (${phases.get(p.phase)})` : p.label)),
    }));
}

function findProject(from) {
  let dir = resolve(from);
  for (;;) {
    if (existsSync(join(dir, 'launchwright', 'kit.json'))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export function main(argv, cwd = process.cwd()) {
  const args = argv.slice(2);
  const value = (name) => {
    const i = args.indexOf(name);
    return i < 0 ? undefined : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
  };
  const known = new Set(['--root', '--gate', '--piece']);
  const stray = args.filter((a, k) => !(known.has(a) || (k > 0 && known.has(args[k - 1]))));
  const gate = value('--gate');
  const piece = value('--piece');
  const rootArg = value('--root');
  if (stray.length || gate === null || piece === null || rootArg === null || (gate !== undefined && !GATES.includes(gate)) || (gate && piece)) {
    return { code: 2, err: `Usage: node launchwright/scripts/check-plan-rules.mjs [--gate ${GATES.join('|')}] [--piece <id>] [--root <project folder>]` };
  }
  const root = rootArg ? resolve(cwd, rootArg) : findProject(cwd);
  if (!root || !existsSync(join(root, 'project'))) return { code: 2, err: "This isn't a Launchwright project (no launchwright/kit.json here or above, or no project folder), so there's no plan to check." };
  const data = load(root);
  if (data.plan === null) return { code: 2, err: 'There\'s no plan yet (project/plan.json), so there\'s nothing to check.' };
  if (data.plan === undefined || typeof data.plan !== 'object' || Array.isArray(data.plan)) return { code: 1, err: 'The plan (project/plan.json) isn\'t valid JSON: fix it first.' };
  if (piece) {
    const lines = briefLines(data, piece);
    if (lines === null) return { code: 1, err: `The plan has no piece, checkpoint or task called ${piece}.` };
    return { code: 0, out: lines.length ? lines.join('\n') : 'none' };
  }
  if (data.rulesText === null) return { code: 1, err: 'There\'s no rules list (project/rules.md): the rules check runs before the plan.' };
  const problems = [...data.shapeProblems, ...check(data), ...(gate ? gateProblems({ root, plan: data.plan, findings: data.findings, gate }) : [])];
  if (problems.length) return { code: 1, err: `${problems.length} problem${problems.length === 1 ? '' : 's'} with the plan's rules:\n${problems.map((p) => `  - ${p}`).join('\n')}` };
  const open = data.findings.filter((f) => f.open).length;
  return { code: 0, out: `Plan rules check: all ${data.rules.length} rule${data.rules.length === 1 ? '' : 's'} and ${open} open finding${open === 1 ? '' : 's'} have a place in the plan${gate ? `, and the ${gate} gate is clear` : ''}.` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const r = main(process.argv);
  if (r.out) console.log(r.out);
  if (r.err) console.error(r.err);
  process.exitCode = r.code;
}
