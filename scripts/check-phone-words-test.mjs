#!/usr/bin/env node
// The test for scripts/check-phone-words.mjs: the general form of each thing it finds, the things it
// must leave alone (false alarms, lesson 10), and the whole check on this plugin and on scratch copies.
// Usage: node scripts/check-phone-words-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages.

import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findings, userLines } from './check-phone-words.mjs';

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
const CHECK = join(ROOT, 'scripts', 'check-phone-words.mjs');
const scratch = mkdtempSync(join(tmpdir(), 'phone-words-test-'));
const failures = [];
let passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };

// Each line must be found as `kind`.
const FOUND = {
  'a slash command': ['Type /plugin to install it', 'Run /login first', '(/config) opens settings', 'Say "/help"', 'Open /mcp:add'],
  'a file path': ['Open launchwright/kit.json', 'Check project/plan.md', 'It lives in app/src/', 'Open the project/ folder', 'Go to ./app', 'See ../notes', 'Open ~/Documents/app', 'Open /Users/me/app', 'Open .github/workflows', 'Open .claude/settings.json', 'See status/pieces/P1.json.'],
  'a file name': ['Edit app.json now', 'Open SKILL.md', 'The mockup.html page', 'It holds a .env file', 'Read README.md, then go', 'Check eas.yml', 'Look in .gitignore'],
  'code': ['Run `npm install`', 'Type `yes`', 'Then a && b', 'Use ${KEY}', 'Call start()', 'x => y'],
  'a command-line flag': ['Use --strict', 'Add --type expo'],
  'an environment name': ['Set NTFY_TOPIC there', 'Put it in EXPO_TOKEN'],
  'a command-line tool': ['Run npm install', 'Then npx expo start', 'Type eas build', 'Use git status', 'Run node scripts/status.mjs show', 'Use brew install node', 'Try curl -s'],
  'a git word': ['I pushed a commit to your branch', 'The build pushes each step', 'Commit it', 'Merge it', 'We merged the change', 'Rebase first', 'Open a pull request', 'Pull the latest', 'A PR is ready', 'Two PRs', 'the repo is ready', 'Make a repository', 'All repositories', 'See the diff', 'Tap Branch', 'at HEAD', 'its SHA', 'Save it with git'],
};
for (const [kind, lines] of Object.entries(FOUND)) {
  for (const line of lines) {
    const got = findings(line);
    check(`finds ${kind}: ${line}`, got.some((f) => f.kind === kind || (kind === 'a git word' && f.kind === 'a command-line tool' && /git/.test(f.text))), JSON.stringify(got));
  }
}

// Each line must be left alone.
const CLEAN = [
  'Launchwright isn\'t set up here yet. Setup happens once, on a computer, and then everything works from your phone.',
  '• Tell me what setup involves *(recommended: so you know what to expect)*',
  '**Where:** expo.dev, then Account settings, then Access tokens',
  '**Where:** claude.ai/code, then Settings',
  'Open https://github.com/settings/installations to see it',
  'Install ntfy and subscribe at ntfy.sh/your-channel',
  'Get push notifications on your phone',
  'Tap "Merge pull request" on GitHub',
  'Choose “All repositories”, then Save',
  'Sign in to GitHub, then Settings, then Applications',
  'Settings > Plugins',
  'and/or, 24/7, yes/no, a C/C++ app, 50/50',
  'Open Settings/Connectors',
  'TL;DR: it works. Wait... then go.',
  'Built with Node.js and Next.js',
  'Pantry Pal: on track for Dec 4, at 9 pm',
  'Here\'s what I heard:',
  '• A pantry app for busy parents',
  'Press the big green button? No: tap it.',
  'The page opens on your phone in 2 seconds (about 1/2 a minute on a slow connection)',
  'Your test version is ready. Tap the link to install it.',
  'A checkout screen and a recipe stash, like a clone of a cookbook',
  '',
];
for (const line of CLEAN) {
  const got = findings(line);
  check(`leaves alone: ${line || '(empty line)'}`, got.length === 0, JSON.stringify(got));
}

// Which lines count as the user's.
{
  const text = ['Plain instruction with `launchwright/kit.json`.', '> A user line', '  > An indented user line', '```', '> inside a code block', '```', '>', 'Not quoted /plugin'].join('\n');
  const got = userLines(text);
  check('only quoted lines outside code blocks are the user\'s', got.length === 3 && got[0].line === 2 && got[1].text === 'An indented user line' && got[2].text === '', JSON.stringify(got));
}

{
  const text = ['> Before', '<!-- for:local -->', '> Run git clone in a folder', '<!-- /for:local -->', '<!-- not:local -->', '> After', '<!-- /not:local -->'].join('\n');
  const got = userLines(text);
  check('lines only the computer versions ship are skipped', got.length === 2 && got[0].text === 'Before' && got[1].text === 'After', JSON.stringify(got));
}

// The whole check, on this plugin and on scratch copies.
const run = (root) => spawnSync(process.execPath, [CHECK, ...(root ? ['--root', root] : [])], { encoding: 'utf8', cwd: '/' });
{
  const r = run();
  check('this plugin passes, run from any folder', r.status === 0 && /Phone words ok: \d+ lines/.test(r.stdout), r.stdout + r.stderr);
}
let copies = 0;
const copy = (change) => {
  const dir = join(scratch, `copy-${++copies}`);
  for (const part of ['skills', 'agents', 'templates']) cpSync(join(ROOT, part), join(dir, part), { recursive: true });
  change(dir);
  return dir;
};
{
  const r = run(copy((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\n> Type /plugin, then open launchwright/kit.json and commit it.\n')));
  check('a bad user line in a skill fails, with each finding and its line', r.status === 1 && /skills\/launchwright\/SKILL\.md:\d+: a slash command, "\/plugin"/.test(r.stdout) && /a file path, "launchwright\/kit\.json"/.test(r.stdout) && /a git word, "commit"/.test(r.stdout), r.stdout);
}
{
  const r = run(copy((d) => appendFileSync(join(d, 'templates/project/AGENTS.md'), '\n> Your repo is ready.\n')));
  check('a bad user line in the kit\'s templates fails', r.status === 1 && /templates\/project\/AGENTS\.md:\d+: a git word, "repo"/.test(r.stdout), r.stdout);
}
{
  const r = run(copy((d) => appendFileSync(join(d, 'agents/coordinator.md'), '\n> Set NTFY_TOPIC first.\n')));
  check('a bad user line in an agent fails', r.status === 1 && /agents\/coordinator\.md:\d+: an environment name/.test(r.stdout), r.stdout);
}
{
  const r = run(copy((d) => appendFileSync(join(d, 'skills/launchwright/SKILL.md'), '\nRun `node launchwright/scripts/status.mjs show` and commit /plugin.\n')));
  check('instructions to Claude (not quoted) are left alone', r.status === 0, r.stdout);
}
{
  const dir = join(scratch, 'no-user-lines');
  mkdirSync(join(dir, 'skills', 'x'), { recursive: true });
  writeFileSync(join(dir, 'skills', 'x', 'SKILL.md'), '---\nname: x\ndescription: X.\n---\nNo quoted lines.\n');
  const r = run(dir);
  check('no user lines at all fails loudly', r.status === 1 && /No lines the user sees were found/.test(r.stdout), r.stdout);
}
{
  const dir = join(scratch, 'empty');
  mkdirSync(dir);
  const r = run(dir);
  check('a folder with nothing to check is refused', r.status === 2 && /Nothing to check/.test(r.stdout), r.stdout);
}

rmSync(scratch, { recursive: true, force: true });
if (failures.length) {
  console.log(`${failures.length} of ${failures.length + passed} cases failed:`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`check-phone-words: all ${passed} cases passed.`);
