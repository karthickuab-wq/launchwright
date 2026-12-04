#!/usr/bin/env node
// The test for scripts/kit.mjs. For each project type (expo, web, existing, home) it sets up the kit
// in a scratch folder, adds an app, project files and status files, then updates the kit to a newer
// version and shows the app, project/ and status/ untouched. It also checks the refusals and the
// one-tap update branch (open point O7). For a phone or web app it checks the app starter and its Expo
// workflows land where spec section 2.5 says, that the app folder's own check passes, and that the
// guard the kit set up refuses the workflows to agents but lets them work on the app.
// Usage: node scripts/kit-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages. Needs git for the branch case.

import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
const KIT = join(ROOT, 'scripts', 'kit.mjs');
const scratch = mkdtempSync(join(tmpdir(), 'kit-test-'));
// Gone even if the test crashes: a kit project left in the temp folder changes what the guard's own test sees there.
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
const failures = [];
let passed = 0;

const check = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };
const run = (...args) => spawnSync(process.execPath, [KIT, ...args], { encoding: 'utf8' });
const write = (dir, path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };
const read = (dir, path) => readFileSync(join(dir, path), 'utf8');
const has = (dir, path) => existsSync(join(dir, path));

// A copy of the plugin's kit sources, so the test can make an older and a newer kit.
function makeKit(name, version, change) {
  const dir = join(scratch, name);
  for (const part of ['templates', 'skills', 'scripts', 'guard', '.claude-plugin']) {
    if (has(ROOT, part)) cpSync(join(ROOT, part), join(dir, part), { recursive: true });
  }
  const manifest = JSON.parse(read(dir, '.claude-plugin/plugin.json'));
  write(dir, '.claude-plugin/plugin.json', JSON.stringify({ ...manifest, version }));
  change(dir);
  return dir;
}

const oldKit = makeKit('kit-old', '0.9.0', (dir) => {
  write(dir, 'skills/old-skill/SKILL.md', '---\nname: old-skill\ndescription: Dropped in the next kit.\n---\n');
  for (const t of ['expo-app', 'web-app']) write(dir, `templates/${t}/workflows/old-flow.yml`, '# dropped in the next kit\n');
});
const newKit = makeKit('kit-new', '0.10.0', (dir) => {
  write(dir, 'templates/project/AGENTS.md', `${read(dir, 'templates/project/AGENTS.md')}\nA rule added in kit 0.10.0.\n`);
  write(dir, 'templates/project/project/plan.md', '# A new plan template that must not reach existing projects\n');
  write(dir, 'templates/project/launchwright/kit.json', JSON.stringify({ ...JSON.parse(read(dir, 'templates/project/launchwright/kit.json')), newSetting: 'default' }));
  write(dir, 'skills/new-skill/SKILL.md', '---\nname: new-skill\ndescription: Added in the next kit.\n---\n');
  for (const t of ['expo-app', 'web-app']) {
    // A changed and a new workflow reach the project; a changed starter file must not reach the app.
    for (const f of readdirSync(join(dir, `templates/${t}/workflows`))) write(dir, `templates/${t}/workflows/${f}`, `${read(dir, `templates/${t}/workflows/${f}`)}# changed in kit 0.10.0\n`);
    write(dir, `templates/${t}/workflows/new-flow.yml`, '# added in kit 0.10.0\n');
    write(dir, `templates/${t}/src/config.ts`, `${read(dir, `templates/${t}/src/config.ts`)}// changed in kit 0.10.0, never reaches an app\n`);
  }
});

// The starter's files, as the kit copies them: { app: {rel: text}, workflows: {name: text} }.
function starterOf(kitDir, type) {
  const root = join(kitDir, 'templates', `${type}-app`);
  const out = { app: {}, workflows: {} };
  const visit = (rel) => {
    const full = join(root, rel);
    if (statSync(full).isDirectory()) return readdirSync(full).sort().forEach((n) => visit(rel ? `${rel}/${n}` : n));
    if (rel.startsWith('workflows/')) out.workflows[rel.slice('workflows/'.length)] = readFileSync(full, 'utf8');
    else out.app[rel] = readFileSync(full, 'utf8');
  };
  visit('');
  return out;
}
const listDir = (dir, path) => (existsSync(join(dir, path)) ? readdirSync(join(dir, path)).sort() : []);

// Every file under the given folders, with a hash of its content.
function snapshot(dir, paths) {
  const out = {};
  const visit = (rel) => {
    const full = join(dir, rel);
    if (!existsSync(full)) return;
    if (statSync(full).isDirectory()) readdirSync(full).sort().forEach((name) => visit(join(rel, name)));
    else out[rel] = createHash('sha256').update(readFileSync(full)).digest('hex');
  };
  paths.forEach(visit);
  return out;
}

// The app before setup (an existing app), or the app's own work after it (a new phone or web app,
// whose folder setup fills with the starter).
const APPS = {
  expo: { 'app/App.tsx': 'export default function App() {}\n', 'app/package.json': '{"name":"pantry-pal"}\n' },
  web: { 'app/index.html': '<!doctype html><title>Pantry Pal</title>\n', 'app/package.json': '{"name":"pantry-pal-web"}\n' },
  existing: { 'package.json': '{"name":"their-app"}\n', 'src/index.js': 'console.log("hi");\n', 'README.md': '# Their app\n',
    'CLAUDE.md': '# Their own rules\nKeep this line.\n', 'AGENTS.md': '# Their agents file\nKeep this too.\n' },
  home: {},
};

for (const type of Object.keys(APPS)) {
  const repo = join(scratch, `repo-${type}`);
  mkdirSync(repo);
  const newApp = type === 'expo' || type === 'web';
  if (!newApp) for (const [path, text] of Object.entries(APPS[type])) write(repo, path, text);

  const setup = run('setup', repo, '--type', type, '--name', 'Pantry Pal', '--time-zone', 'America/Chicago', '--review-window', 'evenings', '--from', oldKit);
  check(`${type}: setup runs`, setup.status === 0, setup.stderr);
  const kitJson = JSON.parse(read(repo, 'launchwright/kit.json'));
  check(`${type}: kit.json has the type`, kitJson.type === type);
  check(`${type}: kit.json has the version`, kitJson.kitVersion === '0.9.0');
  check(`${type}: kit.json has the settings`, kitJson.timeZone === 'America/Chicago' && kitJson.reviewWindow === 'evenings' && kitJson.name === 'Pantry Pal');
  check(`${type}: kit.json has the app's place`, kitJson.appPath === { expo: 'app', web: 'app', existing: '.', home: null }[type]);
  for (const path of ['AGENTS.md', 'CLAUDE.md', 'project/description.md', 'project/plan.json', 'project/store/listing.md', 'mockup/README.md',
    'launchwright/skills/launchwright/SKILL.md', 'launchwright/skills/old-skill/SKILL.md', 'launchwright/kit-files.json']) {
    check(`${type}: setup made ${path}`, has(repo, path));
  }
  check(`${type}: ideas/ only in the home repo`, has(repo, 'ideas/README.md') === (type === 'home'));
  // The automatic-merge workflow: at the repo's top, in every app but not the home, as a kit file.
  const autoMerge = '.github/workflows/launchwright-auto-merge.yml';
  check(`${type}: the merge workflow ${type === 'home' ? 'stays out of the home' : 'is at the top of the repo'}`, has(repo, autoMerge) === (type !== 'home')
    && (type === 'home' || read(repo, autoMerge) === read(oldKit, 'templates/github/workflows/launchwright-auto-merge.yml')));
  check(`${type}: the merge workflow is a kit file`, (autoMerge in JSON.parse(read(repo, 'launchwright/kit-files.json')).files) === (type !== 'home'));
  check(`${type}: the merge gate is in the kit's scripts`, has(repo, 'launchwright/scripts/merge-gate.mjs'));
  // The iPhone permission check (D-46): the kit's script and the Expo starter's own check beside it, in every
  // project, so an app made before the check (or an existing app, with no starter) runs the current one.
  check(`${type}: the iPhone permission check is in the kit's scripts, the starter's check beside it`, has(repo, 'launchwright/scripts/check-ios.mjs')
    && ['check-starter.mjs', 'apply-design.mjs'].every((f) => read(repo, `launchwright/scripts/${f}`) === read(oldKit, `templates/expo-app/scripts/${f}`)));
  // The plan's rules check (D-61): in every project's kit, with the findings file it reads.
  check(`${type}: the plan's rules check is in the kit's scripts, and the findings file is in the project folder`, has(repo, 'launchwright/scripts/check-plan-rules.mjs') && has(repo, 'project/findings.md'));
  check(`${type}: merges is empty unless given`, kitJson.merges === null);
  check(`${type}: CLAUDE.md imports AGENTS.md`, read(repo, 'CLAUDE.md').includes('\n@AGENTS.md\n'));
  // Version 1 first (D-45): the plan starts with an empty core job and Later list, and the rules say it.
  const v1 = JSON.parse(read(repo, 'project/plan.json')).version1;
  check(`${type}: the plan has the core job and the Later list`, v1 && v1.coreJob === null && Array.isArray(v1.includes) && Array.isArray(v1.later) && !v1.later.length);
  check(`${type}: the rules hold version 1 first`, /\*\*Version 1 first\.\*\*/.test(read(repo, 'AGENTS.md')) && read(repo, 'AGENTS.md').includes('launchwright/skills/build-plan/SKILL.md, section 3'));
  check(`${type}: the rules hold every send until no Later idea is unfinished`, read(repo, 'AGENTS.md').includes("status script's send-check refuses") && read(repo, 'AGENTS.md').includes('no [reviewed] marker while an idea is building'));
  if (type === 'existing') {
    check('existing: its own CLAUDE.md lines kept', read(repo, 'CLAUDE.md').startsWith('# Their own rules\nKeep this line.\n'));
    check('existing: its own AGENTS.md lines kept', read(repo, 'AGENTS.md').startsWith('# Their agents file\nKeep this too.\n'));
  }

  // P3.Z.fix1: the app starter and its Expo workflows (spec section 2.5).
  const manifestOf = () => JSON.parse(read(repo, 'launchwright/kit-files.json')).files;
  if (newApp) {
    const starter = starterOf(oldKit, type);
    const wrong = Object.keys(starter.app).filter((rel) => !has(repo, `app/${rel}`) || read(repo, `app/${rel}`) !== starter.app[rel]);
    check(`${type}: setup put the ${type} starter in the app folder`, Object.keys(starter.app).length > 20 && !wrong.length, wrong.slice(0, 5).join(', '));
    check(`${type}: the app folder has no workflows folder of its own`, !has(repo, 'app/workflows'));
    check(`${type}: setup put the starter's workflows in app/.eas/workflows`, JSON.stringify(listDir(repo, 'app/.eas/workflows')) === JSON.stringify(Object.keys(starter.workflows).sort())
      && Object.entries(starter.workflows).every(([n, text]) => has(repo, `app/.eas/workflows/${n}`) && read(repo, `app/.eas/workflows/${n}`) === text), listDir(repo, 'app/.eas/workflows').join(', '));
    const manifest = manifestOf();
    check(`${type}: the workflows are kit files, the app's files are seeds`, Object.keys(starter.workflows).every((n) => `app/.eas/workflows/${n}` in manifest)
      && !Object.keys(manifest).some((p) => p.startsWith('app/') && !p.startsWith('app/.eas/workflows/')));
    const web = starterOf(oldKit, 'web');
    if (type === 'expo') {
      check('expo: the kit keeps the web starter for a web-only app', Object.entries(web.app).every(([rel, text]) => has(repo, `launchwright/starters/web-app/${rel}`) && read(repo, `launchwright/starters/web-app/${rel}`) === text)
        && !has(repo, 'launchwright/starters/web-app/workflows') && `launchwright/starters/web-app/package.json` in manifest);
    } else {
      check('web: the kit keeps no other starter', !has(repo, 'launchwright/starters'));
    }
    // The app folder works as it is: its own plain-Node check and script tests pass.
    for (const args of [['scripts/check-starter.mjs'], ['scripts/starter-test.mjs']]) {
      const r = spawnSync(process.execPath, args, { cwd: join(repo, 'app'), encoding: 'utf8' });
      check(`${type}: in the app folder, node ${args.join(' ')} passes`, r.status === 0, `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}`.trim().split('\n').slice(-5).join(' | '));
    }
    for (const [path, text] of Object.entries(APPS[type])) write(repo, path, text);
  } else {
    check(`${type}: no app starter or workflows`, !has(repo, 'app') && !has(repo, '.eas') && !has(repo, 'launchwright/starters'));
  }

  // The project at work: its own documents, status files, and a changed app.
  write(repo, 'project/description.md', '# Pantry Pal\nConfirmed by the user.\n');
  write(repo, 'project/plan.md', '# The approved plan\n');
  write(repo, 'status/pieces/A1.json', '{"state":"done"}\n');
  write(repo, 'mockup/index.html', '<!doctype html><title>Mockup</title>\n');
  if (type === 'home') write(repo, 'ideas/pantry-pal/description.md', '# An idea\n');
  else write(repo, type === 'existing' ? 'src/new.js' : 'app/screens/Home.tsx', 'export const x = 1;\n');
  // Someone changed a kit file by hand: the update puts it back.
  write(repo, 'launchwright/skills/launchwright/SKILL.md', 'changed by hand\n');

  const appPaths = type === 'existing' ? ['package.json', 'src', 'README.md'] : type === 'home' ? [] : ['app'];
  const kept = [...appPaths, 'project', 'status', 'mockup', 'ideas'];
  // The app's workflows are the kit's, so an update may change them; everything else must stay.
  const appOwn = (snap) => Object.fromEntries(Object.entries(snap).filter(([p]) => !p.startsWith('app/.eas/')));
  if (newApp) write(repo, 'app/.eas/workflows/test-version.yml'.replace('test-version', type === 'web' ? 'web-preview' : 'test-version'), 'changed by hand\n');
  const before = appOwn(snapshot(repo, kept));

  const dry = run('update', repo, '--from', newKit, '--dry-run');
  check(`${type}: dry run changes nothing`, dry.status === 0 && JSON.parse(read(repo, 'launchwright/kit.json')).kitVersion === '0.9.0', dry.stderr);

  const update = run('update', repo, '--from', newKit);
  check(`${type}: update runs`, update.status === 0, update.stderr);
  const after = appOwn(snapshot(repo, kept));
  check(`${type}: the app, project/ and status/ are untouched`, JSON.stringify(before) === JSON.stringify(after),
    Object.keys({ ...before, ...after }).filter((k) => before[k] !== after[k]).join(', '));
  const updated = JSON.parse(read(repo, 'launchwright/kit.json'));
  check(`${type}: update moved the version`, updated.kitVersion === '0.10.0');
  check(`${type}: update kept the user's settings`, updated.timeZone === 'America/Chicago' && updated.reviewWindow === 'evenings' && updated.type === type);
  check(`${type}: update added the new setting`, updated.newSetting === 'default');
  check(`${type}: update brought the new rule`, read(repo, 'AGENTS.md').includes('A rule added in kit 0.10.0.'));
  check(`${type}: AGENTS.md has one kit block`, read(repo, 'AGENTS.md').split('launchwright kit: start').length === 2);
  check(`${type}: update added the new skill`, has(repo, 'launchwright/skills/new-skill/SKILL.md'));
  check(`${type}: update removed the dropped skill`, !has(repo, 'launchwright/skills/old-skill/SKILL.md'));
  check(`${type}: update put back the hand-changed kit file`, read(repo, 'launchwright/skills/launchwright/SKILL.md') !== 'changed by hand\n');
  if (newApp) {
    const starter = starterOf(newKit, type);
    check(`${type}: update brought the new kit's workflows, and only those`, JSON.stringify(listDir(repo, 'app/.eas/workflows')) === JSON.stringify(Object.keys(starter.workflows).sort())
      && Object.entries(starter.workflows).every(([n, text]) => has(repo, `app/.eas/workflows/${n}`) && read(repo, `app/.eas/workflows/${n}`) === text), listDir(repo, 'app/.eas/workflows').join(', '));
    check(`${type}: update left the app's own copy of the starter alone`, has(repo, 'app/src/config.ts') && !read(repo, 'app/src/config.ts').includes('changed in kit 0.10.0'));
    if (type === 'expo') check('expo: update refreshed the kept web starter', has(repo, 'launchwright/starters/web-app/src/config.ts') && read(repo, 'launchwright/starters/web-app/src/config.ts').includes('changed in kit 0.10.0'));
  }
  if (type === 'existing') {
    check('existing: update kept its own CLAUDE.md lines', read(repo, 'CLAUDE.md').startsWith('# Their own rules\nKeep this line.\n'));
    check('existing: update kept its own AGENTS.md lines', read(repo, 'AGENTS.md').startsWith('# Their agents file\nKeep this too.\n'));
  }
  const again = run('update', repo, '--from', newKit);
  check(`${type}: a second update has nothing to do`, again.status === 0 && /nothing to change/.test(again.stdout), again.stdout + again.stderr);
}

// Refusals: setup twice, and setup over files the kit didn't make, which must change nothing.
{
  const repo = join(scratch, 'repo-clash');
  write(repo, 'project/plan.md', '# Their own plan folder\n');
  write(repo, 'index.js', 'x\n');
  const r = run('setup', repo, '--type', 'existing', '--from', oldKit);
  check('setup refuses over files it didn\'t make', r.status === 1 && /project\/plan\.md/.test(r.stderr), r.stderr);
  check('a refused setup writes nothing', !has(repo, 'AGENTS.md') && !has(repo, 'launchwright') && read(repo, 'project/plan.md') === '# Their own plan folder\n');
  check('setup refuses a type it doesn\'t know', run('setup', repo, '--type', 'flutter', '--from', oldKit).status === 2);
  check('setup refuses a made-up time zone', run('setup', join(scratch, 'repo-expo'), '--type', 'expo', '--time-zone', 'Mars/Base', '--from', oldKit).status !== 0);
  check('setup refuses where the kit is already set up', run('setup', join(scratch, 'repo-expo'), '--type', 'expo', '--from', oldKit).status === 1);
  check('update refuses where there\'s no kit', run('update', repo, '--from', newKit).status === 1);
}

// P3.Z.fix1: a new app's folder that already holds files the starter has: setup refuses, writes nothing.
{
  const repo = join(scratch, 'repo-app-clash');
  write(repo, 'app/package.json', '{"name":"someone-elses"}\n');
  const r = run('setup', repo, '--type', 'expo', '--from', oldKit);
  check('setup refuses over an app folder it didn\'t make', r.status === 1 && /app\/package\.json/.test(r.stderr), r.stderr);
  check('a refused app setup writes nothing', !has(repo, 'launchwright') && !has(repo, 'app/.eas') && read(repo, 'app/package.json') === '{"name":"someone-elses"}\n');
}

// P3.Z.fix1: the app's folder can be another one; the starter and workflows follow it.
{
  const repo = join(scratch, 'repo-app-path');
  mkdirSync(repo);
  const r = run('setup', repo, '--type', 'web', '--app-path', 'site', '--from', oldKit);
  check('--app-path puts the starter there', r.status === 0 && has(repo, 'site/package.json') && has(repo, 'site/.eas/workflows/web-preview.yml') && !has(repo, 'app'), r.stderr);
}

// P3.Z.fix1: with no --time-zone the time zone stays empty, whatever the machine's own zone (a cloud
// machine's is UTC, not the user's); the question sweep asks for it.
for (const zone of ['Asia/Tokyo', 'UTC']) {
  const repo = join(scratch, `repo-tz-${zone.replace(/\W/g, '-')}`);
  mkdirSync(repo);
  const r = spawnSync(process.execPath, [KIT, 'setup', repo, '--type', 'expo', '--from', oldKit], { encoding: 'utf8', env: { ...process.env, TZ: zone } });
  check(`no --time-zone leaves it empty (machine on ${zone})`, r.status === 0 && JSON.parse(read(repo, 'launchwright/kit.json')).timeZone === null, r.stderr);
}

// P3.Z.fix1: a phone app that turns out web only. "set up <Name>" swaps in the kept web starter and
// records type web; the next update takes the phone workflows and the kept starter away, and brings
// the web workflows.
{
  const repo = join(scratch, 'repo-switch');
  mkdirSync(repo);
  run('setup', repo, '--type', 'expo', '--from', oldKit);
  write(repo, 'launchwright/kit.json', JSON.stringify({ ...JSON.parse(read(repo, 'launchwright/kit.json')), type: 'web' }, null, 2));
  rmSync(join(repo, 'app/src'), { recursive: true, force: true });
  if (has(repo, 'launchwright/starters/web-app')) cpSync(join(repo, 'launchwright/starters/web-app'), join(repo, 'app'), { recursive: true });
  const r = run('update', repo, '--from', newKit);
  const web = starterOf(newKit, 'web');
  check('after a switch to web, update brings the web workflows and takes the phone ones away', r.status === 0
    && JSON.stringify(listDir(repo, 'app/.eas/workflows')) === JSON.stringify(Object.keys(web.workflows).sort()), r.stderr + listDir(repo, 'app/.eas/workflows').join(', '));
  check('after a switch to web, the kept web starter is gone and the app is untouched', !has(repo, 'launchwright/starters') && has(repo, 'app/src/layout.ts')
    && has(repo, 'app/src/config.ts') && !read(repo, 'app/src/config.ts').includes('changed in kit 0.10.0'));
}

// P3.Z.fix1: the guard the kit set up refuses the app's workflows to agents, and lets them work on the
// app and run its checks. Its own example cases still hold.
{
  const repo = join(scratch, 'repo-guard');
  mkdirSync(repo);
  run('setup', repo, '--type', 'expo', '--from', oldKit);
  const { guardCall } = await import(pathToFileURL(join(repo, 'launchwright/guard/guard-lib.mjs')).href);
  const app = join(repo, 'app');
  const call = (c) => guardCall({ projectDir: repo, cwd: repo, ...c });
  check('guard: an edit to the app\'s workflows is refused', call({ kind: 'edit', filePath: join(app, '.eas/workflows/test-version.yml'), content: 'x' }) !== null);
  check('guard: a new workflow in the app is refused', call({ kind: 'edit', filePath: join(app, '.eas/workflows/mine.yml'), content: 'x' }) !== null);
  check('guard: removing the app\'s workflows is refused', call({ kind: 'shell', command: 'rm -rf .eas', cwd: app }) !== null);
  check('guard: an edit to the merge workflow is refused', call({ kind: 'edit', filePath: join(repo, '.github/workflows/launchwright-auto-merge.yml'), content: 'x' }) !== null);
  check('guard: removing the merge workflow is refused', call({ kind: 'shell', command: 'rm .github/workflows/launchwright-auto-merge.yml' }) !== null);
  check('guard: an edit to the merge gate is refused', call({ kind: 'edit', filePath: join(repo, 'launchwright/scripts/merge-gate.mjs'), content: 'x' }) !== null);
  check('guard: an edit to the kept web starter is refused', call({ kind: 'edit', filePath: join(repo, 'launchwright/starters/web-app/src/config.ts'), content: 'x' }) !== null);
  for (const [what, c] of [
    ['an edit to an app screen', { kind: 'edit', filePath: join(app, 'src/app/(tabs)/index.tsx'), content: 'export default 1;\n' }],
    ['an edit to the app\'s package.json', { kind: 'edit', filePath: join(app, 'package.json'), content: '{}\n' }],
    ['reading a workflow', { kind: 'shell', command: 'cat .eas/workflows/test-version.yml', cwd: app }],
    ['the app\'s own check', { kind: 'shell', command: 'npm run check', cwd: app }],
    ['the app\'s tests', { kind: 'shell', command: 'npm test', cwd: app }],
    ['the app\'s design script', { kind: 'shell', command: 'npm run design', cwd: app }],
    ['the reviewer\'s marker commit', { kind: 'shell', command: 'git commit --allow-empty -m "in.1: reviewed, ready to go in [reviewed]"' }],
    ['reading the merge workflow', { kind: 'shell', command: 'cat .github/workflows/launchwright-auto-merge.yml' }],
  ]) {
    const why = call(c);
    check(`guard: ${what} is allowed`, why === null, why || '');
  }
  // The iPhone permission check before an iPhone build (D-46), as the skills give it: the guard lets it run, from
  // the project's top folder, and it works on the app the kit set up, an older app's own scripts or not.
  for (const command of ['node launchwright/scripts/check-ios.mjs', 'node launchwright/scripts/check-ios.mjs --dir app']) {
    const why = call({ kind: 'shell', command });
    check(`guard: the iPhone permission check (${command}) is allowed`, why === null, why || '');
  }
  const ios = (...args) => spawnSync(process.execPath, ['launchwright/scripts/check-ios.mjs', ...args], { cwd: repo, encoding: 'utf8' });
  let r = ios();
  check('iPhone check: with nothing installed it says so', r.status === 1 && /aren't installed/.test(r.stderr), r.stderr);
  write(repo, 'app/node_modules/some-sdk/ios/Photos.swift', 'let a = PHAsset.fetchAssets(with: nil)\n');
  r = ios();
  check('iPhone check: it finds the photo library in an installed package\'s iPhone code', r.status === 1 && /some-sdk \(PHAsset in ios\/Photos\.swift\)/.test(r.stderr) && /NSPhotoLibraryUsageDescription/.test(r.stderr), r.stderr);
  const appJson = JSON.parse(read(repo, 'app/app.json'));
  appJson.expo.ios.infoPlist = { NSPhotoLibraryUsageDescription: 'Pantry Pal never opens your photo library; only a library inside it could, and the app never asks it to.' };
  write(repo, 'app/app.json', JSON.stringify(appJson, null, 2));
  r = ios('--dir', 'app');
  check('iPhone check: with the reason written, it passes', r.status === 0 && /all good/.test(r.stdout), r.stderr);
  rmSync(join(repo, 'app/node_modules'), { recursive: true, force: true });
  const cases = JSON.parse(read(repo, 'launchwright/guard/guard.json')).tests;
  for (const command of cases.refused) check(`guard: its own case "${command}" is refused`, call({ kind: 'shell', command }) !== null);
  for (const command of cases.allowed) { const why = call({ kind: 'shell', command }); check(`guard: its own case "${command}" is allowed`, why === null, why || ''); }
}

// The new kit adds a file the app already has: the update refuses and changes nothing.
{
  const repo = join(scratch, 'repo-update-clash');
  mkdirSync(repo);
  run('setup', repo, '--type', 'expo', '--from', oldKit);
  write(repo, 'launchwright/skills/new-skill/SKILL.md', 'not the kit\'s\n');
  const r = run('update', repo, '--from', newKit);
  check('update refuses over a file it didn\'t make', r.status === 1 && /new-skill/.test(r.stderr), r.stderr);
  check('a refused update writes nothing', JSON.parse(read(repo, 'launchwright/kit.json')).kitVersion === '0.9.0' && has(repo, 'launchwright/skills/old-skill/SKILL.md'));
}

// A kit folder that is a link to somewhere else: the update refuses and writes nothing through it.
{
  const repo = join(scratch, 'repo-update-link');
  mkdirSync(repo);
  run('setup', repo, '--type', 'expo', '--from', oldKit);
  const elsewhere = join(scratch, 'elsewhere-skill');
  mkdirSync(elsewhere);
  writeFileSync(join(elsewhere, 'SKILL.md'), 'outside the project\n');
  rmSync(join(repo, 'launchwright/skills/launchwright'), { recursive: true });
  symlinkSync(elsewhere, join(repo, 'launchwright/skills/launchwright'));
  const r = run('update', repo, '--from', newKit);
  check('update refuses a kit file reached through a link', r.status === 1 && /through a link/.test(r.stderr), r.stderr);
  check('the refused update wrote nothing through the link', readFileSync(join(elsewhere, 'SKILL.md'), 'utf8') === 'outside the project\n'
    && JSON.parse(read(repo, 'launchwright/kit.json')).kitVersion === '0.9.0');
}

// The one-tap path: the update is committed on its own new branch, the working branch is untouched.
{
  const repo = join(scratch, 'repo-branch');
  mkdirSync(repo);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' } });
  git('init', '-q', '-b', 'main');
  run('setup', repo, '--type', 'expo', '--from', oldKit);
  write(repo, 'app/App.tsx', 'export default 1;\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'start');
  const inPlace = run('update', repo, '--from', newKit);
  check('in a git repo an update without --branch is refused', inPlace.status === 1 && /--branch/.test(inPlace.stderr), inPlace.stderr);
  check('the refused update wrote nothing', JSON.parse(read(repo, 'launchwright/kit.json')).kitVersion === '0.9.0' && git('status', '--porcelain').trim() === '');
  check('a dry run still works in a git repo', run('update', repo, '--from', newKit, '--dry-run').status === 0);
  write(repo, 'app/draft.tsx', 'not committed\n');
  const dirty = run('update', repo, '--from', newKit, '--branch', 'kit-update-0.10.0');
  check('a branch update refuses uncommitted changes', dirty.status === 1, dirty.stderr);
  rmSync(join(repo, 'app/draft.tsx'));
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
  const r = spawnSync(process.execPath, [KIT, 'update', repo, '--from', newKit, '--branch', 'kit-update-0.10.0'], { encoding: 'utf8', env });
  check('a branch update runs', r.status === 0, r.stderr);
  check('the copy is back on its working branch', git('branch', '--show-current').trim() === 'main' && git('status', '--porcelain').trim() === '');
  const tryGit = (...args) => { try { return git(...args); } catch { return ''; } };
  check('it is committed on the new branch', /kit update to 0\.10\.0/.test(tryGit('log', '-1', '--format=%s', 'kit-update-0.10.0')));
  check('the working branch is untouched', JSON.parse(git('show', 'main:launchwright/kit.json')).kitVersion === '0.9.0' && JSON.parse(read(repo, 'launchwright/kit.json')).kitVersion === '0.9.0');
  const changed = tryGit('diff', '--name-only', 'main', 'kit-update-0.10.0').trim().split('\n');
  check('the commit holds only kit files', changed.every((p) => /^(AGENTS\.md|CLAUDE\.md|launchwright\/(kit\.json|kit-files\.json|skills\/|scripts\/|guard\/|starters\/)|app\/\.eas\/workflows\/|\.github\/workflows\/|\.claude\/)/.test(p)), changed.join(', '));
  check('nothing was pushed', git('remote').trim() === '');
}

// A copy with no repo of its own, inside another repo: --branch is refused, and the outer repo gets no
// branch, no commit and no push (D-86).
{
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
  const remote = join(scratch, 'outer-remote.git');
  const outer = join(scratch, 'outer');
  mkdirSync(outer);
  const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  git(scratch, 'init', '-q', '--bare', '-b', 'main', remote);
  git(outer, 'init', '-q', '-b', 'main');
  write(outer, 'README.md', 'the outer repo\n');
  git(outer, 'add', '-A');
  git(outer, 'commit', '-q', '-m', 'outer');
  git(outer, 'remote', 'add', 'origin', remote);
  git(outer, 'push', '-q', 'origin', 'main');
  const head = git(outer, 'rev-parse', 'HEAD');
  const nested = join(outer, 'nested');
  mkdirSync(nested);
  check('a copy inside another repo still sets up', run('setup', nested, '--type', 'expo', '--from', oldKit).status === 0);
  const plain = spawnSync(process.execPath, [KIT, 'update', nested, '--from', newKit], { encoding: 'utf8', env });
  check('an update without --branch in a copy inside another repo is refused (O7)', plain.status === 1 && /--branch/.test(plain.stderr), plain.stderr);
  check('the refused update wrote nothing', JSON.parse(read(nested, 'launchwright/kit.json')).kitVersion === '0.9.0' && git(outer, 'status', '--porcelain') === '?? nested/');
  const r = spawnSync(process.execPath, [KIT, 'update', nested, '--from', newKit, '--branch', 'kit-update-0.10.0'], { encoding: 'utf8', env });
  check('a branch update in a copy with no repo of its own is refused', r.status === 1 && /git repo of its own/.test(r.stderr), r.stderr);
  check('the refused branch update wrote nothing', JSON.parse(read(nested, 'launchwright/kit.json')).kitVersion === '0.9.0');
  check('the outer repo has no new commit or branch', git(outer, 'rev-parse', 'HEAD') === head && git(outer, 'branch', '--format=%(refname:short)') === 'main' && git(outer, 'branch', '--show-current') === 'main');
  check('nothing was pushed to the outer repo\'s remote', git(remote, 'rev-parse', 'main') === head && git(remote, 'for-each-ref', '--format=%(refname)') === 'refs/heads/main');
}

// The one branch agents push to is set at setup, for an app whose main branch may deploy when pushed to.
{
  const guardOf = (repo) => JSON.parse(read(repo, 'launchwright/guard/guard.json')).workingBranch;
  const fresh = (name) => { const repo = join(scratch, name); mkdirSync(repo); return repo; };
  const plain = fresh('repo-wb-default');
  run('setup', plain, '--type', 'expo', '--from', oldKit);
  check('the working branch is main unless given', guardOf(plain) === 'main');
  const own = fresh('repo-wb-own');
  check('--working-branch sets it', run('setup', own, '--type', 'existing', '--working-branch', 'launchwright-work', '--from', oldKit).status === 0 && guardOf(own) === 'launchwright-work');
  const none = fresh('repo-wb-none');
  check('--working-branch none leaves pushing to the user', run('setup', none, '--type', 'existing', '--working-branch', 'none', '--from', oldKit).status === 0 && guardOf(none) === null);
  const bad = fresh('repo-wb-bad');
  check('a branch name with spaces is refused, and nothing written', run('setup', bad, '--type', 'existing', '--working-branch', 'my branch', '--from', oldKit).status === 2 && !has(bad, 'launchwright/kit.json'));
  // P3.R6.fix1: a branch named after a folder the guard protects reads like that folder.
  for (const name of ['launchwright', 'status', 'Launchwright', 'status/fix']) {
    const clash = fresh(`repo-wb-${name.replace(/\W/g, '-')}`);
    const r = run('setup', clash, '--type', 'existing', '--working-branch', name, '--from', oldKit);
    check(`a working branch named ${name} is refused, and nothing written`, r.status === 2 && /folder the guard protects/.test(r.stderr + r.stdout) && !has(clash, 'launchwright/kit.json'));
  }
  check('--working-branch is for setup only', run('update', plain, '--working-branch', 'x', '--from', newKit).status === 2);
}

// appHomes: the home project's answer to who sets up each new app's home (name-and-home, section 6).
{
  const fresh = (name) => { const d = join(scratch, name); mkdirSync(d); return d; };
  const homesOf = (dir) => JSON.parse(read(dir, 'launchwright/kit.json')).appHomes;
  const unset = fresh('repo-homes-unset');
  check('appHomes is empty unless given', run('setup', unset, '--type', 'home', '--from', oldKit).status === 0 && homesOf(unset) === null);
  for (const value of ['automatic', 'self']) {
    const home = fresh(`repo-homes-${value}`);
    const r = run('setup', home, '--type', 'home', '--app-homes', value, '--from', oldKit);
    check(`--app-homes ${value} is recorded`, r.status === 0 && homesOf(home) === value, r.stderr);
    const u = run('update', home, '--from', newKit);
    check(`an update keeps appHomes ${value}`, u.status === 0 && homesOf(home) === value && JSON.parse(read(home, 'launchwright/kit.json')).kitVersion === '0.10.0', u.stderr);
  }
  const bad = fresh('repo-homes-bad');
  check('an unknown --app-homes is refused, and nothing written', run('setup', bad, '--type', 'home', '--app-homes', 'sometimes', '--from', oldKit).status === 2 && !has(bad, 'launchwright/kit.json'));
  const app = fresh('repo-homes-app');
  check('--app-homes is for the home project only', run('setup', app, '--type', 'expo', '--app-homes', 'automatic', '--from', oldKit).status === 2 && !has(app, 'launchwright/kit.json'));
  check('--app-homes is for setup only', run('update', unset, '--app-homes', 'self', '--from', newKit).status === 2);
  // An older home's kit.json, from before the setting, gets it empty from its next update.
  const older = fresh('repo-homes-older');
  run('setup', older, '--type', 'home', '--from', oldKit);
  const settings = JSON.parse(read(older, 'launchwright/kit.json'));
  delete settings.appHomes;
  write(older, 'launchwright/kit.json', `${JSON.stringify(settings, null, 2)}\n`);
  check('an update adds appHomes, empty, to an older home', run('update', older, '--from', newKit).status === 0 && homesOf(older) === null && 'appHomes' in JSON.parse(read(older, 'launchwright/kit.json')));
}

// merges: the user's answer to whether reviewed work goes into main by itself (setup step 8).
{
  const fresh = (name) => { const d = join(scratch, name); mkdirSync(d); return d; };
  const mergesOf = (dir) => JSON.parse(read(dir, 'launchwright/kit.json')).merges;
  for (const [type, value] of [['home', 'automatic'], ['existing', 'automatic'], ['expo', 'self'], ['web', 'automatic']]) {
    const dir = fresh(`repo-merges-${type}-${value}`);
    const r = run('setup', dir, '--type', type, '--merges', value, '--from', oldKit);
    check(`--merges ${value} is recorded (${type})`, r.status === 0 && mergesOf(dir) === value, r.stderr);
    const u = run('update', dir, '--from', newKit);
    check(`an update keeps merges ${value} (${type})`, u.status === 0 && mergesOf(dir) === value && JSON.parse(read(dir, 'launchwright/kit.json')).kitVersion === '0.10.0', u.stderr);
  }
  const bad = fresh('repo-merges-bad');
  check('an unknown --merges is refused, and nothing written', run('setup', bad, '--type', 'existing', '--merges', 'always', '--from', oldKit).status === 2 && !has(bad, 'launchwright/kit.json'));
  check('--merges is for setup only', run('update', join(scratch, 'repo-merges-home-automatic'), '--merges', 'self', '--from', newKit).status === 2);
  const older = fresh('repo-merges-older');
  run('setup', older, '--type', 'existing', '--from', oldKit);
  const settings = JSON.parse(read(older, 'launchwright/kit.json'));
  delete settings.merges;
  write(older, 'launchwright/kit.json', `${JSON.stringify(settings, null, 2)}\n`);
  check('an update adds merges, empty, to an older project', run('update', older, '--from', newKit).status === 0 && mergesOf(older) === null && 'merges' in JSON.parse(read(older, 'launchwright/kit.json')));
}

rmSync(scratch, { recursive: true, force: true });
if (failures.length) {
  console.log(`${failures.length} of ${failures.length + passed} kit checks failed:`);
  for (const f of failures) console.log(`  ${f}`);
  process.exit(1);
}
console.log(`Kit test ok: ${passed} checks passed.`);
