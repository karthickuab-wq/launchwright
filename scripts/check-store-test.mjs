#!/usr/bin/env node
// The test for scripts/check-store.mjs (D-71), on a copy of the phone starter with the walkthrough's store answers
// (skills/launch-prep/examples/usewell-listing.md). The starter's own --store items are tested in the starters'
// starter-test.mjs; here, that they run, and what this script adds:
// - the privacy policy's address, one address in app.json and in both stores' answers;
// - the Support URL on the privacy policy's site;
// - a field still marked Draft passes only once "Approved by the user" names it;
// - crash reports (expo-observe) and the privacy answers agree, both ways;
// - a key in the app's own files fails, named by kind and file, never by value; a .env file isn't read;
// - a web app has no store answers to check; a phone app with none is told where they come from;
// - an app the user already had (no starter, a minimal Expo app) gets the store items alone, never the starter's
//   own rules, and is a phone app by its app.json; the kit's launchwright/ and project/ folders beside an app at
//   the top aren't scanned for keys;
// - the script run as a project runs it (exit codes), and, broken once on a temp copy of the kit, the
//   address check lets a wrong address through, so the case that catches it is real.
// Usage: node scripts/check-store-test.mjs        Exit code 1 lists every failed case.
// Plain Node 20+, no packages.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { approvedLines, checkStore, draftApproved, isPhoneApp } from './check-store.mjs';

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
const SCRIPT = join(ROOT, 'scripts', 'check-store.mjs');
const EXAMPLE = readFileSync(join(ROOT, 'skills', 'launch-prep', 'examples', 'usewell-listing.md'), 'utf8');
const failures = [];
let passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failures.push(`${name}${detail ? `: ${detail}` : ''}`); };
const temp = mkdtempSync(join(tmpdir(), 'lw-check-store-'));

// A copy of the phone starter, its privacy address set as the store answers have it.
const app = join(temp, 'app');
cpSync(join(ROOT, 'templates', 'expo-app'), app, { recursive: true, filter: (p) => !p.includes('node_modules') });
const json = (rel, change) => writeFileSync(join(app, rel), JSON.stringify(change(JSON.parse(readFileSync(join(app, rel), 'utf8'))), null, 2));
json('app.json', (a) => { a.expo.extra = { ...a.expo.extra, privacyPolicyUrl: 'https://usewell.app/privacy' }; return a; });
const listing = join(temp, 'listing.md');
const approve = (text) => text.replace('## Approved by the user\nEach piece of text the user approved, and the date. Approved text isn\'t changed without asking again.\n\n- None yet.', '## Approved by the user\nEach piece of text the user approved, and the date. Approved text isn\'t changed without asking again.\n\n- The privacy policy, Dec 2, 2026.');
const run = async (text, opts = {}) => {
  writeFileSync(listing, text);
  return checkStore(app, { listing, ...opts });
};
const ours = (problems) => problems.filter((p) => p.startsWith('Store answers:') || p.includes(' holds ') || p.includes('no store answers'));

// 1. The starter's own --store check runs first.
let all = await run(approve(EXAMPLE));
check('the starter\'s store check runs (its starter-screen item shows on an untouched starter)', all.some((p) => p.includes('A starter screen is still there')), all.join(' | '));

// 2. The walkthrough's answers, approved, with the same address: nothing of ours.
check('the example answers, approved, match the app', ours(all).length === 0, ours(all).join(' | '));

// 3. Drafts.
let got = ours(await run(EXAMPLE));
check('an unapproved draft is named, in each store', got.length === 2 && got.some((p) => p.includes('App Store, "Privacy Policy URL" is still a draft')) && got.some((p) => p.includes('Google Play, "Privacy policy" is still a draft')), got.join(' | '));
check('approved lines: "None yet" is none', approvedLines(EXAMPLE).length === 0);
const field = { name: 'Privacy Policy URL', draft: 'the privacy policy itself, which you approve first' };
check('draft approval: by what the Draft line waits for', draftApproved(field, ['- the privacy policy, dec 2']));
check('draft approval: by the field\'s own name', draftApproved(field, ['- privacy policy url, dec 2']));
check('draft approval: another approval doesn\'t count', !draftApproved(field, ['- the description, dec 2']));

// 4. The privacy policy's address.
got = ours(await run(approve(EXAMPLE).replaceAll('https://usewell.app/privacy', 'https://usewell.app/privacy-old')));
check('another privacy address in the answers than in the app is named, both stores', got.filter((p) => p.includes('https://usewell.app/privacy-old') && p.includes('expo.extra.privacyPolicyUrl')).length === 2, got.join(' | '));
got = ours(await run(approve(EXAMPLE).replace('### Privacy policy\n', '### Privacy link\n')));
check('a store with no privacy policy field is said', got.some((p) => p.includes('Google Play has no privacy policy field')), got.join(' | '));
got = ours(await run(approve(EXAMPLE).replace(/\n## Google Play[\s\S]*?(?=\n## Screenshots)/, '\n'), { only: 'apple' }));
check('--only apple: no Google Play answers needed', got.length === 0, got.join(' | '));

// 5. The Support URL.
got = ours(await run(approve(EXAMPLE).replace('https://usewell.app/help', 'https://help.example-host.com/usewell')));
check('a Support URL on another site is named', got.some((p) => p.includes('the Support URL is https://help.example-host.com/usewell') && p.includes('usewell.app')), got.join(' | '));
got = ours(await run(approve(EXAMPLE).replace('https://usewell.app/help', 'https://usewell.app/support')));
check('a Support URL on the same site passes', got.length === 0, got.join(' | '));

// 6. Crash reports and the privacy answers.
const privacyFields = (crash) => approve(EXAMPLE)
  .replace('### Promotional Text', `### App Privacy\n*Where:* App Privacy\n${crash ? 'Diagnostics: crash data, not linked to you' : 'Data not collected'}\n\n### Promotional Text`)
  .replace('### Ads', `### Data safety\n*Where:* App content, Data safety\n${crash ? 'App info and performance: crash logs' : 'No data collected'}\n\n### Ads`);
json('package.json', (p) => { p.dependencies['expo-observe'] = '~1.0.0'; return p; });
got = ours(await run(privacyFields(false)));
check('crash reports in the app, not in the privacy answers: both stores named', got.filter((p) => p.includes("don't say it collects crash data")).length === 2, got.join(' | '));
got = ours(await run(privacyFields(true)));
check('crash reports in the app and in both privacy answers pass', got.length === 0, got.join(' | '));
json('package.json', (p) => { delete p.dependencies['expo-observe']; return p; });
got = ours(await run(privacyFields(true)));
check('crash data in the answers with no crash reports in the app is named', got.filter((p) => p.includes('has no crash reports')).length === 2, got.join(' | '));

// 7. Keys in the app's own files. Made up in pieces, so no file here holds anything that looks like a key.
const secret = ['sk', 'live', 'Qw7'.repeat(8)].join('_');
writeFileSync(join(app, 'src', 'pay.ts'), `export const key = "${secret}";\n`);
writeFileSync(join(app, '.env.local'), `STRIPE_SECRET_KEY=${secret}\n`);
got = ours(await run(approve(EXAMPLE)));
check('a key in the app\'s files is named by kind and file', got.length === 1 && got[0].startsWith('src/pay.ts holds a Stripe secret key (live)'), got.join(' | '));
check('the key\'s value is never said', !got.join('').includes('Qw7Qw7'));
rmSync(join(app, 'src', 'pay.ts'));
got = ours(await run(approve(EXAMPLE)));
check('a .env file is never read by this check', got.length === 0, got.join(' | '));
rmSync(join(app, '.env.local'));

// 8. Which apps have store answers.
got = ours(await checkStore(app, { listing: join(temp, 'no-such-listing.md') }));
check('a phone app with no store answers is told where they come from', got.length === 1 && got[0].includes('launch-prep skill, section 2'), got.join(' | '));
const web = join(temp, 'web');
cpSync(join(ROOT, 'templates', 'web-app'), web, { recursive: true, filter: (p) => !p.includes('node_modules') });
got = ours(await checkStore(web, { listing: join(temp, 'no-such-listing.md') }));
check('a web app has no store answers to check', got.length === 0, got.join(' | '));

// 8b. An app the user already had: a minimal Expo app, no starter, the project's folders beside it (appPath ".").
const old = join(temp, 'old-app');
const put = (rel, text) => { mkdirSync(dirname(join(old, rel)), { recursive: true }); writeFileSync(join(old, rel), text); };
const json2 = (base, rel, change) => writeFileSync(join(base, rel), JSON.stringify(change(JSON.parse(readFileSync(join(base, rel), 'utf8'))), null, 2));
put('package.json', JSON.stringify({ name: 'usewell', dependencies: { expo: '~52.0.0', react: '18.3.1', 'react-native': '0.76.0' } }, null, 2));
put('app.json', JSON.stringify({ expo: { name: 'Usewell', slug: 'usewell', version: '1.0.0', ios: { bundleIdentifier: 'app.usewell' }, android: { package: 'app.usewell' }, extra: { privacyPolicyUrl: 'https://usewell.app/privacy' } } }, null, 2));
put('eas.json', JSON.stringify({ cli: { appVersionSource: 'remote' }, build: { production: { autoIncrement: true } } }, null, 2));
put('App.tsx', "import Constants from 'expo-constants';\nexport const privacy = Constants.expoConfig?.extra?.privacyPolicyUrl;\nexport const label = 'Privacy policy';\n");
put('launchwright/kit.json', JSON.stringify({ appPath: '.' }));
put('launchwright/skills/existing-app/health-check-test.mjs', `const sample = "${secret}";\n`);
put('project/notes.json', `{ "sample": "${secret}" }\n`);
let olds = [];
let crashed = null;
try {
  olds = await checkStore(old, { listing: join(temp, 'no-such-listing.md') });
} catch (e) {
  crashed = e;
}
check('an app the user already had: no crash on the starter\'s own files', crashed === null, String(crashed));
check('an app the user already had: none of the starter\'s own rules', !olds.some((p) => /"launchwright": \{ "template"|Expo SDK must be 56|tokens\.json|app\.config\.js|phone-flow tests/.test(p)), olds.join(' | '));
check('an app the user already had: the kit\'s launchwright/ and project/ folders aren\'t scanned for keys', !olds.some((p) => p.includes(' holds ')), olds.join(' | '));
check('an app the user already had is a phone app by its app.json: its store answers are asked for', olds.length === 1 && olds[0].includes('no store answers yet'), olds.join(' | '));
writeFileSync(listing, approve(EXAMPLE).replaceAll('https://usewell.app/privacy', 'https://usewell.app/privacy-old'));
olds = await checkStore(old, { listing });
check('an app the user already had: its store answers are checked (a wrong address is named, a false pass before)', olds.filter((p) => p.includes('privacy-old')).length === 2, olds.join(' | '));
put('App.tsx', "export const nothing = 1;\n");
olds = await checkStore(old, { listing: join(temp, 'no-such-listing.md') });
check('an app the user already had: the store items still run (no privacy link is named)', olds.some((p) => p.includes('No screen opens the privacy policy')), olds.join(' | '));
check('phone app: any Expo app unless its platforms name neither ios nor android', isPhoneApp({ ios: {} }) && isPhoneApp({}) && isPhoneApp({ web: {} }) && isPhoneApp({ platforms: ['android', 'web'] }) && !isPhoneApp({ platforms: ['web'] }));
// An app.json with no iPhone or Android settings and no platforms is still a phone app: its answers are checked.
json2(old, 'app.json', (a) => { delete a.expo.ios; delete a.expo.android; return a; });
olds = await checkStore(old, { listing: join(temp, 'no-such-listing.md') });
check('an app the user already had, with no ios, android or platforms in app.json, is a phone app', olds.some((p) => p.includes('no store answers yet')), olds.join(' | '));
// A folder of the app's own named project or launchwright, deeper down, is read; at the top of a folder that
// isn't the project's top, it's read too.
put('src/features/project/pay.ts', `export const key = "${secret}";\n`);
olds = await checkStore(old, { listing: join(temp, 'no-such-listing.md') });
check('a key in the app\'s own src/features/project/ folder is found', olds.some((p) => p.startsWith('src/features/project/pay.ts holds ')), olds.join(' | '));
rmSync(join(old, 'src'), { recursive: true });
rmSync(join(old, 'launchwright', 'kit.json'));
olds = await checkStore(old, { listing: join(temp, 'no-such-listing.md') });
check('launchwright/ is skipped only at the project\'s top (where launchwright/kit.json is)', olds.some((p) => p.startsWith('launchwright/skills/existing-app/health-check-test.mjs holds ')), olds.join(' | '));

// 9. The script itself.
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
let r = cli('--frobnicate');
check('script: an unknown option is a usage mistake, exit 2', r.status === 2 && r.stderr.includes('Usage'), r.stderr);
r = cli('--dir', app, '--only', 'windows');
check('script: --only takes apple or google', r.status === 2);
r = cli('--dir', join(temp, 'nothing-here'));
check('script: a folder with no app is said, exit 1', r.status === 1 && r.stderr.includes('No app.json'), r.stderr);
writeFileSync(listing, EXAMPLE);
r = cli('--dir', app, '--listing', listing);
check('script: problems are listed, exit 1', r.status === 1 && r.stderr.includes('problem(s) before a store send') && r.stderr.includes('is still a draft'), r.stderr);

// 10. Broken once, on a temp copy of the kit: without the address comparison, a wrong address gets through.
const kit = join(temp, 'kit');
for (const rel of ['scripts/check-store.mjs', 'skills/launch-prep/make-answers.mjs', 'scripts/check-page.mjs', 'skills/existing-app/health-check.mjs', 'templates/expo-app/scripts/check-starter.mjs', 'templates/expo-app/scripts/apply-design.mjs']) {
  mkdirSync(dirname(join(kit, rel)), { recursive: true });
  writeFileSync(join(kit, rel), readFileSync(join(ROOT, rel), 'utf8'));
}
const copy = join(kit, 'scripts', 'check-store.mjs');
const wrong = approve(EXAMPLE).replaceAll('https://usewell.app/privacy', 'https://usewell.app/privacy-old');
writeFileSync(listing, wrong);
const fromCopy = async () => ours(await (await import(`${pathToFileURL(copy).href}?v=${Date.now()}`)).checkStore(app, { listing }));
check('break it once: the kit copy, unbroken, catches the wrong address', (await fromCopy()).some((p) => p.includes('privacy-old')));
writeFileSync(copy, readFileSync(copy, 'utf8').replace("typeof url === 'string' && firstLine(f.answer) !== url", 'false'));
check('break it once: broken, the wrong address gets through (so the case is real)', !(await fromCopy()).some((p) => p.includes('privacy-old')));

rmSync(temp, { recursive: true, force: true });
if (failures.length) {
  console.error(`${failures.length} failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`check-store: all ${passed} cases passed.`);
