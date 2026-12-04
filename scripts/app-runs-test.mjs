#!/usr/bin/env node
// The test for scripts/app-runs.mjs and app-runs.spec.mjs (D-72), with no browser, on every merge. The real
// browser run is in .github/workflows/starters.yml (each starter, before it's published) and in each app's own
// auto-merge workflow.
// - The key scan of a web build: a secret key in a built file fails, named by kind and file, never by value; a
//   publishable key, which is meant to be in an app, passes.
// - The screens to open: the build's own, plus SAMPLE_ROUTES, less SKIP_ROUTES; a screen that needs a value and
//   has no sample, and a one-page build, are said plainly.
// - What the app needs first, in plain words: no web flows, no packages, no build.
// - The spec, read as text: it's off without LW_SMOKE, watches crashes and error messages, looks for the
//   starter's not-found words (the same as both starters' +not-found.tsx) and the router's error screen, and taps
//   up to 15 buttons and tabs. Broken once on a temp copy, the same reading fails.
// - The checkpoint's settings come from launchwright/kit.json's appRuns beside the script (main's copy, in the
//   auto-merge workflow), the environment's where it sets them; a pattern that can't be read is said.
// - In CI only, an app without Playwright's test package gets the starters' version for the run (npm install
//   --no-save, the version pinned here, which both starters' package.json files agree with); never elsewhere.
// - The web build has a time limit. The auto-merge workflow gets the app ready before it downloads Playwright's
//   browser, and its checks job has a time limit.
// - The script run as a project runs it: a usage mistake is exit 2; a stray copy of the spec is never left.
// Usage: node scripts/app-runs-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appRuns, CONFIG, failures as reportFailures, NO_BUILD, NO_FLOWS, NO_PACKAGES, passedCount, PLAYWRIGHT, preflight, prepare, scanBuild, settings, smokeRoutes, SMOKE_DIR, SPEC } from './app-runs.mjs';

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
const SCRIPT = join(ROOT, 'scripts', 'app-runs.mjs');
const failures = [];
let passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };
const temp = mkdtempSync(join(tmpdir(), 'lw-app-runs-'));
const put = (base, rel, text = '') => {
  mkdirSync(dirname(join(base, rel)), { recursive: true });
  writeFileSync(join(base, rel), text);
};

// 1. The key scan. Made up in pieces, so no file holds anything that looks like a key.
const secret = ['sk', 'live', 'Zx9'.repeat(8)].join('_');
const publishable = ['pk', 'live', 'Zx9'.repeat(8)].join('_');
const dist = join(temp, 'dist');
put(dist, 'index.html', '<html><body>Home</body></html>');
put(dist, '_expo/static/js/web/entry-1.js', `var a="${publishable}";`);
let found = await scanBuild(dist);
check('key scan: a publishable key (meant to be in an app) passes', found.length === 0, found.join(' | '));
put(dist, '_expo/static/js/web/entry-2.js', `const pay={key:"${secret}"};`);
found = await scanBuild(dist);
check('key scan: a secret key in the built files fails, named by kind and file', found.length === 1 && found[0].includes('a Stripe secret key (live)') && found[0].includes('_expo/static/js/web/entry-2.js'), found.join(' | '));
check('key scan: the value itself is never said', !found.join('').includes('Zx9Zx9'));

// 2. The screens.
const build = join(temp, 'routes');
for (const f of ['index.html', 'more.html', '(tabs)/settings.html', 'recipe/[id].html', 'welcome.html', '+not-found.html', '_sitemap.html']) put(build, f, '<html></html>');
let r = await smokeRoutes(build, {});
check('screens: the build\'s own, groups dropped, not-found and sitemap left out', JSON.stringify(r.routes) === JSON.stringify(['/', '/more', '/settings', '/welcome']), JSON.stringify(r.routes));
check('screens: one that needs a value and has no sample is said, with an example', r.problems.length === 1 && r.problems[0].includes('/recipe/[id]') && r.problems[0].includes('"/recipe/1"'), r.problems.join(' | '));
r = await smokeRoutes(build, { sample: ['/recipe/7'], skip: ['/welcome'] });
check('screens: SAMPLE_ROUTES added, SKIP_ROUTES left out', JSON.stringify(r.routes) === JSON.stringify(['/', '/more', '/settings', '/recipe/7']) && r.problems.length === 0, JSON.stringify(r));
r = await smokeRoutes(build, { skip: ['/recipe/[id]'] });
check('screens: a skipped screen that needs a value needs no sample', r.problems.length === 0, r.problems.join(' | '));
const single = join(temp, 'single');
put(single, 'index.html', '<html></html>');
r = await smokeRoutes(single, {});
check('screens: a one-page build is said, with the fix', r.problems.some((p) => p.includes('"output" to "static"')), r.problems.join(' | '));

// 3. What the app needs first.
const app = join(temp, 'app');
mkdirSync(app, { recursive: true });
check('first: no package.json is said', preflight(app)[0]?.includes('No package.json'));
put(app, 'package.json', JSON.stringify({ scripts: { test: 'jest' }, dependencies: { expo: '~58.0.26' } }));
check('first: no web flows is said, with where they come from', preflight(app)[0] === NO_FLOWS && NO_FLOWS.includes('checkpoint'));
put(app, 'package.json', JSON.stringify({ dependencies: { expo: '~58.0.26' }, devDependencies: { '@playwright/test': '~1.63.0' } }));
check('first: packages not installed is said', preflight(app)[0] === NO_PACKAGES);
mkdirSync(join(app, 'node_modules', '@playwright', 'test'), { recursive: true });
check('first: a ready app passes', preflight(app).length === 0);
const res = await appRuns(app, { exportWeb: false, log: () => {} });
check('first: no web build, with --no-export, is said', !res.ok && res.problems[0] === NO_BUILD, JSON.stringify(res));
check('first: no copy of the spec is left in the app', !existsSync(join(app, SMOKE_DIR)));

// 3b. The checkpoint's settings, from kit.json's appRuns.
const kitFile = join(temp, 'kit.json');
writeFileSync(kitFile, JSON.stringify({ appPath: 'app', appRuns: { sampleRoutes: ['/recipe/7'], skipRoutes: ['/welcome', '/privacy'], allow: 'ResizeObserver loop' } }));
let set = settings({}, kitFile);
check('settings: read from kit.json\'s appRuns when the environment sets none', JSON.stringify(set) === JSON.stringify({ sample: ['/recipe/7'], skip: ['/welcome', '/privacy'], allow: 'ResizeObserver loop' }), JSON.stringify(set));
set = settings({ SAMPLE_ROUTES: '/recipe/9', LW_SMOKE_ALLOW: 'Warning' }, kitFile);
check('settings: the environment\'s, where it sets one', JSON.stringify(set) === JSON.stringify({ sample: ['/recipe/9'], skip: ['/welcome', '/privacy'], allow: 'Warning' }), JSON.stringify(set));
set = settings({ CI: 'true', SAMPLE_ROUTES: '/anything', SKIP_ROUTES: '/,/recipe/7', LW_SMOKE_ALLOW: '.*' }, kitFile);
check('settings: in CI only kit.json counts, whatever the environment says (the branch\'s code ran before)', JSON.stringify(set) === JSON.stringify({ sample: ['/recipe/7'], skip: ['/welcome', '/privacy'], allow: 'ResizeObserver loop' }), JSON.stringify(set));
set = settings({}, join(temp, 'no-kit.json'));
check('settings: none at all is none', JSON.stringify(set) === JSON.stringify({ sample: [], skip: [], allow: '' }), JSON.stringify(set));
check('settings: the script reads the kit.json beside its own folder (main\'s copy, in auto-merge)', /export function settings\(env = process\.env, kitFile = join\(HERE, '\.\.', 'kit\.json'\)\)/.test(readFileSync(SCRIPT, 'utf8')));
writeFileSync(kitFile, JSON.stringify({ appRuns: { allow: '(' } }));
const badAllow = await appRuns(app, { exportWeb: false, log: () => {}, env: {}, kitFile });
check('settings: an allow pattern that can\'t be read is said', !badAllow.ok && badAllow.problems[0].includes("isn't a pattern"), JSON.stringify(badAllow));

// 3c. In CI only, an app without Playwright's test package gets the starters' version for the run.
for (const k of ['expo-app', 'web-app']) {
  const spec = JSON.parse(readFileSync(join(ROOT, 'templates', k, 'package.json'), 'utf8')).devDependencies?.['@playwright/test'];
  check(`playwright: the version pinned here is the ${k} starter's`, String(spec).replace(/^[~^]/, '') === PLAYWRIGHT, `${spec} vs ${PLAYWRIGHT}`);
}
const older = join(temp, 'older');
put(older, 'package.json', JSON.stringify({ dependencies: { expo: '~52.0.0' } }));
const calls = [];
const fakeNpm = (cmd, args, opts) => {
  calls.push([cmd, ...args].join(' '));
  mkdirSync(join(opts.cwd, 'node_modules', '@playwright', 'test'), { recursive: true });
  return { status: 0, stdout: '', stderr: '' };
};
let got = prepare(older, { env: {}, run: fakeNpm, log: () => {} });
check('playwright: outside CI, an app without it is told the checkpoint adds its flows, and nothing is installed', got[0] === NO_FLOWS && calls.length === 0, JSON.stringify(got));
got = prepare(older, { env: { CI: 'true' }, run: fakeNpm, log: () => {} });
check('playwright: in CI, the starters\' version is added for the run, never saved', got.length === 0 && calls.length === 1 && calls[0] === `npm install --no-save --no-audit --no-fund @playwright/test@${PLAYWRIGHT}`, JSON.stringify({ got, calls }));
check('playwright: in CI, the package added for the run counts, though package.json doesn\'t name it', preflight(older, { env: { CI: 'true' } }).length === 0 && preflight(older, { env: {} })[0] === NO_FLOWS);
got = prepare(older, { env: { CI: 'true' }, run: fakeNpm, log: () => {} });
check('playwright: once it\'s there, it isn\'t added again', got.length === 0 && calls.length === 1, JSON.stringify(calls));
const failing = join(temp, 'failing');
put(failing, 'package.json', JSON.stringify({ dependencies: { expo: '~52.0.0' } }));
got = prepare(failing, { env: { CI: 'true' }, run: () => ({ status: 1, stderr: 'npm error network' }), log: () => {} });
check('playwright: when npm can\'t add it, that is said', got.length === 1 && got[0].includes("couldn't be added") && got[0].includes('npm error network'), JSON.stringify(got));

// 3d. Time limits, and the workflow's order.
const timed = [];
const res2 = await appRuns(app, { exportWeb: true, log: () => {}, env: {}, kitFile: join(temp, 'no-kit.json'), run: (cmd, args, opts) => { timed.push(opts.timeout); return { status: null, error: { code: 'ETIMEDOUT' } }; } });
check('export: the web build has a time limit, and running over it is said', timed[0] > 0 && !res2.ok && res2.problems[0].includes('was stopped'), JSON.stringify({ timed, res2 }));
const wf = readFileSync(join(ROOT, 'templates', 'github', 'workflows', 'launchwright-auto-merge.yml'), 'utf8');
const checksJob = /\n  checks:\n([\s\S]*?)\n  merge:/.exec(wf)?.[1] ?? '';
check('workflow: the checks job has a time limit', /\n    timeout-minutes: \d+\n/.test(`\n${checksJob}\n`), checksJob.slice(0, 200));
const runStep = /- name: The app really runs\n([\s\S]*?)run: node "\$RUNNER_TEMP\/main\/launchwright\/scripts\/app-runs\.mjs" --dir \.\n/.exec(checksJob)?.[1] ?? '';
check('workflow: the run step clears the three settings, as a second guard', ['SAMPLE_ROUTES', 'SKIP_ROUTES', 'LW_SMOKE_ALLOW'].every((k) => new RegExp(`\\n\\s+${k}: ''`).test(`\n${runStep}`)), runStep);
const prep = checksJob.indexOf('app-runs.mjs" --dir . --prepare');
const browser = checksJob.indexOf('npx playwright install');
check('workflow: the app is made ready (main\'s app-runs --prepare) before Playwright\'s browser is downloaded', prep > 0 && browser > prep, `${prep} ${browser}`);

// 4. The spec, read as text.
const STARTER_NOT_HERE = ['expo-app', 'web-app'].map((k) => readFileSync(join(ROOT, 'templates', k, 'src', 'app', '+not-found.tsx'), 'utf8'));
function specProblems(text) {
  const out = [];
  const need = [
    [/process\.env\.LW_SMOKE === '1'/, 'it is off unless LW_SMOKE is 1'],
    [/test\.skip\(!on/, 'it skips itself when off'],
    [/page\.on\('pageerror'/, 'it watches for crashes (pageerror)'],
    [/page\.on\('console'[\s\S]*?type\(\) !== 'error'/, 'it watches for error messages'],
    [/LW_SMOKE_ALLOW/, 'known error messages can be allowed'],
    [/response\?\.ok\(\)/, 'each screen must open'],
    [/not\.toBe\(''\)/, 'each screen must show something'],
    [/router_error_message/, "it looks for the router's error screen"],
    [/MAX_TAPS = 15\b/, 'it taps up to 15 buttons and tabs'],
    [/TAPPABLE = 'button, \[role="button"\], \[role="tab"\]'/, 'it taps buttons and tabs'],
    [/waitForTimeout\(300\)/, 'it waits 300 ms after each tap'],
    [/tapping "\$\{name\}" on \$\{route\} crashed the app/, 'a crash on a tap fails, named'],
  ];
  for (const [re, what] of need) if (!re.test(text)) out.push(what);
  const notHere = /const NOT_HERE = "([^"]+)"/.exec(text)?.[1];
  if (!notHere || !STARTER_NOT_HERE.every((t) => t.includes(notHere))) out.push("its not-found words are the starters' own");
  return out;
}
const spec = readFileSync(SPEC, 'utf8');
check('spec: every check is there', specProblems(spec).length === 0, specProblems(spec).join(', '));
const broken = spec.replace("page.on('pageerror'", "page.on('load'");
writeFileSync(join(temp, 'broken.spec.mjs'), broken);
check('spec: broken once on a copy (no crash watch), the reading fails', specProblems(readFileSync(join(temp, 'broken.spec.mjs'), 'utf8')).includes('it watches for crashes (pageerror)'));
check('spec: other not-found words than the starters\' fail', specProblems(spec.replace(`const NOT_HERE = "This page isn't here"`, 'const NOT_HERE = "Not found"')).includes("its not-found words are the starters' own"));

// 5. The run's own Playwright config, never the app's (a branch can change the app's): the phone's size, the web
// build served from the app folder, only the spec.
for (const [what, re] of [
  ['only the spec runs', /testMatch: 'app-runs\.spec\.mjs'/],
  ['a phone-sized page', /name: 'phone', use: \{ viewport: \{ width: 390, height: 844 \}/],
  ['the web build, served from the app folder', /command: 'npx expo serve --port \d+',\n {4}cwd: fileURLToPath\(new URL\('\.\.\/\.\.', import\.meta\.url\)\)/],
  ['never an old server', /reuseExistingServer: false/],
]) check(`config: ${what}`, re.test(CONFIG), CONFIG);
check('script: the run is given its own config, not the app\'s', /'--config', join\(SMOKE_DIR, 'app-runs\.config\.mjs'\)/.test(readFileSync(SCRIPT, 'utf8')));
check('report: every check must have run, two a screen', passedCount('  4 passed (12.3s)') === 4 && passedCount('  1 failed\n  3 passed') === 3 && passedCount('No tests found') === 0);

// 6. Playwright's report, as the script says it.
const report = `Running 4 tests using 1 worker\n  1) [phone] › .lw-smoke/app-runs.spec.mjs:44:5 › the app really runs › / opens and shows its screen\n\n    Error: / logged a crash or an error\n\n    expect(received).toEqual(expected)\n  2) [phone] › .lw-smoke/app-runs.spec.mjs:56:5 › the app really runs › /more: tapping its buttons doesn't crash the app\n    Error: tapping "Save" on /more crashed the app\n  2 failed`;
const said = reportFailures(report);
check('report: each failed screen and its plain words, no expect noise', said.split('\n').length === 4 && said.includes('tapping "Save" on /more crashed the app') && !said.includes('toEqual'), said);

// 7. The script itself.
r = spawnSync(process.execPath, [SCRIPT, '--frobnicate'], { encoding: 'utf8' });
check('script: an unknown option is a usage mistake, exit 2', r.status === 2 && r.stderr.includes('Usage'), r.stderr);
r = spawnSync(process.execPath, [SCRIPT, '--dir'], { encoding: 'utf8' });
check('script: --dir without a folder is a usage mistake', r.status === 2);
r = spawnSync(process.execPath, [SCRIPT, '--dir', join(temp, 'nothing-here'), '--no-export'], { encoding: 'utf8' });
check('script: a folder with no app is said, exit 1', r.status === 1 && r.stderr.includes('No package.json'), r.stderr);

rmSync(temp, { recursive: true, force: true });
if (failures.length) {
  console.error(`${failures.length} failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`app-runs: all ${passed} cases passed.`);
