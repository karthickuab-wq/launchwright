#!/usr/bin/env node
// Checks setup-script.sh, the cloud environment's setup script (SKILL.md, step 5), on made-up
// repositories in a temporary folder: an app with a lockfile, an app with none, an app in the folder
// its kit settings name, a kit folder that isn't there, a broken lockfile, kit settings that point
// outside the repository or to an absolute path, and a folder with no repositories at all. The script
// must exit 0 every time, install where it should and nowhere else, and stop installs that run too
// long, whatever timeout command the machine has, or none. It also checks that the script fits the environment
// tool's limits. Real installs use only a small local package, and the other runs use a stand-in npm
// that records where it ran, so nothing is fetched from the internet.
// Usage: node skills/setup-assistant/setup-script-test.mjs   Exit code 1 lists every failed check.
// Plain Node 20+, bash and npm; no packages.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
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

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'setup-script.sh');
const tmp = mkdtempSync(join(tmpdir(), 'setup-script-'));
const failed = [];
let passed = 0;
const check = (name, ok) => (ok ? passed++ : failed.push(name));

const baseEnv = { ...process.env, npm_config_cache: join(tmp, 'npm-cache'), npm_config_update_notifier: 'false', npm_config_audit: 'false', npm_config_fund: 'false' };
const write = (path, text) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof text === 'string' ? text : `${JSON.stringify(text, null, 2)}\n`);
};
const where = (name) => spawnSync('bash', ['-c', `command -v ${name}`], { encoding: 'utf8' }).stdout.trim();
const BASH = where('bash');
const run = (cwd, env = baseEnv) => {
  const started = Date.now();
  const r = spawnSync(BASH, [SCRIPT], { cwd, env, encoding: 'utf8', timeout: 5 * 60 * 1000 });
  return { ...r, out: `${r.stdout}${r.stderr}`, secs: (Date.now() - started) / 1000 };
};

try {
  // The environment tool's limits on a setup script: at most 100 lines of at most 200 bytes, plain
  // text with Unix newlines, and nothing global or secret in it.
  const text = readFileSync(SCRIPT, 'utf8');
  const lines = text.replace(/\n$/, '').split('\n');
  check('the script starts with #!/bin/bash', lines[0] === '#!/bin/bash');
  check(`the script has at most 100 lines (it has ${lines.length})`, lines.length <= 100);
  check('every line is at most 200 bytes', lines.every((l) => Buffer.byteLength(l) <= 200));
  check('the script has no carriage returns or other control characters', !/[\0-\x08\x0b-\x1f\x7f]/.test(text));
  check('no comment in the script has an apostrophe', lines.filter((l) => /^\s*#/.test(l)).every((l) => !/['’]/.test(l)));
  check('the script installs nothing globally', !/(\s-g\b|--global|\bsudo\b|\bapt(-get)?\b|\bcurl\b|\bwget\b)/.test(text));
  check('the script sets no keys or tokens', !/(KEY|TOKEN|SECRET|PASSWORD)\s*=/i.test(text));
  check('each npm call has its own watchdog, with no timeout command', /sleep "\$NPM_CAP"; kill -KILL -- "-\$npid"/.test(text) && !lines.filter((l) => !/^\s*#/.test(l)).some((l) => /\btimeout\b/.test(l)) && /NPM_CAP="\$\{LW_NPM_CAP:-240\}"/.test(text));
  check('the whole run is capped under five minutes', /RUN_CAP="\$\{LW_RUN_CAP:-(\d+)\}"/.test(text) && Number(text.match(/LW_RUN_CAP:-(\d+)/)[1]) <= 280);
  check('step 5 of the skill sends this file', readFileSync(join(HERE, 'SKILL.md'), 'utf8').includes('skills/setup-assistant/setup-script.sh'));

  const npm = spawnSync('npm', ['--version'], { env: baseEnv, encoding: 'utf8' });
  if (npm.status !== 0) throw new Error('npm is needed for this test and isn\'t there');

  // A small local package the made-up apps depend on.
  const dep = join(tmp, 'packages', 'tiny-dep');
  write(join(dep, 'package.json'), { name: 'tiny-dep', version: '1.0.0' });
  write(join(dep, 'index.js'), 'module.exports = 1;\n');
  const app = (name) => ({ name, version: '1.0.0', private: true, dependencies: { 'tiny-dep': `file:${dep}` } });

  const repos = join(tmp, 'repos');
  // 1. A new app: the app folder with its own lockfile.
  const locked = join(repos, 'with-lock', 'app');
  write(join(locked, 'package.json'), app('with-lock'));
  const lock = spawnSync('npm', ['install', '--package-lock-only', '--ignore-scripts'], { cwd: locked, env: baseEnv, encoding: 'utf8' });
  check('the made-up lockfile was written', lock.status === 0 && existsSync(join(locked, 'package-lock.json')));
  const lockBefore = readFileSync(join(locked, 'package-lock.json'), 'utf8');
  // 2. An app with no lockfile, at the repository's top (an app the user already had).
  write(join(repos, 'no-lock', 'package.json'), app('no-lock'));
  // 3. An app in the folder its kit settings name.
  write(join(repos, 'custom', 'launchwright', 'kit.json'), { type: 'existing', appPath: 'mobile' });
  write(join(repos, 'custom', 'mobile', 'package.json'), app('custom'));
  // 4. Kit settings that name a folder that isn't there, and a home project with no app.
  write(join(repos, 'missing', 'launchwright', 'kit.json'), { type: 'existing', appPath: 'gone' });
  write(join(repos, 'home', 'launchwright', 'kit.json'), { type: 'home', appPath: null });
  // 5. A lockfile that doesn't match its package file, so npm ci fails.
  const broken = join(repos, 'broken', 'app');
  write(join(broken, 'package.json'), app('broken'));
  write(join(broken, 'package-lock.json'), { name: 'broken', version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': { name: 'broken', version: '1.0.0' } } });
  // 6. Kit settings that point outside the repository, with ../ and with an absolute path, each at a
  // real app outside the repositories' folder.
  const outsideApp = join(tmp, 'outside-app');
  const absoluteApp = join(tmp, 'absolute-app');
  write(join(outsideApp, 'package.json'), app('outside-app'));
  write(join(absoluteApp, 'package.json'), app('absolute-app'));
  write(join(repos, 'outside', 'launchwright', 'kit.json'), { type: 'existing', appPath: relative(join(repos, 'outside'), outsideApp) });
  write(join(repos, 'absolute', 'launchwright', 'kit.json'), { type: 'existing', appPath: absoluteApp });
  // 7. Kit settings that name the app folder or the top another way (app/, ./app, ./, app/.): each folder is installed once.
  write(join(repos, 'slash', 'launchwright', 'kit.json'), { type: 'expo', appPath: 'app/' });
  write(join(repos, 'slash', 'app', 'package.json'), app('slash'));
  write(join(repos, 'dotapp', 'launchwright', 'kit.json'), { type: 'expo', appPath: './app' });
  write(join(repos, 'dotapp', 'app', 'package.json'), app('dotapp'));
  write(join(repos, 'dotslash', 'launchwright', 'kit.json'), { type: 'existing', appPath: './' });
  write(join(repos, 'dotslash', 'package.json'), app('dotslash'));
  write(join(repos, 'dotend', 'launchwright', 'kit.json'), { type: 'expo', appPath: 'app/.' });
  write(join(repos, 'dotend', 'app', 'package.json'), app('dotend'));
  // 8. Kit settings that name a folder which is a link to an app outside the repository.
  const linkedApp = join(tmp, 'linked-app');
  write(join(linkedApp, 'package.json'), app('linked-app'));
  write(join(repos, 'linked', 'launchwright', 'kit.json'), { type: 'existing', appPath: 'mobile' });
  symlinkSync(linkedApp, join(repos, 'linked', 'mobile'));
  // 9. An app at the top and another in app/: one install after the other, never side by side.
  write(join(repos, 'both', 'package.json'), app('both-top'));
  write(join(repos, 'both', 'app', 'package.json'), app('both-app'));
  // 10. An npm workspaces repository whose kit settings name a member: only the top installs.
  const mono = join(repos, 'mono');
  write(join(mono, 'package.json'), { ...app('mono'), workspaces: ['apps/*'] });
  write(join(mono, 'apps', 'mobile', 'package.json'), app('mono-mobile'));
  write(join(mono, 'launchwright', 'kit.json'), { type: 'existing', appPath: 'apps/mobile' });
  const monoLock = spawnSync('npm', ['install', '--package-lock-only', '--ignore-scripts'], { cwd: mono, env: baseEnv, encoding: 'utf8' });
  check('the made-up workspaces lockfile was written', monoLock.status === 0 && existsSync(join(mono, 'package-lock.json')));
  // With the whole-run cap stopping hung installs, each repository gets only as far as its first folder.
  const EXPECTED = ['both', 'both/app', 'broken/app', 'custom/mobile', 'dotapp/app', 'dotend/app', 'dotslash', 'mono', 'no-lock', 'slash/app', 'with-lock/app'];
  const FIRSTS = new Set(EXPECTED.map((d) => d.split('/')[0])).size;

  // Real installs.
  const r = run(repos);
  check(`the script exits 0 with these repositories (it exited ${r.status}${r.error ? `: ${r.error.message}` : ''})`, r.status === 0);
  const installed = (dir) => existsSync(join(dir, 'node_modules', 'tiny-dep', 'package.json'));
  check('the app with a lockfile is installed', installed(locked));
  check('npm ci left the lockfile as it was', readFileSync(join(locked, 'package-lock.json'), 'utf8') === lockBefore);
  check('the app with no lockfile is installed', installed(join(repos, 'no-lock')));
  check('no lockfile was written into the app that had none', !existsSync(join(repos, 'no-lock', 'package-lock.json')));
  check('the app in the folder its kit settings name is installed', installed(join(repos, 'custom', 'mobile')));
  check('the apps named as app/, ./app, app/. and ./ are installed', ['slash/app', 'dotapp/app', 'dotend/app', 'dotslash'].every((d) => installed(join(repos, d))));
  check('the app reached through a link out of the repository got no packages', !existsSync(join(linkedApp, 'node_modules')));
  check('both apps of one repository are installed', installed(join(repos, 'both')) && installed(join(repos, 'both', 'app')));
  check('the workspaces repository is installed from its top', installed(mono) && existsSync(join(mono, 'node_modules', 'mono-mobile')));
  check('the workspace member got no install of its own', !existsSync(join(mono, 'apps', 'mobile', 'node_modules')) && !r.out.includes('mono/apps/mobile'));
  check('the missing folder was skipped', !existsSync(join(repos, 'missing', 'gone')));
  check('the home project with no app was left alone', !existsSync(join(repos, 'home', 'node_modules')));
  check('the broken lockfile stopped nothing (its install was tried)', r.out.includes('broken/app'));
  check('the app the kit settings reach with ../ got no packages', !existsSync(join(outsideApp, 'node_modules')));
  check('the app the kit settings reach by an absolute path got no packages', !existsSync(join(absoluteApp, 'node_modules')));

  // A stand-in npm that records the folder it ran in, and sleeps when asked.
  const fakeBin = join(tmp, 'fake-bin');
  const log = join(tmp, 'npm-runs.log');
  write(join(fakeBin, 'npm'), '#!/bin/bash\necho "$PWD" >> "$LW_TEST_LOG"\nif [ -n "$LW_TEST_SLEEP" ]; then sleep "$LW_TEST_SLEEP"; fi\nexit 0\n');
  chmodSync(join(fakeBin, 'npm'), 0o755);
  const fakeEnv = (extra = {}, path = `${fakeBin}:${process.env.PATH}`) => ({ ...baseEnv, PATH: path, LW_TEST_LOG: log, ...extra });
  const ranIn = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []);
  const real = (p) => realpathSync(p);

  // Where it runs: exactly the expected apps, each once, and nowhere else.
  rmSync(log, { force: true });
  const f = run(repos, fakeEnv());
  const dirs = ranIn().map((d) => relative(real(repos), real(d))).sort();
  check(`the script exits 0 with the stand-in npm (it exited ${f.status})`, f.status === 0);
  check(`npm ran once in each expected app and nowhere else (it ran in: ${dirs.join(', ') || 'nothing'})`, JSON.stringify(dirs) === JSON.stringify(EXPECTED));
  const ranReal = ranIn().map(real);
  check('npm never ran in the app reached with ../', !ranReal.includes(real(outsideApp)));
  check('npm never ran in the app reached by an absolute path', !ranReal.includes(real(absoluteApp)));
  check('npm never ran in the app reached through a link', !ranReal.includes(real(linkedApp)));

  // The folders of one repository take turns: a stand-in npm that notes when it starts and ends.
  const timedBin = join(tmp, 'timed-bin');
  write(join(timedBin, 'npm'), '#!/bin/bash\necho "start $PWD" >> "$LW_TEST_LOG"\nsleep 1\necho "end $PWD" >> "$LW_TEST_LOG"\n');
  chmodSync(join(timedBin, 'npm'), 0o755);
  rmSync(log, { force: true });
  const timed = run(repos, fakeEnv({}, `${timedBin}:${process.env.PATH}`));
  const events = ranIn().map((l) => { const [what, ...d] = l.split(' '); return `${what} ${relative(real(repos), real(d.join(' ')))}`; });
  check(`one repository's folders install one after the other (exit ${timed.status})`, timed.status === 0 && events.indexOf('end both') >= 0 && events.indexOf('end both') < events.indexOf('start both/app'));
  check(`different repositories install side by side (the run took ${timed.secs.toFixed(1)}s)`, timed.secs < EXPECTED.length);

  // The caps must not depend on how a timeout command handles process groups: this stand-in timeout
  // kills only its direct child, as some versions do, and is put first on the PATH in the cases below.
  const shadowBin = join(tmp, 'shadow-bin');
  write(join(shadowBin, 'timeout'), '#!/bin/bash\n[ "$1" = "-s" ] && shift 2\ncap="$1"; shift\n"$@" &\nchild=$!\n( sleep "$cap"; kill -KILL "$child" 2>/dev/null ) &\nwait "$child"\n');
  chmodSync(join(shadowBin, 'timeout'), 0o755);
  const bareBin = join(tmp, 'bare-bin');
  mkdirSync(bareBin, { recursive: true });
  for (const tool of ['sed', 'head', 'sleep', 'bash']) symlinkSync(where(tool), join(bareBin, tool));
  symlinkSync(join(fakeBin, 'npm'), join(bareBin, 'npm'));
  const noTimeout = spawnSync(BASH, ['-c', 'command -v timeout'], { env: fakeEnv({}, bareBin), encoding: 'utf8' });
  check('the stand-in PATH has no timeout command', noTimeout.status !== 0);
  const PATHS = [
    ['with the system timeout', (bin) => `${bin}:${process.env.PATH}`],
    ['with a timeout that kills only its child', (bin) => `${shadowBin}:${bin}:${process.env.PATH}`],
    ['with no timeout command', (bin) => `${bin}:${bareBin}`],
  ];

  // An install that runs too long is stopped by its own cap, and the script still exits 0.
  for (const [how, path] of PATHS) {
    rmSync(log, { force: true });
    const slow = run(repos, fakeEnv({ LW_TEST_SLEEP: '60', LW_NPM_CAP: '2', LW_RUN_CAP: '30' }, path(fakeBin)));
    check(`each hanging install is stopped by its cap, ${how} (exit ${slow.status}, ${slow.secs.toFixed(1)}s)`, slow.status === 0 && slow.secs < 15 && ranIn().length === EXPECTED.length);
  }
  // With a long npm cap, the whole-run cap stops them instead.
  rmSync(log, { force: true });
  const bare = run(repos, fakeEnv({ LW_TEST_SLEEP: '60', LW_NPM_CAP: '100', LW_RUN_CAP: '3' }, bareBin));
  check(`the whole-run cap stops hanging installs (exit ${bare.status}, ${bare.secs.toFixed(1)}s)`, bare.status === 0 && bare.secs < 15 && ranIn().length === FIRSTS && bare.out.includes('stopping installs'));

  // A stand-in npm whose child ignores TERM and keeps the output open: every cap must still reach it.
  const stubbornBin = join(tmp, 'stubborn-bin');
  write(join(stubbornBin, 'npm'), '#!/bin/bash\necho "$PWD" >> "$LW_TEST_LOG"\nbash -c \'trap "" TERM; sleep 60\' &\nwait\n');
  chmodSync(join(stubbornBin, 'npm'), 0o755);
  for (const [how, path] of PATHS) {
    for (const [cap, caps, count] of [['each npm cap', { LW_NPM_CAP: '2', LW_RUN_CAP: '30' }, EXPECTED.length], ['the whole-run cap', { LW_NPM_CAP: '100', LW_RUN_CAP: '3' }, FIRSTS]]) {
      rmSync(log, { force: true });
      const s = run(repos, fakeEnv(caps, path(stubbornBin)));
      check(`installs whose child ignores TERM are stopped by ${cap}, ${how} (exit ${s.status}, ${s.secs.toFixed(1)}s)`, s.status === 0 && s.secs < 15 && ranIn().length === count);
    }
  }

  // No repositories at all.
  const empty = join(tmp, 'empty');
  mkdirSync(empty, { recursive: true });
  const e = run(empty);
  check(`the script exits 0 with no repositories (it exited ${e.status})`, e.status === 0);

  // The same folder again (a second fresh setup): still 0, still installed.
  const again = run(repos);
  check(`the script exits 0 when run twice (it exited ${again.status})`, again.status === 0 && installed(locked));
} catch (err) {
  failed.push(`the test couldn't finish: ${err.message}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

if (failed.length) {
  console.error(`${failed.length} failed:\n${failed.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`Setup script test: ${passed} checks passed.`);
