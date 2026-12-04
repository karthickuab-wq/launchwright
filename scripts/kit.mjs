#!/usr/bin/env node
// Sets up the Launchwright kit in a repo, and updates it later (spec section 3).
//
//   node scripts/kit.mjs setup <repo> --type expo|web|existing|home [--name "<name>"]
//                         [--time-zone <IANA zone>] [--review-window "<when>"] [--app-path <dir>]
//                         [--working-branch <branch>|none] [--app-homes automatic|self] [--merges automatic|self]
//   node scripts/kit.mjs update <repo> [--dry-run] [--branch <new branch name>]
//   Both take --from <plugin folder> to use a kit other than the one this script sits in.
//
// What belongs to whom:
// - Kit files: the kit's rules block in AGENTS.md and CLAUDE.md, launchwright/skills/,
//   launchwright/scripts/, launchwright/guard/ (except guard.json) and .claude/. An update replaces them.
//   In AGENTS.md and CLAUDE.md the kit owns only the part between its two markers, so an existing
//   app's own rules in those files are kept.
// - Seed files: the project/ templates, mockup/ and ideas/ notes, and launchwright/guard/guard.json.
//   Written once at setup, never again.
// - The app starter (spec section 2.5): for --type expo or web, setup writes templates/expo-app or
//   templates/web-app into the app's folder (appPath) as seed files, all but its workflows/ folder.
//   The starter's workflows go into <appPath>/.eas/workflows as kit files: only setup or an update
//   writes them, and the guard refuses them to agents. A phone app's kit also keeps the web starter
//   in launchwright/starters/web-app (kit files), for "set up <Name>" to swap in when the app turns
//   out to be web only; the update after that type change brings the web workflows.
// - The app's GitHub workflow (spec section 3, "Automatic merges"): for an app (expo, web or existing,
//   not the home), templates/github/ goes to the repo's top .github/ folder as kit files, since GitHub
//   reads workflows only there, whatever the app's folder. The guard refuses .github/ to agents.
// - launchwright/kit.json: the user's settings. An update changes only kitVersion and adds new
//   settings with their defaults.
// - Everything else, including the app (but for its .eas/workflows), project/ and status/, is never
//   written by an update.
//
// The time zone is left empty unless --time-zone gives it: a cloud machine's own zone is UTC, not
// the user's, and the question sweep asks for it when it's empty.
//
// --app-homes records, in a home project, the user's answer to setup's question about each new
// app's home (kit.json's appHomes): automatic, where Claude sets up each new app inside the home
// project, or self, where the user makes each app a project of its own. Empty unless given; the
// name-and-home skill asks when it's empty. The setup assistant may record it with a file edit instead.
//
// A repo where the kit is set up is guarded, and the guard refuses edits to the kit's own files.
// So an update runs outside the guarded session (open point O7): with --branch it is made on a new
// branch and committed there, nothing pushed, so it reaches the user as a pull request they accept
// with one tap on GitHub. The copy is then back on the branch it was on. In a git repo an update
// needs --branch (or --dry-run), so it never lands on the working branch without the user's tap.
//
// --merges records the user's answer to setup's question about finished work (kit.json's merges):
// automatic, where the app's GitHub workflow puts reviewed work into main by itself once every check
// passes, or self, where the user taps Merge each time. Empty unless given; the setup assistant asks it
// in the home project, an app copies the home's answer, and it's asked the first time it matters when
// it's empty. Store sends and production releases wait for the user's Approve tap on Expo either way.
//
// --working-branch sets the one branch agents push to (guard.json's workingBranch; "main" unless
// given). An agent can't change it later, so an app the user already has, whose main branch may
// deploy when pushed to, gets it at setup: its own branch, or none (only the user pushes).
//
// Setup and update check every write first, and change nothing if any would clash with a file the
// kit didn't make. Exit code: 0 done, 1 refused (the reason is printed), 2 a usage mistake.
// Plain Node 20+, no packages.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { protectedTops } from '../guard/guard-lib.mjs';

const TYPES = ['expo', 'web', 'existing', 'home'];
// kit.json's appHomes: who sets up each new app's home (the name-and-home skill, section 6).
const APP_HOMES = ['automatic', 'self'];
// kit.json's merges: whether reviewed work goes into main by itself (templates/github/workflows/).
const MERGES = ['automatic', 'self'];
// The app's GitHub workflows, for every project type but the home.
const GITHUB_TEMPLATES = 'github';
const GITHUB_TYPES = ['expo', 'web', 'existing'];
const KIT_JSON = 'launchwright/kit.json';
const MANIFEST = 'launchwright/kit-files.json';
const GUARD_SETTINGS = 'launchwright/guard/guard.json';
const BLOCK_FILES = ['AGENTS.md', 'CLAUDE.md'];
const SEED_FOLDERS = ['project/', 'mockup/', 'ideas/'];
// Folders an update never writes in, whatever the kit holds.
const NEVER_UPDATE = ['project/', 'status/', 'app/', 'mockup/', 'ideas/'];
// The app starters, by project type, and what each one's folder leaves out of a copy.
const STARTERS = { expo: 'expo-app', web: 'web-app' };
const STARTER_SKIP = new Set(['node_modules', '.expo', 'dist', 'web-build', 'test-results', 'playwright-report', 'coverage']);
// Starters the kit keeps in its own folder, for a later change of type (spec section 2.5).
const KEPT_STARTERS = { expo: ['web'] };
const keptFolder = (type) => `launchwright/starters/${STARTERS[type]}`;
export const workflowsFolder = (appPath) => posix.join(appPath, '.eas', 'workflows');
// The plugin's scripts that go into every project's kit, and the ones only some versions of the
// plugin hold (buildkit/editions in the source), copied when they're there.
const KIT_SCRIPTS = ['status.mjs', 'render-status.mjs', 'check-page.mjs', 'check-refs.mjs', 'merge-gate.mjs', 'piece.mjs', 'check-ios.mjs', 'check-plan-rules.mjs', 'check-store.mjs', 'app-runs.mjs', 'app-runs.spec.mjs'];
// The Expo starter's own check and the file it reads its theme rules from, copied beside check-ios.mjs, which
// runs its iPhone permission part on any app the kit looks after (D-46): one source, the starter's.
const STARTER_CHECK = ['check-starter.mjs', 'apply-design.mjs'];
const OPTIONAL_KIT_SCRIPTS = [];
const START = '<!-- launchwright kit: start. This part is changed only by a kit update. -->';
const END = '<!-- launchwright kit: end -->';

class Refusal extends Error {}
class Usage extends Error {}

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const toPosix = (p) => p.split(sep).join('/');

function walk(root, rel = '', skip = new Set()) {
  const full = join(root, rel);
  if (!existsSync(full)) return [];
  if (!statSync(full).isDirectory()) return [rel];
  return readdirSync(full).sort().filter((name) => !skip.has(name)).flatMap((name) => walk(root, rel ? join(rel, name) : name, skip));
}

function safeTarget(path) {
  const clean = posix.normalize(path);
  if (clean.startsWith('../') || clean === '..' || posix.isAbsolute(clean)) throw new Error(`unsafe path ${path}`);
  return clean;
}

// Everything the kit holds, read from the plugin folder.
export function readKit(from) {
  const files = [];
  const missing = [];
  const add = (target, source, role) => files.push({ path: safeTarget(target), content: readFileSync(source), role });

  const templates = join(from, 'templates', 'project');
  if (!existsSync(join(templates, 'AGENTS.md'))) throw new Usage(`no kit templates in ${from}`);
  for (const rel of walk(templates).map(toPosix)) {
    const role = BLOCK_FILES.includes(rel) ? 'block'
      : rel === KIT_JSON ? 'settings'
      : rel === GUARD_SETTINGS || SEED_FOLDERS.some((f) => rel.startsWith(f)) ? 'seed'
      : 'kit';
    add(rel, join(templates, rel), role);
  }
  for (const rel of walk(join(from, 'skills')).map(toPosix)) add(`launchwright/skills/${rel}`, join(from, 'skills', rel), 'kit');
  for (const name of KIT_SCRIPTS) {
    const source = join(from, 'scripts', name);
    if (existsSync(source)) add(`launchwright/scripts/${name}`, source, 'kit');
    else missing.push(`scripts/${name}`);
  }
  for (const name of OPTIONAL_KIT_SCRIPTS) {
    const source = join(from, 'scripts', name);
    if (existsSync(source)) add(`launchwright/scripts/${name}`, source, 'kit');
  }
  for (const name of STARTER_CHECK) {
    const source = join(from, 'templates', 'expo-app', 'scripts', name);
    if (existsSync(source)) add(`launchwright/scripts/${name}`, source, 'kit');
    else missing.push(`templates/expo-app/scripts/${name}`);
  }
  const guard = walk(join(from, 'guard')).map(toPosix).filter((rel) => !/(^|[-.])test\b/.test(rel));
  if (!guard.length) missing.push('guard/');
  for (const rel of guard) add(`launchwright/guard/${rel}`, join(from, 'guard', rel), rel === 'guard.json' ? 'seed' : 'kit');

  // The app starters: the app's own files, and the workflows that go into its .eas/workflows.
  const starters = {};
  for (const [type, folder] of Object.entries(STARTERS)) {
    const dir = join(from, 'templates', folder);
    if (!existsSync(join(dir, 'package.json'))) { missing.push(`templates/${folder}/`); continue; }
    const app = [];
    const workflows = [];
    for (const rel of walk(dir, '', STARTER_SKIP).map(toPosix)) {
      const content = readFileSync(join(dir, rel));
      if (rel.startsWith('workflows/')) workflows.push({ name: rel.slice('workflows/'.length), content });
      else app.push({ rel, content });
    }
    starters[type] = { app, workflows };
  }

  // The app's GitHub workflows, written to the repo's top .github/ folder.
  const githubDir = join(from, 'templates', GITHUB_TEMPLATES);
  const github = walk(githubDir).map(toPosix).map((rel) => ({ rel, content: readFileSync(join(githubDir, rel)) }));
  if (!github.length) missing.push(`templates/${GITHUB_TEMPLATES}/`);

  let version = '0.0.0-dev';
  const manifest = join(from, '.claude-plugin', 'plugin.json');
  if (existsSync(manifest)) version = JSON.parse(readFileSync(manifest, 'utf8')).version || version;
  return { version, files, starters, github, missing };
}

// The files a project of this type gets from the app starters, where its settings put them: the
// starter's app files (seed) and workflows (kit) in the app's folder, and any starter the kit keeps.
export function appFiles(kit, { type, appPath }) {
  const out = [];
  const starter = kit.starters?.[type];
  if (starter && appPath) {
    for (const f of starter.app) out.push({ path: safeTarget(posix.join(appPath, f.rel)), content: f.content, role: 'seed' });
    for (const w of starter.workflows) out.push({ path: safeTarget(posix.join(workflowsFolder(appPath), w.name)), content: w.content, role: 'kit' });
  }
  if (GITHUB_TYPES.includes(type)) {
    for (const g of kit.github ?? []) out.push({ path: safeTarget(posix.join('.github', g.rel)), content: g.content, role: 'kit' });
  }
  for (const kept of KEPT_STARTERS[type] ?? []) {
    for (const f of kit.starters?.[kept]?.app ?? []) out.push({ path: `${keptFolder(kept)}/${f.rel}`, content: f.content, role: 'kit' });
  }
  return out;
}

const blockOf = (content) => `${START}\n${content.toString('utf8').trimEnd()}\n${END}\n`;

// Puts the kit's block into a file's text: replaces the old block, or adds it at the end.
function withBlock(existing, content) {
  const block = blockOf(content);
  if (existing == null) return { text: block, how: 'new' };
  const start = existing.indexOf(START);
  const end = existing.indexOf(END, start);
  if (start !== -1 && end !== -1) {
    return { text: existing.slice(0, start) + block + existing.slice(end + END.length).replace(/^\n/, ''), how: 'replaced' };
  }
  return { text: `${existing.trimEnd()}\n\n${block}`, how: 'added' };
}

function checkTimeZone(zone) {
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { throw new Usage(`"${zone}" isn't a time zone (use a name like Europe/London)`); }
}

const readText = (repo, path) => (existsSync(join(repo, path)) ? readFileSync(join(repo, path), 'utf8') : null);

// Works out every write, and refuses before writing anything if one would clash.
export function planSetup(repo, kit, opts) {
  if (!TYPES.includes(opts.type)) throw new Usage(`--type must be one of ${TYPES.join(', ')}`);
  if (existsSync(join(repo, KIT_JSON))) throw new Refusal('the kit is already set up here; use update');
  if (opts.timeZone) checkTimeZone(opts.timeZone);
  if (opts.appHomes !== undefined && !APP_HOMES.includes(opts.appHomes)) throw new Usage(`--app-homes must be one of ${APP_HOMES.join(', ')}`);
  if (opts.appHomes !== undefined && opts.type !== 'home') throw new Usage('--app-homes is for the home project (--type home)');
  if (opts.merges !== undefined && !MERGES.includes(opts.merges)) throw new Usage(`--merges must be one of ${MERGES.join(', ')}`);
  const appPath = opts.type === 'home' ? null : opts.type === 'existing' ? (opts.appPath || '.') : (opts.appPath || 'app');
  if (appPath && appPath !== '.') safeTarget(appPath);
  const branch = opts.workingBranch;
  if (branch !== undefined && branch !== 'none' && !/^(?!-)(?!.*\.\.)[A-Za-z0-9._/-]{1,100}$/.test(branch)) throw new Usage(`"${branch}" isn't a branch name (or none)`);
  // A working branch named after a folder the guard protects (`launchwright`, `status`) reads like
  // that folder in git commands: refused, so the existing-app path doesn't stop at its first push.
  if (branch !== undefined && branch !== 'none') {
    const guardFile = kit.files.find((f) => f.path === GUARD_SETTINGS);
    const tops = protectedTops(guardFile ? JSON.parse(guardFile.content.toString('utf8')) : {});
    const first = branch.split('/')[0].toLowerCase();
    if (tops.includes(first)) throw new Usage(`"${branch}" is also the name of a folder the guard protects (${tops.join(', ')}): pick another working branch name, such as launchwright-work`);
  }

  const writes = [];
  const clashes = [];
  const manifest = {};
  for (const f of [...kit.files, ...appFiles(kit, { type: opts.type, appPath })]) {
    if (f.path.startsWith('ideas/') && opts.type !== 'home') continue;
    const current = existsSync(join(repo, f.path));
    if (f.role === 'block') {
      const { text, how } = withBlock(readText(repo, f.path), f.content);
      writes.push({ path: f.path, content: text, note: how === 'new' ? 'new' : 'kit rules added to your file' });
    } else if (f.role === 'settings') {
      const settings = { ...JSON.parse(f.content.toString('utf8')), kitVersion: kit.version, name: opts.name || null, type: opts.type, appPath,
        timeZone: opts.timeZone || null, reviewWindow: opts.reviewWindow || null, appHomes: opts.appHomes || null, merges: opts.merges || null };
      writes.push({ path: f.path, content: `${JSON.stringify(settings, null, 2)}\n`, note: 'new' });
    } else if (current) {
      clashes.push(f.path);
    } else if (f.path === GUARD_SETTINGS && branch !== undefined) {
      const settings = JSON.parse(f.content.toString('utf8'));
      if (!('workingBranch' in settings)) throw new Usage('the kit\'s guard settings have no workingBranch to set');
      const was = settings.workingBranch;
      settings.workingBranch = branch === 'none' ? null : branch;
      // The settings' own example cases follow the branch: a push to it is allowed, or to none at all.
      const allowed = settings.tests?.allowed;
      if (Array.isArray(allowed) && was) {
        settings.tests.allowed = allowed.flatMap((c) => (c === `git push origin ${was}` ? (settings.workingBranch ? [`git push origin ${settings.workingBranch}`] : []) : [c]));
        if (!settings.workingBranch && Array.isArray(settings.tests.refused)) settings.tests.refused.push(`git push origin ${was}`);
      }
      writes.push({ path: f.path, content: `${JSON.stringify(settings, null, 2)}\n`, note: 'new' });
    } else {
      writes.push({ path: f.path, content: f.content, note: 'new' });
      if (f.role === 'kit') manifest[f.path] = sha(f.content);
    }
  }
  if (existsSync(join(repo, MANIFEST))) clashes.push(MANIFEST);
  if (clashes.length) throw new Refusal(`these files are already here and the kit didn't make them, so nothing was changed:\n${clashes.map((c) => `  ${c}`).join('\n')}`);
  writes.push({ path: MANIFEST, content: manifestText(kit.version, manifest), note: 'new' });
  // kit.json turns the guard on, so it's written last, once the guard's files are in place.
  writes.sort((a, b) => (a.path === KIT_JSON) - (b.path === KIT_JSON));
  return { writes, deletes: [] };
}

const manifestText = (version, files) => `${JSON.stringify({ kitVersion: version, files }, null, 2)}\n`;

export function planUpdate(repo, kit) {
  const settingsText = readText(repo, KIT_JSON);
  if (settingsText == null) throw new Refusal('the kit isn\'t set up here; use setup');
  const settings = JSON.parse(settingsText);
  const old = JSON.parse(readText(repo, MANIFEST) || '{"files":{}}').files || {};

  const writes = [];
  const deletes = [];
  const clashes = [];
  const manifest = {};
  for (const f of kit.files) {
    if (f.role !== 'seed' && NEVER_UPDATE.some((p) => f.path.startsWith(p))) throw new Refusal(`the kit holds ${f.path}, which an update never writes; fix the kit`);
  }
  // The app's workflows are the one place in the app an update writes, and only the kit's own files there.
  const appKit = appFiles(kit, settings).filter((f) => f.role === 'kit');
  const appWorkflows = settings.appPath ? `${workflowsFolder(settings.appPath)}/` : null;
  for (const f of [...kit.files, ...appKit]) {
    if (f.role === 'seed') continue;
    if (f.role === 'block') {
      const before = readText(repo, f.path);
      const { text, how } = withBlock(before, f.content);
      if (text !== before) writes.push({ path: f.path, content: text, note: how === 'replaced' ? 'kit rules updated' : how === 'added' ? 'kit rules were missing; added' : 'new' });
    } else if (f.role === 'settings') {
      const merged = { ...JSON.parse(f.content.toString('utf8')), ...settings, kitVersion: kit.version };
      const text = `${JSON.stringify(merged, null, 2)}\n`;
      if (text !== settingsText) writes.push({ path: f.path, content: text, note: 'kit version and new settings' });
    } else {
      manifest[f.path] = sha(f.content);
      const full = join(repo, f.path);
      const here = existsSync(full) ? readFileSync(full) : null;
      if (here && sha(here) === manifest[f.path]) continue;
      if (here && !(f.path in old)) { clashes.push(f.path); continue; }
      const note = !here ? 'new' : sha(here) !== old[f.path] ? 'changed here since the kit wrote it; replaced' : 'updated';
      writes.push({ path: f.path, content: f.content, note });
    }
  }
  for (const path of Object.keys(old)) {
    if (path in manifest) continue;
    if (NEVER_UPDATE.some((p) => path.startsWith(p)) && !(appWorkflows && path.startsWith(appWorkflows))) continue;
    if (existsSync(join(repo, path))) deletes.push(path);
  }
  if (clashes.length) throw new Refusal(`the new kit adds files that are already here and the kit didn't make them, so nothing was changed:\n${clashes.map((c) => `  ${c}`).join('\n')}`);
  const manifestNew = manifestText(kit.version, manifest);
  if (writes.length || deletes.length || readText(repo, MANIFEST) !== manifestNew) writes.push({ path: MANIFEST, content: manifestNew, note: 'kit file list' });
  return { writes, deletes, from: settings.kitVersion, to: kit.version };
}

// A kit file whose path runs through a link (`AGENTS.md` linked to a file outside the project, or a
// folder linked elsewhere) would write or remove what the link leads to. Security review (Nov 25):
// every path is checked before anything changes.
function throughLink(repo, path) {
  let at = resolve(repo);
  for (const part of safeTarget(path).split('/')) {
    at = join(at, part);
    try {
      if (lstatSync(at).isSymbolicLink()) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function apply(repo, { writes, deletes }) {
  const linked = [...writes.map((w) => w.path), ...deletes].filter((p) => throughLink(repo, p));
  if (linked.length) throw new Refusal(`these kit files are reached through a link, so nothing was changed:\n${linked.map((p) => `  ${p}`).join('\n')}`);
  for (const w of writes) {
    const full = join(repo, w.path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, w.content);
  }
  for (const path of deletes) {
    rmSync(join(repo, safeTarget(path)));
    // Folders the removal left empty go too (a kept starter after a change of type).
    for (let dir = dirname(join(repo, path)); dir.startsWith(resolve(repo) + sep) && !readdirSync(dir).length; dir = dirname(dir)) rmdirSync(dir);
  }
}

// The variables that point git at another repo, its files or how far up to look. Git runs without them,
// so it finds the repo from the folder alone, and the own-repo check can't be talked round (D-86).
const GIT_POINTERS = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CEILING_DIRECTORIES'];
const gitEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !GIT_POINTERS.includes(name)));
const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });

function parseArgs(argv) {
  const [command, repo, ...rest] = argv;
  const opts = {};
  const names = { '--type': 'type', '--name': 'name', '--time-zone': 'timeZone', '--review-window': 'reviewWindow',
    '--app-path': 'appPath', '--from': 'from', '--branch': 'branch', '--working-branch': 'workingBranch', '--app-homes': 'appHomes', '--merges': 'merges' };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--dry-run') { opts.dryRun = true; continue; }
    const key = names[rest[i]];
    if (!key || rest[i + 1] == null) throw new Usage(`don't know ${rest[i]}`);
    opts[key] = rest[++i];
  }
  if (!['setup', 'update'].includes(command) || !repo) throw new Usage('usage: node scripts/kit.mjs setup|update <repo> [options] (see the top of this file)');
  return { command, repo: resolve(repo), opts };
}

function main() {
  const { command, repo, opts } = parseArgs(process.argv.slice(2));
  if (!existsSync(repo) || !statSync(repo).isDirectory()) throw new Usage(`no folder at ${repo}`);
  const from = resolve(opts.from || join(dirname(fileURLToPath(import.meta.url)), '..'));
  const kit = readKit(from);

  if (opts.workingBranch !== undefined && command !== 'setup') throw new Usage('--working-branch is for setup');
  if (opts.appHomes !== undefined && command !== 'setup') throw new Usage('--app-homes is for setup');
  if (opts.merges !== undefined && command !== 'setup') throw new Usage('--merges is for setup');
  // In any git work tree, the folder's own or one around it: an update there goes on a branch (O7).
  let inGit = false;
  try { inGit = git(repo, 'rev-parse', '--is-inside-work-tree').trim() === 'true'; } catch { inGit = false; }
  // A git repo of the folder's own: git's top folder is the folder itself, never a repo around it (D-86).
  let ownRepo = false;
  try { ownRepo = realpathSync.native(git(repo, 'rev-parse', '--show-toplevel').trim()) === realpathSync.native(repo); } catch { ownRepo = false; }
  let back = null;
  if (opts.branch) {
    if (command !== 'update') throw new Usage('--branch is for update');
    if (!ownRepo) throw new Refusal('--branch needs the folder to be a git repo of its own');
    if (git(repo, 'status', '--porcelain').trim()) throw new Refusal('the repo has changes that aren\'t committed; commit or put them aside first');
    back = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').trim();
    if (back === 'HEAD') back = git(repo, 'rev-parse', 'HEAD').trim();
  } else if (command === 'update' && inGit && !opts.dryRun) {
    throw new Refusal('in a git repo a kit update goes on its own new branch, so it reaches the user as a pull request they accept with one tap (open point O7). Run it again with --branch <new branch name>, or with --dry-run to see what it would change');
  }

  const plan = command === 'setup' ? planSetup(repo, kit, opts) : planUpdate(repo, kit);
  const lines = [...plan.writes.map((w) => `  ${w.path} (${w.note})`), ...plan.deletes.map((d) => `  ${d} (no longer in the kit; removed)`)];
  const what = command === 'setup' ? `Kit ${kit.version} set up` : `Kit update from ${plan.from} to ${plan.to}`;

  if (command === 'update' && !lines.length) { console.log(`The kit is already at ${kit.version}; nothing to change.`); return; }
  if (opts.dryRun) { console.log(`${what}, as a dry run (nothing written):\n${lines.join('\n')}`); return; }
  if (opts.branch) git(repo, 'switch', '-c', opts.branch);
  apply(repo, plan);
  console.log(`${what}:\n${lines.join('\n')}`);
  if (kit.missing.length) console.log(`Not in the plugin yet, so not in this kit: ${kit.missing.join(', ')}`);
  if (opts.branch) {
    git(repo, 'add', '-A', '--', ...plan.writes.map((w) => w.path), ...plan.deletes);
    git(repo, 'commit', '-q', '-m', `Launchwright kit update to ${kit.version}`);
    git(repo, 'switch', '-q', ...(/^[0-9a-f]{40}$/.test(back) ? ['--detach', back] : [back]));
    console.log(`Committed on the new branch ${opts.branch}, nothing pushed; this copy is back on ${back}. Push the new branch (agents can push it only when it's named kit/<name>) and open a pull request: the user accepts the update with one tap, by merging it on GitHub.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) {
    if (e instanceof Usage) { console.error(`Kit: ${e.message}`); process.exit(2); }
    if (e instanceof Refusal) { console.error(`Kit: refused: ${e.message}`); process.exit(1); }
    throw e;
  }
}
