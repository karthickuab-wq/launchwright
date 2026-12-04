#!/usr/bin/env node
// The store check (D-71), as a kit script, so every app the kit looks after runs the kit's current check before
// a store send, whatever its own scripts are (like check-ios.mjs). It runs, in order:
//   1. for an app made from a Launchwright starter, the starter's own check with --store
//      (templates/expo-app/scripts/check-starter.mjs, the one source; the kit copies it beside this file): --ready,
//      and the store items a file can show. For an app the user already had (no "launchwright" template in its
//      package.json), only the store items (its storeItems), since the rest is made for the starters;
//   2. a scan of the app's own files for keys (the existing-app health check's keyKindsIn), naming each kind and
//      file, never the value;
//   3. for a phone app (any Expo app whose app.json doesn't limit its platforms to ones without ios and android),
//      the store answers file (project/store/listing.md) against the app: make-answers' own
//      checks, the privacy policy's address the same in app.json and in both stores' answers, the Support URL on
//      the same site, no field still marked Draft that "Approved by the user" doesn't name, and the
//      privacy answers saying what Expo Observe records exactly when the app has it.
//
//   node launchwright/scripts/check-store.mjs              the app folder in launchwright/kit.json (appPath)
//   node launchwright/scripts/check-store.mjs --dir <app>  another folder
//   --listing <file>   another store answers file (the default is the project's project/store/listing.md)
//   --only apple|google  the app is in one store only
//
// Run it from the project's top folder, with the app's packages installed (the starter check's ready part reads
// their iPhone code). Exit code: 0 all good, 1 something is missing (each listed), 2 a usage mistake.
// Plain Node 20+, no packages.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// In a project, the kit's copies; in the plugin's source, the originals. The skills sit at the same place
// relative to this file in both (launchwright/skills/ beside launchwright/scripts/, or skills/ beside scripts/).
const STARTER_CHECK = [join(HERE, 'check-starter.mjs'), join(HERE, '..', 'templates', 'expo-app', 'scripts', 'check-starter.mjs')].find((p) => existsSync(p));
const MAKE_ANSWERS = join(HERE, '..', 'skills', 'launch-prep', 'make-answers.mjs');
const HEALTH_CHECK = join(HERE, '..', 'skills', 'existing-app', 'health-check.mjs');
const SKIP = new Set(['node_modules', '.git', 'dist', 'web-build', '.expo', 'test-results', 'playwright-report', 'coverage', 'assets', 'android', 'ios']);
// The kit's and the project's own folders, there when the app sits at the top of the project (appPath "."):
// skipped only at the app folder's top, and only when it is the project's top (launchwright/kit.json is there),
// so an app's own folder of the same name (src/features/project/) is still read.
export const projectTopSkips = (dir) => (existsSync(join(dir, 'launchwright', 'kit.json')) ? new Set(['launchwright', 'project']) : new Set());

const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
};
const walk = (dir, keep, top = new Set()) => (existsSync(dir) ? readdirSync(dir).sort().flatMap((n) => {
  const p = join(dir, n);
  if (SKIP.has(n) || top.has(n)) return [];
  const st = statSync(p);
  return st.isDirectory() ? walk(p, keep) : st.isFile() && keep(p) ? [p] : [];
}) : []);

// The field of one store, by the store website's own name for it (any case).
const field = (fields, ...names) => (fields || []).find((f) => names.some((n) => f.name.toLowerCase() === n.toLowerCase()));
const firstLine = (s) => String(s || '').trim().split('\n')[0].trim();
const hostOf = (url) => {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
};

// A phone app, from app.json itself (not the starter it came from): every Expo app is one unless its platforms
// list names neither ios nor android (the web starter's ["web"]), since Expo's default is all three.
export const isPhoneApp = (app) => !Array.isArray(app?.platforms) || ['ios', 'android'].some((k) => app.platforms.includes(k));

// The "## Approved by the user" part of the answers file: its list lines, lower case. "None yet." is none.
export function approvedLines(text) {
  const m = /^## Approved by the user\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text);
  if (!m) return [];
  return m[1].split('\n').filter((l) => /^\s*[-*]\s+/.test(l) && !/none yet/i.test(l)).map((l) => l.toLowerCase());
}
// A field marked Draft is approved once that list names it: its own name, or what its Draft line says waits
// (up to the first comma, without "the" and "itself": "the privacy policy itself, which you approve first"
// waits for "privacy policy").
export function draftApproved(f, approved) {
  const what = firstLine(f.draft).split(',')[0].replace(/^the\s+/i, '').replace(/\s+itself$/i, '').trim().toLowerCase();
  return approved.some((l) => l.includes(f.name.toLowerCase()) || (what.length >= 4 && l.includes(what)));
}

export async function checkStore(dir, { listing = null, only = null } = {}) {
  const problems = [];
  const pkg = readJson(join(dir, 'package.json')) || {};
  const app = readJson(join(dir, 'app.json'))?.expo || {};
  const phone = isPhoneApp(app);

  // 1. The starter's check, store level; for an app the user already had, the store items alone.
  const { check, storeItems } = await import(pathToFileURL(STARTER_CHECK).href);
  const { keyKindsIn, isEnvFile } = await import(pathToFileURL(HEALTH_CHECK).href);
  const files = walk(dir, (p) => /\.(tsx?|jsx?|mjs|cjs|json)$/.test(p) && !isEnvFile(p) && !/(^|\/)package-lock\.json$/.test(p.split('\\').join('/')), projectTopSkips(dir));
  if (pkg.launchwright?.template) problems.push(...check(dir, { store: true }));
  else {
    const sourceText = files.filter((f) => /\.(tsx?|jsx?)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
    problems.push(...storeItems(dir, { pkg, app, phone, sourceText }));
  }

  // 2. Keys in the app's own files.
  for (const f of files) {
    const kinds = new Set();
    for (const line of readFileSync(f, 'utf8').split('\n')) for (const k of keyKindsIn(line)) kinds.add(k);
    for (const k of kinds) problems.push(`${relative(dir, f).split('\\').join('/')} holds ${k}. A key never goes in the app's files: it goes where the keys skill says, and this one needs replacing, since anyone could read it.`);
  }

  // 3. The store answers, for a phone app.
  if (!phone) return problems;
  const file = listing || join(HERE, '..', '..', 'project', 'store', 'listing.md');
  if (!existsSync(file)) {
    problems.push('There are no store answers yet (project/store/listing.md): launch preparation writes them before the store send (the launch-prep skill, section 2).');
    return problems;
  }
  const text = readFileSync(file, 'utf8');
  const { parse } = await import(pathToFileURL(MAKE_ANSWERS).href);
  const { stores, problems: answers } = parse(text, { only });
  problems.push(...answers.map((p) => `Store answers: ${p}`));
  const apple = stores.apple;
  const google = stores.google;

  // The privacy policy's address: one address, in the app and in each store's answers.
  const url = app.extra?.privacyPolicyUrl;
  const want = [];
  if (apple) want.push(['App Store', field(apple, 'Privacy Policy URL')]);
  if (google) want.push(['Google Play', field(google, 'Privacy policy')]);
  for (const [store, f] of want) {
    if (!f) problems.push(`Store answers: ${store} has no privacy policy field.`);
    else if (typeof url === 'string' && firstLine(f.answer) !== url) problems.push(`Store answers: ${store}'s privacy policy is ${firstLine(f.answer) || '(empty)'}, but the app opens ${url} (app.json, expo.extra.privacyPolicyUrl). They must be the same page.`);
  }
  if (apple) {
    const support = field(apple, 'Support URL');
    const at = hostOf(firstLine(support?.answer));
    if (!support) problems.push('Store answers: App Store has no Support URL.');
    else if (typeof url === 'string' && hostOf(url) && at !== hostOf(url)) problems.push(`Store answers: the Support URL is ${firstLine(support.answer) || '(empty)'}, not on the privacy policy's site (${hostOf(url)}): the two pages live together (the launch-prep skill, section 2c).`);
  }

  // Drafts the user hasn't approved.
  const approved = approvedLines(text);
  for (const [k, fields] of Object.entries(stores)) {
    for (const f of fields) if (f.draft && !draftApproved(f, approved)) problems.push(`Store answers: ${k === 'apple' ? 'App Store' : 'Google Play'}, "${f.name}" is still a draft (${f.draft}), and "Approved by the user" doesn't name it. Send it only once the user has approved it.`);
  }

  // Crash reports and the privacy answers (D-52): what Expo Observe records is in both, exactly when it's in the app.
  const observe = Object.hasOwn({ ...pkg.dependencies, ...pkg.devDependencies }, 'expo-observe');
  const privacy = [];
  if (apple) privacy.push(['App Store', apple.filter((f) => /app privacy/i.test(f.name))]);
  if (google) privacy.push(['Google Play', google.filter((f) => /data safety/i.test(f.name))]);
  for (const [store, fs] of privacy) {
    const says = fs.some((f) => /crash/i.test(f.answer));
    if (observe && !says) problems.push(`Store answers: the app has crash reports (expo-observe), but ${store}'s privacy answers (${store === 'App Store' ? 'a field named App Privacy' : 'a field named Data safety'}) don't say it collects crash data (the launch-prep skill, section 3).`);
    if (!observe && says) problems.push(`Store answers: ${store}'s privacy answers say the app collects crash data, but it has no crash reports (no expo-observe). Say only what it collects.`);
  }
  return problems;
}

async function main(argv) {
  const args = argv.slice(2);
  const val = (name) => {
    const i = args.indexOf(name);
    return i < 0 ? undefined : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
  };
  const takes = ['--dir', '--listing', '--only'];
  const stray = args.filter((a, k) => !(takes.includes(a) || (k > 0 && takes.includes(args[k - 1]))));
  const only = val('--only');
  if (stray.length || takes.some((t) => val(t) === null) || (only !== undefined && !['apple', 'google'].includes(only)) || !STARTER_CHECK) {
    console.error('Usage: node launchwright/scripts/check-store.mjs [--dir <app folder>] [--listing <answers file>] [--only apple|google]');
    return 2;
  }
  let dir = val('--dir') ? resolve(val('--dir')) : null;
  if (!dir) {
    const kit = readJson(join(HERE, '..', 'kit.json'));
    if (typeof kit?.appPath === 'string' && kit.appPath) dir = resolve(HERE, '..', '..', kit.appPath);
  }
  if (!dir) {
    console.error('Usage: node launchwright/scripts/check-store.mjs [--dir <app folder>]  (without --dir, the app folder in launchwright/kit.json)');
    return 2;
  }
  if (!existsSync(join(dir, 'app.json')) || !existsSync(join(dir, 'package.json'))) {
    console.error(`No app.json and package.json in ${dir}: this check reads an Expo app's files.`);
    return 1;
  }
  const problems = await checkStore(dir, { listing: val('--listing') ? resolve(val('--listing')) : null, only: only || null });
  if (problems.length) {
    console.error(`${problems.length} problem(s) before a store send:`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  console.log('Store check: all good.');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv);
