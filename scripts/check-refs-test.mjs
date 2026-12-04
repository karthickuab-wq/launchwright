#!/usr/bin/env node
// The test for scripts/check-refs.mjs. It runs the check on this plugin, on a scratch copy of it
// broken one way at a time, and on the kit's copy inside a scratch project of each type.
// Usage: node scripts/check-refs-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages. Uses git for the case that counts only the files git tracks.

import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
const CHECK = join(ROOT, 'scripts', 'check-refs.mjs');
const scratch = mkdtempSync(join(tmpdir(), 'check-refs-test-'));
const failures = [];
let passed = 0;

const check = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };
const run = (script, args = [], cwd = scratch) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd });
const write = (dir, path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };

// A scratch copy of the plugin's parts, with nothing of the build's.
let copies = 0;
function plugin(change = () => {}) {
  const dir = join(scratch, `plugin-${++copies}`);
  for (const part of ['.claude-plugin', 'README.md', 'skills', 'agents', 'templates', 'scripts', 'guard', 'hooks']) {
    if (existsSync(join(ROOT, part))) cpSync(join(ROOT, part), join(dir, part), { recursive: true });
  }
  change(dir);
  return dir;
}
const skill = (name, front) => `---\n${front ?? `name: ${name}\ndescription: A test skill. Use when testing.`}\n---\n\n# ${name}\n`;

// Expect the check on `dir` to give `code`, and (when given) a line matching `pattern`.
function expect(name, dir, code, pattern, args = []) {
  const r = run(CHECK, ['--root', dir, ...args]);
  const out = r.stdout + r.stderr;
  check(name, r.status === code && (!pattern || pattern.test(out)), `exit ${r.status}, wanted ${code}${pattern ? ` and ${pattern}` : ''}\n${out.trim().split('\n').slice(0, 6).join('\n')}`);
}

// --- This plugin, as it is.
{
  const r = run(CHECK, [], '/');
  check('this plugin passes, run from any folder', r.status === 0 && /References ok \(plugin\)/.test(r.stdout), r.stdout + r.stderr);
}
expect('a clean copy of the plugin passes', plugin(), 0, /References ok \(plugin\)/);

// --- 1. Named files exist.
expect('a skill naming a missing file fails', plugin((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nSee `skills/nothing-here/SKILL.md`.\n')), 1, /skills\/launchwright\/SKILL\.md:\d+: `skills\/nothing-here\/SKILL\.md` doesn't exist/);
expect('a missing script run with node fails', plugin((d) => appendFileSync(join(d, 'agents/builder.md'), '\nRun `node scripts/nothing.mjs show`.\n')), 1, /`node scripts\/nothing\.mjs show` doesn't exist/);
expect('a bare kit path in the kit\'s rules that\'s missing fails', plugin((d) => appendFileSync(join(d, 'templates/project/AGENTS.md'), '\n| Later | launchwright/skills/nothing-here/SKILL.md |\n')), 1, /templates\/project\/AGENTS\.md:\d+: `launchwright\/skills\/nothing-here\/SKILL\.md` doesn't exist/);
expect('a missing path marked (planned) passes', plugin((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nSee `skills/nothing-here/SKILL.md` (planned) and launchwright/skills/nothing/SKILL.md (made by P9.9).\n')), 0);
expect('a kit path resolves to the plugin file the kit copies', plugin((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nThe kit holds launchwright/scripts/status.mjs, launchwright/kit.json, `project/plan.md` and `.claude/hooks/guard.mjs`.\n')), 0);
expect('a plugin script the kit doesn\'t copy fails as a kit path', plugin((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nRun launchwright/scripts/kit.mjs.\n')), 1, /`launchwright\/scripts\/kit\.mjs` doesn't exist/);
expect('paths the project writes as it runs are skipped', plugin((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nIt writes `status/pieces/P1.json`, app/src/App.tsx and ideas/pantry/notes.md.\n')), 0);
expect('web addresses and code blocks are left alone', plugin((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nOpen https://expo.dev/skills/nothing.md or `https://x.dev/a/b.md`.\n\n```\nnode scripts/nothing.mjs\n```\n')), 0);
{
  const d = plugin((dir) => appendFileSync(join(dir, 'skills/launchwright/SKILL.md'), '\nSee `scripts/kit.mjs` (planned).\n'));
  expect('a (planned) mark on a file that exists is a note', d, 0, /Note: .*`scripts\/kit\.mjs` is marked \(planned\) but exists now/);
  expect('with --strict, a stale (planned) mark fails', d, 1, /marked \(planned\) but exists now/, ['--strict']);
}

// --- 2. Skills and agents.
const skillCase = (name, folder, front, pattern) =>
  expect(name, plugin((d) => write(d, `skills/${folder}/SKILL.md`, skill(folder, front))), 1, pattern);
expect('a well-formed new skill passes', plugin((d) => write(d, 'skills/new-skill-2/SKILL.md', skill('new-skill-2'))), 0);
expect('a quoted name and description pass', plugin((d) => write(d, 'skills/quoted/SKILL.md', skill('quoted', 'name: "quoted"\ndescription: \'Quoted. Use when testing.\''))), 0);
skillCase('a name that doesn\'t match its folder fails', 'folder-a', 'name: folder-b\ndescription: Test.', /doesn't match its folder "folder-a"/);
skillCase('an uppercase name fails', 'Upper', 'name: Upper\ndescription: Test.', /must be 1 to 64 lowercase/);
skillCase('a double hyphen fails', 'a--b', 'name: a--b\ndescription: Test.', /must be 1 to 64 lowercase/);
skillCase('a name ending in a hyphen fails', 'ab-', 'name: ab-\ndescription: Test.', /must be 1 to 64 lowercase/);
skillCase('a 65-character name fails', 'a'.repeat(65), `name: ${'a'.repeat(65)}\ndescription: Test.`, /must be 1 to 64 lowercase/);
skillCase('no name fails', 'no-name', 'description: Test.', /has no name/);
skillCase('no description fails', 'no-desc', 'name: no-desc', /has no description/);
skillCase('an empty description fails', 'empty-desc', 'name: empty-desc\ndescription:', /has no description/);
skillCase('a folded description fails', 'folded', 'name: folded\ndescription: >\n  Two\n  lines.', /description must be on one line/);
skillCase('a description running onto a second line fails', 'two-lines', 'name: two-lines\ndescription: One\n  more.', /description must be on one line/);
skillCase('a description over 1024 characters fails', 'long-desc', `name: long-desc\ndescription: ${'x'.repeat(1025)}`, /1025 characters; the most is 1024/);
expect('a skill folder without SKILL.md fails', plugin((d) => write(d, 'skills/empty/notes.md', 'Notes.\n')), 1, /skills\/empty\/: a skill folder needs a SKILL\.md/);
expect('a SKILL.md without front matter fails', plugin((d) => write(d, 'skills/bare/SKILL.md', '# Bare\n')), 1, /skills\/bare\/SKILL\.md: no front matter/);
expect('an agent without a description fails', plugin((d) => write(d, 'agents/odd.md', '---\nname: odd\n---\nText.\n')), 1, /agents\/odd\.md: the front matter has no description/);
expect('an agent with a field plugins ignore fails', plugin((d) => write(d, 'agents/odd.md', '---\nname: odd\ndescription: Test.\npermissionMode: auto\n---\nText.\n')), 1, /ignores "permissionMode"/);
expect('two agents with one name fail', plugin((d) => write(d, 'agents/twin.md', '---\nname: builder\ndescription: Test.\n---\nText.\n')), 1, /the name "builder" is also used by/);
expect('no skills at all fails loudly', plugin((d) => rmSync(join(d, 'skills'), { recursive: true })), 1, /no skills found, so nothing was checked/);
{
  const d = join(scratch, 'neither');
  mkdirSync(d);
  expect('a folder that is neither a plugin nor a project is refused', d, 2, /neither a Launchwright project/);
}

// --- 3. The plugin's files.
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300 * 1024, 1), Buffer.from('IEND')]);
expect('a 256 KiB text file fails', plugin((d) => write(d, 'skills/launchwright/big.md', 'x'.repeat(256 * 1024))), 1, /big\.md: 256 KiB; each file must be under 256 KiB/);
expect('a text file just under 256 KiB passes', plugin((d) => write(d, 'skills/launchwright/big.md', 'x'.repeat(256 * 1024 - 1))), 0);
expect('a complete PNG over 256 KiB passes', plugin((d) => write(d, 'skills/launchwright/pic.png', PNG)), 0);
expect('a cut-off PNG fails', plugin((d) => write(d, 'skills/launchwright/pic.png', PNG.subarray(0, 1000))), 1, /pic\.png: not a complete PNG file/);
expect('a zip file fails', plugin((d) => write(d, 'skills/launchwright/a.zip', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0xff]))), 1, /a\.zip: not a text file, image or font/);
expect('a text-named file holding binary fails', plugin((d) => write(d, 'scripts/odd.mjs', Buffer.from([0x63, 0, 0x64]))), 1, /odd\.mjs: not a text file/);
expect('a file that isn\'t UTF-8 fails', plugin((d) => write(d, 'README.txt', Buffer.from([0xc3, 0x28]))), 1, /README\.txt: not a text file/);
expect('a top-level bin/ fails', plugin((d) => write(d, 'bin/run', '#!/bin/sh\n')), 1, /bin\/: a top-level bin\/ folder is refused/);
expect('513 files fail', plugin((d) => { for (let i = 0; i < 513; i++) write(d, `extra/f${i}.txt`, 'x\n'); }), 1, /the plugin has \d+ files; the most is 512/);
expect('the build\'s own folders aren\'t counted', plugin((d) => { write(d, 'docs/huge.bin', Buffer.alloc(300 * 1024, 0)); for (let i = 0; i < 520; i++) write(d, `status/pieces/p${i}.json`, '{}\n'); }), 0);
{
  const d = plugin((dir) => write(dir, 'skills/launchwright/big.md', 'x'.repeat(300 * 1024)));
  const git = (...args) => spawnSync('git', args, { cwd: d, encoding: 'utf8' });
  git('init', '-q');
  git('add', '-A');
  git('rm', '-q', '--cached', 'skills/launchwright/big.md');
  expect('in a git repo, only the files git tracks count', d, 0);
  git('add', 'skills/launchwright/big.md');
  expect('in a git repo, a tracked big file fails', d, 1, /big\.md: 300 KiB/);
}

// --- The kit's copy, inside a project of each type.
for (const type of ['expo', 'web', 'existing', 'home']) {
  const repo = join(scratch, `project-${type}`);
  mkdirSync(repo);
  const setup = run(join(ROOT, 'scripts', 'kit.mjs'), ['setup', repo, '--type', type, '--time-zone', 'Europe/London']);
  if (setup.status !== 0) { check(`kit setup for ${type}`, false, setup.stdout + setup.stderr); continue; }
  const own = join(repo, 'launchwright', 'scripts', 'check-refs.mjs');
  check(`the kit copies the check into a ${type} project`, existsSync(own) && readFileSync(own, 'utf8') === readFileSync(CHECK, 'utf8'));
  const r = run(own, [], '/');
  check(`the kit's copy passes in a fresh ${type} project, run from any folder`, r.status === 0 && /References ok \(project\)/.test(r.stdout), r.stdout + r.stderr);
}
{
  const repo = join(scratch, 'project-expo');
  const own = join(repo, 'launchwright', 'scripts', 'check-refs.mjs');
  appendFileSync(join(repo, 'AGENTS.md'), '\nSee `project/nothing.md` and launchwright/skills/nothing/SKILL.md.\n');
  const r = run(own, [], repo);
  check('in a project, missing files named in AGENTS.md fail', r.status === 1 && /AGENTS\.md:\d+: `project\/nothing\.md` doesn't exist/.test(r.stdout) && /launchwright\/skills\/nothing\/SKILL\.md` doesn't exist/.test(r.stdout), r.stdout);
  write(repo, 'project/nothing.md', '# Nothing\n');
  write(repo, 'launchwright/skills/nothing/SKILL.md', skill('nothing'));
  const fixed = run(own, [], repo);
  check('in a project, the same files once made pass', fixed.status === 0, fixed.stdout);
  write(repo, 'launchwright/skills/broken/SKILL.md', skill('broken', 'name: other\ndescription: Test.'));
  const broken = run(own, [], repo);
  check('in a project, a kit skill with the wrong name fails', broken.status === 1 && /launchwright\/skills\/broken\/SKILL\.md: the name "other" doesn't match/.test(broken.stdout), broken.stdout);
  write(repo, 'app/huge.bin', Buffer.alloc(300 * 1024, 0));
  rmSync(join(repo, 'launchwright/skills/broken'), { recursive: true });
  const app = run(own, [], repo);
  check('in a project, the app\'s own files aren\'t held to the plugin\'s file rules', app.status === 0, app.stdout);
}

rmSync(scratch, { recursive: true, force: true });
if (failures.length) {
  console.log(`${failures.length} of ${failures.length + passed} cases failed:`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`check-refs: all ${passed} cases passed.`);
