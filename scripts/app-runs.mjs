#!/usr/bin/env node
// "The app really runs" (D-72): the app's web build, opened screen by screen at a phone's size in a real browser,
// before a build is spent or a version goes to a store. Unit tests and typecheck pass on an app that crashes the
// moment it opens; this is the check that doesn't. A kit script (like check-ios.mjs and check-store.mjs), so
// every app the kit looks after runs the kit's current check, and a branch can't weaken it (launchwright/ is a
// path only the user's tap changes). In order:
//   1. the web build: `npx expo export --platform web` in the app folder (--no-export uses the dist/ already there);
//   2. a scan of the built files (dist/) for keys, with the existing-app health check's keyKindsIn: what's in the
//      web build is readable by anyone who opens the app, so a key there fails, naming its kind and file, never
//      its value;
//   3. the app's screens, from the build (the checkpoint's list-screens.mjs), plus SAMPLE_ROUTES, less
//      SKIP_ROUTES (the same settings as the checkpoint's screenshots);
//   4. app-runs.spec.mjs, copied for the run into the app's flows/.lw-smoke/ (so it finds the app's own
//      Playwright), with a Playwright config this script writes beside it (the web build served by
//      `npx expo serve`, a phone-sized page), never the app's own playwright.config.ts, so a change to the app's
//      config can't weaken the check: every screen opens, shows something, shows neither "This page isn't here"
//      nor the router's error screen, and logs no crash or error; then up to 15 buttons and tabs on each screen
//      are tapped, and a tap that crashes the app fails it. Every test must have run and passed.
//   5. the copies are removed, whatever happened, and the result is said in plain words.
//
//   node launchwright/scripts/app-runs.mjs              the app folder in launchwright/kit.json (appPath)
//   node launchwright/scripts/app-runs.mjs --dir <app>  another folder
//   --no-export   use the web build already in dist/
//   --prepare     only get the app ready for the check (what it needs first, below), and run nothing in a
//                 browser: the auto-merge workflow runs this before it downloads Playwright's browser
//
// Settings: SAMPLE_ROUTES and SKIP_ROUTES, comma-separated addresses, as for the checkpoint's screenshots;
// LW_SMOKE_ALLOW, a pattern for console errors the app is known to log and that are fine. The checkpoint records
// them in launchwright/kit.json, under "appRuns" ({ "sampleRoutes": [...], "skipRoutes": [...], "allow": "..." }),
// and this script reads them from the kit.json beside its own folder. The auto-merge workflow runs main's own copy
// of launchwright/, so it reads main's settings, and a branch can't loosen them. Outside CI, where the environment
// sets one, the environment's is used instead; in CI the environment's are ignored, since the branch's own code
// runs in earlier steps and could set them.
// When Playwright's own browser isn't installed but a Chromium is, set CHROMIUM_PATH to it.
//
// What it needs first: the app's packages installed, with Playwright's test package. An app made before the
// starters had web flows has none; in CI only (GitHub's runs set CI), it's added for the run with
// `npm install --no-save @playwright/test@<PLAYWRIGHT>`, the version the starters use, pinned here, in main's copy,
// so older apps are still checked. Elsewhere the checkpoint adds the app's web flows first.
// Exit code: 0 the app runs, 1 it doesn't (each problem listed), 2 a usage mistake. Plain Node 20+, no packages.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SPEC = join(HERE, 'app-runs.spec.mjs');
// In a project, the kit's copies (launchwright/skills/ beside launchwright/scripts/); in the plugin's source,
// the originals (skills/ beside scripts/).
const LIST_SCREENS = join(HERE, '..', 'skills', 'checkpoint', 'list-screens.mjs');
const HEALTH_CHECK = join(HERE, '..', 'skills', 'existing-app', 'health-check.mjs');
export const SMOKE_DIR = join('flows', '.lw-smoke');

export const NO_FLOWS = "This app has no web flows yet (no Playwright test package in package.json): the checkpoint adds them (the checkpoint skill, section 5). Until then this check can't open the app.";
export const PORT = 8097;
// The config for the run, written beside the spec: the app's own config is the branch's, so it isn't used.
export const CONFIG = `// Written by launchwright/scripts/app-runs.mjs for one run, and removed after it.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  testDir: '.',
  testMatch: 'app-runs.spec.mjs',
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:${PORT}',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: 'npx expo serve --port ${PORT}',
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    url: 'http://localhost:${PORT}',
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }],
});
`;
export const NO_PACKAGES = "The app's packages aren't installed (no node_modules/@playwright/test): run npm ci in the app folder first.";
export const NO_BROWSER = "The browser for this check isn't installed: run npx playwright install chromium in the app folder, or, where a Chromium is already installed, set CHROMIUM_PATH to it. Nothing about the app was checked in a browser.";
export const NO_BUILD = 'There is no web build (no dist/ folder): run it without --no-export, or npm run export:web first.';
// The Playwright the starters use (both package.json files say ~1.63.0, and the kit's tests check they agree).
export const PLAYWRIGHT = '1.63.0';
const EXPORT_MINUTES = 15;
export const inCI = (env) => ['true', '1'].includes(String(env?.CI ?? '').toLowerCase());

const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
};
const walk = (dir) => (existsSync(dir) ? readdirSync(dir).sort().flatMap((n) => {
  const p = join(dir, n);
  const st = statSync(p);
  return st.isDirectory() ? walk(p) : st.isFile() ? [p] : [];
}) : []);
const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

// What the app needs before this check can run. Problems in plain words, or []. In CI, Playwright's test package
// added for the run (prepare, below) counts, though package.json doesn't name it.
export function preflight(dir, { env = {} } = {}) {
  const pkg = readJson(join(dir, 'package.json'));
  if (!pkg) return [`No package.json in ${dir}: this check opens an Expo app's web build.`];
  const installed = existsSync(join(dir, 'node_modules', '@playwright', 'test'));
  if (!Object.hasOwn({ ...pkg.dependencies, ...pkg.devDependencies }, '@playwright/test') && !(inCI(env) && installed)) return [NO_FLOWS];
  if (!installed) return [NO_PACKAGES];
  return [];
}

// Gets the app ready for the check: in CI only, an app without Playwright's test package gets the starters'
// version for this run, never saved to its files. Then the preflight. `run` is spawnSync (a stand-in in the test).
export function prepare(dir, { env = process.env, run = spawnSync, log = console.log } = {}) {
  const pkg = readJson(join(dir, 'package.json'));
  const named = pkg && Object.hasOwn({ ...pkg.dependencies, ...pkg.devDependencies }, '@playwright/test');
  if (pkg && !named && inCI(env) && !existsSync(join(dir, 'node_modules', '@playwright', 'test'))) {
    log(`This app has no web flows yet, so Playwright's test package (${PLAYWRIGHT}) is added for this run only.`);
    const r = run('npm', ['install', '--no-save', '--no-audit', '--no-fund', `@playwright/test@${PLAYWRIGHT}`], { cwd: dir, encoding: 'utf8', env, timeout: 10 * 60_000, maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) return [`Playwright's test package couldn't be added for the run, so the app can't be opened in a browser. What npm said last:\n${tail(r.stderr || r.stdout || r.error?.message)}`];
  }
  return preflight(dir, { env });
}

// The checkpoint's settings for this check: the environment's where it sets them, otherwise kit.json's appRuns.
// In CI, only kit.json's: earlier steps there run the branch's own code (npm ci, its tests), which could write
// these to the job's environment and loosen the check.
export function settings(env = process.env, kitFile = join(HERE, '..', 'kit.json')) {
  const saved = readJson(kitFile)?.appRuns ?? {};
  const routes = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()) : list(v));
  if (inCI(env)) env = {};
  return {
    sample: env.SAMPLE_ROUTES ? list(env.SAMPLE_ROUTES) : routes(saved.sampleRoutes),
    skip: env.SKIP_ROUTES ? list(env.SKIP_ROUTES) : routes(saved.skipRoutes),
    allow: env.LW_SMOKE_ALLOW ? String(env.LW_SMOKE_ALLOW) : typeof saved.allow === 'string' ? saved.allow : '',
  };
}

// Keys in the web build: anyone who opens the app can read them. Kind and file only, never the value.
export async function scanBuild(dist) {
  const { keyKindsIn } = await import(pathToFileURL(HEALTH_CHECK).href);
  const problems = [];
  for (const f of walk(dist).filter((p) => /\.(m?js|html|json|map)$/.test(p))) {
    const kinds = new Set();
    for (const line of readFileSync(f, 'utf8').split('\n')) for (const k of keyKindsIn(line)) kinds.add(k);
    for (const k of kinds) problems.push(`The web build holds ${k} (in ${relative(dist, f).split('\\').join('/')}). Anyone who opens the app can read it: it goes where the keys skill says, never in the app, and this one needs replacing.`);
  }
  return problems;
}

// The screens to open: the build's own, plus the sample addresses, less the skipped ones. A screen that needs a
// value and has no sample of the same depth, or a build that is one page for everything, is a problem.
export async function smokeRoutes(dist, { sample = [], skip = [] } = {}) {
  const { listScreens } = await import(pathToFileURL(LIST_SCREENS).href);
  const { screens, needsValue, onePage } = listScreens(dist);
  const problems = [];
  if (onePage) problems.push('The web build is one page for everything: set "web" > "output" to "static" in app.json, then run this again.');
  const routes = [...new Set([...screens.filter((r) => !skip.includes(r)), ...sample])];
  const missing = needsValue.filter((r) => !skip.includes(r) && !sample.some((s) => s.split('/').length === r.split('/').length));
  if (missing.length) problems.push(`These screens need a sample address to open (SAMPLE_ROUTES, such as "${missing[0].replace(/\[[^\]]+\]/g, '1')}"): ${missing.join(', ')}.`);
  if (!routes.length && !onePage) problems.push('No screens found in the web build.');
  return { routes, problems };
}

const tail = (s, n = 15) => String(s || '').trim().split('\n').slice(-n).join('\n');
// The failed checks' own words from Playwright's report: each failed test's title line and the plain-words
// message the spec gave it (the lines after "Error:"), at most 40 lines.
export const passedCount = (said) => Number(/(\d+) passed/.exec(String(said || ''))?.[1] || 0);
export function failures(said) {
  const lines = String(said || '').split('\n');
  const keep = lines.filter((l) => /^\s*\d+\) \[|^\s*Error: /.test(l)).map((l) => l.trim());
  return keep.slice(0, 40).join('\n');
}

export async function appRuns(dir, { exportWeb = true, env = process.env, log = console.log, kitFile, run = spawnSync } = {}) {
  const started = Date.now();
  const done = (ok, problems) => ({ ok, problems, seconds: Math.round((Date.now() - started) / 1000) });
  const pre = prepare(dir, { env, run, log });
  if (pre.length) return done(false, pre);
  const set = settings(env, kitFile);
  if (set.allow) {
    try {
      new RegExp(set.allow, 'i');
    } catch {
      return done(false, [`The pattern for errors the app is allowed to log (appRuns "allow" in launchwright/kit.json, or LW_SMOKE_ALLOW) isn't a pattern this check can read: ${set.allow}`]);
    }
  }

  if (exportWeb) {
    log('Making the web build...');
    const r = run('npx', ['expo', 'export', '--platform', 'web'], { cwd: dir, encoding: 'utf8', env: { ...env, CI: '1', EXPO_NO_TELEMETRY: '1' }, maxBuffer: 64 * 1024 * 1024, timeout: EXPORT_MINUTES * 60_000 });
    if (r.error?.code === 'ETIMEDOUT') return done(false, [`The web build took more than ${EXPORT_MINUTES} minutes and was stopped, so the app can't open.`]);
    if (r.status !== 0) return done(false, [`The web build didn't build, so the app can't open. What it said last:\n${tail(r.stderr || r.stdout)}`]);
  }
  const dist = join(dir, 'dist');
  if (!existsSync(dist)) return done(false, [NO_BUILD]);

  const problems = await scanBuild(dist);
  const { routes, problems: routeProblems } = await smokeRoutes(dist, { sample: set.sample, skip: set.skip });
  problems.push(...routeProblems);
  if (!routes.length) return done(false, problems);

  const smoke = join(dir, SMOKE_DIR);
  const output = mkdtempSync(join(env.TMPDIR || tmpdir(), 'lw-smoke-'));
  let r;
  try {
    mkdirSync(smoke, { recursive: true });
    copyFileSync(SPEC, join(smoke, 'app-runs.spec.mjs'));
    writeFileSync(join(smoke, 'app-runs.config.mjs'), CONFIG);
    log(`Opening ${routes.length} screen(s) in a browser at a phone's size: ${routes.join(', ')}`);
    r = spawnSync('npx', ['playwright', 'test', '--config', join(SMOKE_DIR, 'app-runs.config.mjs').split('\\').join('/'), '--project', 'phone', '--output', output, '--reporter', 'line'], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...env, CI: '1', EXPO_NO_TELEMETRY: '1', LW_SMOKE: '1', LW_SMOKE_ROUTES: JSON.stringify(routes), LW_SMOKE_ALLOW: set.allow },
      maxBuffer: 64 * 1024 * 1024,
    });
  } finally {
    rmSync(smoke, { recursive: true, force: true });
    rmSync(output, { recursive: true, force: true });
  }
  const said = `${r.stdout || ''}\n${r.stderr || ''}`;
  if (/Executable doesn't exist|browserType\.launch|Please run the following command to download new browsers/i.test(said)) {
    problems.push(NO_BROWSER);
  } else if (r.status !== 0) {
    problems.push(`The app doesn't run as it should in the browser. What the run said:\n${failures(said) || tail(said, 40)}`);
  } else if (passedCount(said) !== routes.length * 2) {
    problems.push(`The browser run passed ${passedCount(said)} of the ${routes.length * 2} checks it should have run (two for each screen), so the app wasn't fully checked. What it said last:\n${tail(said)}`);
  }
  return done(!problems.length, problems);
}

async function main(argv) {
  const args = argv.slice(2);
  const known = ['--dir', '--no-export', '--prepare'];
  const di = args.indexOf('--dir');
  const stray = args.filter((a, k) => !(known.includes(a) || (k > 0 && args[k - 1] === '--dir')));
  if (stray.length || (di >= 0 && (!args[di + 1] || args[di + 1].startsWith('--')))) {
    console.error('Usage: node launchwright/scripts/app-runs.mjs [--dir <app folder>] [--no-export | --prepare]');
    return 2;
  }
  let dir = di >= 0 ? resolve(args[di + 1]) : null;
  if (!dir) {
    const kit = readJson(join(HERE, '..', 'kit.json'));
    if (typeof kit?.appPath === 'string' && kit.appPath) dir = resolve(HERE, '..', '..', kit.appPath);
  }
  if (!dir) {
    console.error('Usage: node launchwright/scripts/app-runs.mjs [--dir <app folder>]  (without --dir, the app folder in launchwright/kit.json)');
    return 2;
  }
  if (args.includes('--prepare')) {
    const problems = prepare(dir);
    if (problems.length) {
      console.error(`The app isn't ready for this check. ${problems.length} problem(s):`);
      for (const p of problems) console.error(`  - ${p}`);
      return 1;
    }
    console.log('The app is ready for the browser check.');
    return 0;
  }
  const { ok, problems, seconds } = await appRuns(dir, { exportWeb: !args.includes('--no-export') });
  if (!ok) {
    console.error(`The app doesn't run yet (${seconds} s). ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  console.log(`The app runs: every screen opened and its taps worked (${seconds} s).`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv);
