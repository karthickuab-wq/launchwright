#!/usr/bin/env node
// Tests for the starter's own scripts: apply-design, make-icons and check-starter. Each check is
// shown to fail on something broken on purpose, in a temporary copy, so a check that can't fail
// can't pass for nothing. Plain Node 20+, no packages.
//   node scripts/starter-test.mjs
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyTokens, format, parseDesign } from './apply-design.mjs';
import { check } from './check-starter.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The workflows: in the plugin's template, workflows/; in an app, .eas/workflows, where the kit copies them.
const WF = existsSync(join(ROOT, 'workflows')) ? 'workflows' : '.eas/workflows';
const SKIP = new Set(['node_modules', 'dist', '.expo', 'web-build', 'test-results', 'assets']);
let failures = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

function copy() {
  const dir = mkdtempSync(join(tmpdir(), 'starter-'));
  cpSync(ROOT, dir, { recursive: true, filter: (src) => !SKIP.has(src.split(/[\\/]/).pop()) });
  return dir;
}
const edit = (dir, file, fn) => writeFileSync(join(dir, file), fn(readFileSync(join(dir, file), 'utf8')));
const json = (dir, file, fn) => edit(dir, file, (s) => `${JSON.stringify(fn(JSON.parse(s)), null, 2)}\n`);
const withCopy = (fn) => { const dir = copy(); try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); } };
const failsWith = (problems, text) => assert.ok(problems.some((p) => p.includes(text)), `expected a problem mentioning "${text}", got:\n${problems.join('\n') || '(none)'}`);

const GUIDE = `# The design guide
## The style chosen
**Calm and airy**, chosen today.
## Colours
| Name | What it's for | Value |
| --- | --- | --- |
| bg | Background | #FBFAF6 |
| surface | Cards | #F1F3EC |
| ink | Text | #1F2A22 |
| muted | Second lines | #66706A |
| line | Dividers | #E3E6DE |
| accent | Main button | #3F7A5A |
| accent-ink | Words on the main button | #FFFFFF |
| accent-soft | Second buttons | #EDF5EF |
| warn, warn-soft | The tag | #B2452C, #F8E6E0 |
| amber, amber-soft | The tag | #8A5A00, #FBF1DA |
| good, good-soft | The tag | #2F6B45, #E5F1E8 |
## Type
| Use | Size | Weight |
| --- | --- | --- |
| Screen title | 30 | Bold (750) |
| Section heading | 18 | Bold (700) |
| Body and list items | 16 | Regular; names semibold (650) |
| Second lines, amounts | 14 | Regular |
| Tags | 13 | Semibold (650) |
| Main button | 17 | Bold (700) |
## Spacing and shapes
- **Spacing steps:** 4, 8, 12, 16, 20, 24.
- **Corners:** 18 on cards and buttons; 12 on tiles.
`;

const base = () => JSON.parse(readFileSync(join(ROOT, 'src/theme/tokens.json'), 'utf8'));

test('the guide is read: colours (two to a row), type, spacing, corners and the style name', () => {
  const g = parseDesign(GUIDE);
  assert.equal(g.style, 'Calm and airy');
  assert.equal(g.colors.accentInk, '#FFFFFF');
  assert.equal(g.colors.warn, '#B2452C');
  assert.equal(g.colors.warnSoft, '#F8E6E0');
  assert.deepEqual(g.type.title, { size: 30, weight: '700' });
  assert.deepEqual(g.type.body, { size: 16, weight: '400' }, 'the first weight word wins');
  assert.deepEqual(g.type.small, { size: 14, weight: '400' });
  assert.deepEqual(g.type.tag, { size: 13, weight: '600' });
  assert.deepEqual(g.spacing, [4, 8, 12, 16, 20, 24]);
  assert.equal(g.radius, 18);
  assert.deepEqual(g.problems, []);
});

test('the guide fills the theme, and the result still passes the readable-colours rule', () => {
  const { tokens, problems } = applyTokens(base(), parseDesign(GUIDE));
  assert.deepEqual(problems, []);
  assert.equal(tokens.colors.accent, '#3F7A5A');
  assert.equal(tokens.radius, 18);
  assert.equal(tokens.style, 'Calm and airy');
  assert.equal(format(tokens), format(JSON.parse(format(tokens))), 'writing it twice changes nothing');
});

test('a guide with a colour missing is refused, and says which', () => {
  const { problems } = applyTokens(base(), parseDesign(GUIDE.replace('| line | Dividers | #E3E6DE |\n', '')));
  failsWith(problems, 'no value for: line');
});

test('a guide with a faint text colour is refused, and says which pair', () => {
  const { problems } = applyTokens(base(), parseDesign(GUIDE.replace('#66706A', '#B8BEB9')));
  failsWith(problems, 'muted');
});

test('a guide with text under 13 is refused', () => {
  const { problems } = applyTokens(base(), parseDesign(GUIDE.replace('| Tags | 13 |', '| Tags | 11 |')));
  failsWith(problems, 'under 13');
});

test('a value that is not a # colour is refused', () => {
  failsWith(applyTokens(base(), parseDesign(GUIDE.replace('#3F7A5A', 'green'))).problems, 'isn\'t a # colour');
});

test('the untouched starter passes the check', () => {
  assert.deepEqual(check(ROOT, { starter: true }), []);
});

test('a package whose name only contains a tracking word is not refused', () => {
  const dir = copy();
  try {
    for (const name of ['@react-native-segmented-control/segmented-control', 'react-native-adjustable-text']) {
      json(dir, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, [name]: '1.0.0' } }));
    }
    assert.deepEqual(check(dir, { starter: true }), []);
    json(dir, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, '@segment/analytics-react-native': '1.0.0', '@sentry/react-native': '1.0.0' } }));
    assert.equal(check(dir, { starter: true }).filter((m) => m.includes('analytics or tracking')).length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the check refuses what it must, each shown on a broken copy', () => {
  const kind = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).launchwright.template;
  const files = readdirSync(join(ROOT, WF)).sort();
  const CHECKPOINT = files.find((f) => /\[checkpoint\]/.test(readFileSync(join(ROOT, WF, f), 'utf8')));
  const RELEASE = files.filter((f) => /require-approval/.test(readFileSync(join(ROOT, WF, f), 'utf8')));
  assert.ok(CHECKPOINT && RELEASE.length, 'the starter has a checkpoint workflow and a release workflow');
  const cases = [
    ['an old Expo SDK', (d) => json(d, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, expo: '~55.0.1' } })), 'SDK must be 56 or later'],
    ['a deploy script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, deploy: 'eas deploy --prod' } })), '"deploy"'],
    ['a package from a folder', (d) => json(d, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, helper: 'file:./helper' } })), 'The package "helper" in dependencies comes from "file:./helper", not the npm registry'],
    ['a package from GitHub', (d) => json(d, 'package.json', (p) => ({ ...p, devDependencies: { ...p.devDependencies, tool: 'someone/tool' } })), 'The package "tool" in devDependencies comes from "someone/tool"'],
    // example.org is a fake address; the test writes it into a copy of package.json and installs nothing.
    ['a package from git', (d) => json(d, 'package.json', (p) => ({ ...p, optionalDependencies: { tool: 'git+https://example.org/tool.git' } })), 'The package "tool" in optionalDependencies comes from'],
    ['a package under another name', (d) => json(d, 'package.json', (p) => ({ ...p, peerDependencies: { react: 'npm:other-react@1.0.0' } })), 'The package "react" in peerDependencies comes from'],
    ['a package from a tarball', (d) => json(d, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, helper: 'helper-1.0.0.tgz' } })), 'The package "helper" in dependencies comes from'],
    ['a package from a workspace', (d) => json(d, 'package.json', (p) => ({ ...p, workspaces: ['packages/*'], dependencies: { ...p.dependencies, helper: 'workspace:*' } })), 'package.json has "workspaces"'],
    ['packages swapped by overrides', (d) => json(d, 'package.json', (p) => ({ ...p, overrides: { react: 'file:./react' } })), 'package.json has "overrides"'],
    ['packages swapped by resolutions', (d) => json(d, 'package.json', (p) => ({ ...p, resolutions: { react: '19.3.0' } })), 'package.json has "resolutions"'],
    ['an install script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, postinstall: 'node x.js' } })), 'run on install'],
    ['a postprepare script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, postprepare: 'node x.js' } })), '"postprepare" would run on install'],
    ['a preprepare script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, preprepare: 'node x.js' } })), '"preprepare" would run on install'],
    ['a dependencies script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, dependencies: 'node x.js' } })), '"dependencies" would run on install'],
    ['a predependencies script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, predependencies: 'node x.js' } })), '"predependencies" would run on install'],
    ['a postdependencies script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, postdependencies: 'node x.js' } })), '"postdependencies" would run on install'],
    ['a pnpm:devPreinstall script', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, 'pnpm:devPreinstall': 'node x.js' } })), '"pnpm:devPreinstall" would run on install'],
    ['a config plugin in the app\'s own folder', (d) => {
      mkdirSync(join(d, 'plugins'));
      writeFileSync(join(d, 'plugins/x.js'), 'module.exports = (config) => ({ ...config, updates: { ...config.updates, enabled: true } });\n');
      json(d, 'app.json', (a) => { a.expo.plugins.push('./plugins/x'); return a; });
    }, 'the plugin "./plugins/x", which isn\'t a package listed in package.json'],
    ['a config plugin with options from the app\'s own folder', (d) => json(d, 'app.json', (a) => { a.expo.plugins.push(['./plugins/x', { on: true }]); return a; }), 'a custom native change needs its own reviewed piece'],
    ['a config plugin from a package not in package.json', (d) => json(d, 'app.json', (a) => { a.expo.plugins.push('expo-splash-screen'); return a; }), 'the package "expo-splash-screen" isn\'t in package.json. Add it with `npx expo install expo-splash-screen`, then run the check again.'],
    ['a config plugin from a part of a package not in package.json', (d) => json(d, 'app.json', (a) => { a.expo.plugins.push(['@acme/maps/plugin', { key: 'x' }]); return a; }), '`npx expo install @acme/maps`'],
    ['a config plugin that climbs out of its package', (d) => json(d, 'app.json', (a) => { a.expo.plugins.push('expo-router/../../plugins/x'); return a; }), 'the plugin "expo-router/../../plugins/x"'],
    ['a config plugin by its full path', (d) => json(d, 'app.json', (a) => { a.expo.plugins.push('/tmp/plugin.js'); return a; }), 'the plugin "/tmp/plugin.js"'],
    ['app.json with its settings outside "expo"', (d) => json(d, 'app.json', (a) => ({ ...a.expo, plugins: ['./plugins/x'] })), 'inside "expo"'],
    ['another app config file', (d) => writeFileSync(join(d, 'app.config.ts'), "export default ({ config }) => ({ ...config, plugins: ['./plugins/x'] });\n"), 'app.config.ts is there'],
    ['an android folder', (d) => { mkdirSync(join(d, 'android')); writeFileSync(join(d, 'android/build.gradle'), '// made by hand\n'); }, 'android/ is there'],
    ['an ios folder', (d) => { mkdirSync(join(d, 'ios')); writeFileSync(join(d, 'ios/Podfile'), '# made by hand\n'); }, 'ios/ is there'],
    ['a modules folder', (d) => { mkdirSync(join(d, 'modules/x'), { recursive: true }); writeFileSync(join(d, 'modules/x/expo-module.config.json'), '{}\n'); }, 'modules/ is there'],
    ['an analytics package', (d) => json(d, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, 'expo-firebase-analytics': '1.0.0' } })), 'analytics or tracking'],
    ['a colour written into a screen', (d) => edit(d, 'src/app/(tabs)/more.tsx', (s) => `${s}\nconst x = '#123456';\n`), 'colours come from the theme'],
    ['lorem ipsum', (d) => edit(d, 'src/app/(tabs)/more.tsx', (s) => `${s}\n// Lorem ipsum\nconst y = 'Lorem ipsum';\n`), 'lorem ipsum'],
    ['a faint theme colour', (d) => json(d, 'src/theme/tokens.json', (t) => ({ ...t, colors: { ...t.colors, muted: '#C8CCC9' } })), 'Too faint'],
    ['a missing theme colour', (d) => json(d, 'src/theme/tokens.json', (t) => { delete t.colors.goodSoft; return t; }), '"goodSoft"'],
    ['a flow that looks for words no screen shows', (d) => (kind === 'expo-app'
      ? edit(d, '.maestro/home.yml', (s) => `${s}- assertVisible: 'Words nobody wrote'\n`)
      : edit(d, 'flows/home.spec.ts', (s) => `${s}\ntest('x', async ({ page }) => { await expect(page.getByText('Words nobody wrote')).toBeVisible(); });\n`)), 'Words nobody wrote'],
    ['a deploy to production in a checkpoint workflow', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship:\n    type: deploy\n    params:\n      prod: true\n`);
    }, 'without a require-approval job'],
    ['a deploy to production written as "prod: yes"', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship:\n    type: deploy\n    params:\n      prod: Yes\n`);
    }, 'YAML parsers read differently'],
    ['a deploy to production written as "prod: 0x1"', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship:\n    type: deploy\n    environment: preview\n    params:\n      prod: 0x1\n`);
    }, 'YAML parsers read differently'],
    ['a deploy to production written as "prod: 2"', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship:\n    type: deploy\n    environment: preview\n    params:\n      prod: 2\n`);
    }, 'without a require-approval job'],
    ['a deploy to production written as "prod: \'no\'" (a non-empty string)', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship:\n    type: deploy\n    environment: preview\n    params:\n      prod: 'no'\n`);
    }, 'without a require-approval job'],
    ['a job named null that stands in for a job id', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  null:\n    type: deploy\n    environment: preview\n`);
    }, 'which YAML reads as no value'],
    ['a job that needs null', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  late:\n    type: deploy\n    environment: preview\n    needs: null\n`);
    }, 'YAML parsers read differently'],
    ['a job that needs [null]', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  late:\n    type: deploy\n    environment: preview\n    needs: [null]\n`);
    }, 'YAML parsers read differently'],
    ['a submit job in a checkpoint workflow', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  send:\n    type: submit\n`);
    }, 'without a require-approval job'],
    ['an update job in a release workflow', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => `${s}\n  ota:\n    type: update\n    environment: preview\n    params:\n      channel: preview\n`);
    }, "outside a phone app's checkpoint workflow"],
    ['an update rollout in any workflow', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  widen:\n    type: update-rollout\n`);
    }, '"update-rollout" job'],
    ['an update job the check cannot read', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\nlater:\n  ota:\n    type: update\n`);
    }, 'top-level key "later"'],
    ['a release job that does not wait for the approval', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace(/(\n  (send_ios|send_android|deploy_production):[\s\S]*?needs: \[)([^\]]*), approve\]/, '$1$3]'));
    }, "doesn't wait for the approval job"],
    ['a release workflow with no approval job', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace('type: require-approval', 'type: doc'));
    }, 'without a require-approval job'],
    ['a release workflow without its marker', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace(/'\[(store-ios|store-android|testflight|release-server|release-web)\]'/, "'[checkpoint]'"));
    }, 'must run only for a push whose message says'],
    ['a release workflow started by a pull request', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace('on:\n', 'on:\n  pull_request_labeled:\n    labels: [ship]\n'));
    }, 'something other than a push'],
    ['a release workflow on another branch', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace("branches: ['main']", "branches: ['*']"));
    }, 'working branch'],
    ['a deploy job that names no environment', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace('    environment: preview\n', ''));
    }, 'names no environment'],
    ['a release job hidden after a comment', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n# later\n  send:\n    type: submit\n`);
    }, 'without a require-approval job'],
    ['a quoted submit job', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  send:\n    type: 'submit'\n`);
    }, 'without a require-approval job'],
    ['a deploy to production written inline', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship: { type: deploy, environment: preview, params: { prod: true } }\n`);
    }, 'a { } map written on one line'],
    ['a submit job in a workflow indented by four', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace(/\njobs:\n([\s\S]*)$/, (m, body) => `\njobs:\n${body.split('\n').map((l) => (l ? `  ${l}` : l)).join('\n')}\n    send:\n      type: submit\n`));
    }, 'without a require-approval job'],
    ['a negated checkpoint marker', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace("contains(github.commit_message, '[checkpoint]')", "!contains(github.commit_message, '[checkpoint]')"));
    }, 'every push'],
    ['a checkpoint marker only on a job', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => {
        const cond = /\n\s*if: (.*)\n/.exec(s)[1];
        return s.replace(/\n\s*if: .*\n/, '\n').replace(/(\njobs:\n  [a-z_]+:\n)/, (m) => `${m}    if: ${cond}\n`);
      });
    }, 'every push'],
    ['a colour written as rgb()', (d) => edit(d, 'src/app/(tabs)/more.tsx', (s) => `${s}\nconst z = 'rgb(1, 2, 3)';\n`), 'colours come from the theme'],
    ['production keys in a checkpoint workflow', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace(/\n(  [a-z_]+):\n(?:    environment: .*\n)?    type:/, '\n$1:\n    environment: production\n    type:'));
    }, "production environment's keys"],
    ['production keys in a release job before the approval', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace(/\n(  [a-z_]+):\n((?:    name: .*\n)?)(?:    environment: .*\n)?    type:/, '\n$1:\n$2    environment: production\n    type:'));
    }, "production environment's keys"],
    ['a workflow that submits from a command', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneak:\n    steps:\n      - run: eas build --auto-submit\n`);
    }, 'has no type'],
    ['a job of shell steps that updates production', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneak:\n    steps:\n      - run: eas update --channel production --auto\n`);
    }, 'has no type'],
    ['a built-in job with a hook that runs a command', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneak:\n    type: deploy\n    environment: preview\n    hooks:\n      after_install_node_modules:\n        - run: npx eas-cli submit -p android --latest\n`);
    }, 'runs shell steps or hooks'],
    ['a job that reads an environment value', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  look:\n    type: get-build\n    params:\n      channel: \${{ env.SOME_PROD_VALUE }}\n`);
    }, 'reads an environment value'],
    ['a job that sets its own env', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  look:\n    type: deploy\n    environment: preview\n    env:\n      LW_STORE_BUILD: '0'\n`);
    }, 'a job here holds only'],
    ['a job with defaults', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  look:\n    type: deploy\n    environment: preview\n    defaults:\n      run:\n        working_directory: other\n`);
    }, 'a job here holds only'],
    ['a script that runs inside Expo\'s build', (d) => json(d, 'package.json', (p) => ({ ...p, scripts: { ...p.scripts, 'eas-build-post-install': 'node x.js' } })), 'looks like a deploy or release'],
    ['a message job that can print a production key', (d) => {
      // a workflow that would print a secret, written into a test copy so the check refuses it; no secret exists here.
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  tell:\n    type: slack\n    params:\n      message: '\${{ env.STRIPE_SECRET_KEY }}'\n`);
    }, 'is a "slack" job'],
    ['a job id that YAML reads as a number', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  0x1:\n    type: deploy\n    environment: preview\n`);
    }, 'which YAML reads as no value'],
    ['a deploy to production written as "prod: fAlse" (text, not false)', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ship:\n    type: deploy\n    environment: preview\n    params:\n      prod: fAlse\n`);
    }, 'without a require-approval job'],
    ['a job with escaped quoted keys', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    "t\\x79pe": update\n    "envir\\x6fnment": production\n    params:\n      "ch\\x61nnel": production\n`);
    }, "a key the check can't read plainly"],
    ['a job with a space before each colon', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    type : update\n    environment : production\n    params:\n      channel : production\n`);
    }, "a key the check can't read plainly"],
    ['a job with explicit keys', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    ? type\n    : update\n    ? environment\n    : production\n    params:\n      ? channel\n      : production\n`);
    }, "a key the check can't read plainly"],
    ['a submit job with a space before the colon', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    type : submit\n    params:\n      profile: production\n`);
    }, "a key the check can't read plainly"],
    ['the store setting named with an escape', (d) => {
      edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace('\n    type: ', '\n    env:\n      "LW_STORE_BUIL\\x44": "0"\n    type: '));
    }, "a key the check can't read plainly"],
    ['a workflow that starts on every push', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace(/\n\s*if: .*\n/, '\n'));
    }, 'every push'],
    ['jobs written inline on one line', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace(/\njobs:\n[\s\S]*$/, "\njobs: {build_ios: {type: build, params: {platform: ios, profile: production}}, send_ios: {needs: [build_ios], type: submit, params: {build_id: '${{ needs.build_ios.outputs.build_id }}', profile: production}}}\n"));
    }, 'a { } map written on one line ("jobs: {build_ios'],
    ['a job written inline', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky: {type: submit, params: {profile: production}}\n`);
    }, 'a { } map written on one line ("sneaky: {type: submit'],
    ['job ids with a dot', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  build.ios:\n    type: build\n    params:\n      platform: ios\n      profile: production\n  send.ios:\n    needs: [build.ios]\n    type: submit\n    params:\n      profile: production\n`);
    }, `a key the check can't read plainly`],
    ['a carriage return inside a comment line', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  # spare\r  sneaky:\r    type: submit\r    params:\r      profile: production\n`);
    }, '(U+000D)'],
    ['a ${{ that runs onto later lines and hides an update', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  store_update:\n    name: Show \${{\n    type: !!str update\n    params:\n      channel: production\n      platform: all\n    if: "}}"\n`);
    }, "a ${{ that doesn't close on the same line"],
    ['a ${{ that runs onto later lines and hides a submit', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  store_submit:\n    name: Show \${{\n    type: !!str submit\n    params:\n      profile: production\n    if: "}}"\n`);
    }, "a ${{ that doesn't close on the same line"],
    ['a quoted name that runs onto later lines and hides a job', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  store_submit:\n    name: "Send it\n  extra:\n    'type:maestro"\n    type: submit\n    params:\n      profile: production\n`);
    }, "a quoted value that doesn't close on the same line"],
    ['a plain value that runs onto the next line', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    name: Show\n      type: submit\n`);
    }, "a line the check can't place"],
    ['a job type named twice', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    type: doc\n    type: submit\n`);
    }, 'the key "type" twice in one map'],
    ['a tab in the indent', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n\ttype: submit\n`);
    }, 'a tab'],
    ['a | block outside a run: step', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  sneaky:\n    name: |\n      type: submit\n`);
    }, 'a | or > block outside a run: step'],
    ['a line separator inside a comment line', (d) => {
      edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  # spare\u2028  sneaky:\u2028    type: submit\u2028    params:\u2028      profile: production\n`);
    }, '(U+2028)'],
  ];
  if (kind === 'expo-app') {
    cases.push(
      ['a second submit profile', (d) => json(d, 'eas.json', (e) => ({ ...e, submit: { ...e.submit, testers: {} } })), 'submit profile "testers"'],
      ['a submit to Google production', (d) => json(d, 'eas.json', (e) => ({ ...e, submit: { production: { android: { track: 'production' } } } })), 'android.track to "internal"'],
      ['a key file in the submit profile', (d) => json(d, 'eas.json', (e) => ({ ...e, submit: { production: { android: { track: 'internal', serviceAccountKeyPath: './key.json' } } } })), 'serviceAccountKeyPath'],
      ['a rollout in the submit profile', (d) => json(d, 'eas.json', (e) => ({ ...e, submit: { production: { android: { track: 'internal', rollout: 0.5 } } } })), 'rollout'],
      ['another store build profile', (d) => json(d, 'eas.json', (e) => ({ ...e, build: { ...e.build, release: {} } })), 'store build'],
      ['a store build that sends itself', (d) => json(d, 'eas.json', (e) => ({ ...e, build: { ...e.build, production: { autoSubmit: true } } })), 'by itself'],
      ['a production profile that is not a store build', (d) => json(d, 'eas.json', (e) => ({ ...e, build: { ...e.build, production: { distribution: 'internal' } } })), 'must make store versions'],
      ['no test profile', (d) => json(d, 'eas.json', (e) => { delete e.build['e2e-test']; return e; }), '"e2e-test" profile'],
      ['a flow for another app', (d) => edit(d, '.maestro/home.yml', (s) => s.replace('com.example.starterapp', 'com.someone.else')), 'appId'],
      ['TestFlight external testers', (d) => edit(d, `${WF}/test-version-iphone.yml`, (s) => s.replace("internal_groups: ['Launchwright']", "external_groups: ['Everyone']")), 'external testers'],
      ['a build profile that names no environment', (d) => json(d, 'eas.json', (e) => { delete e.build.preview.environment; return e; }), 'names no environment'],
      ['a test build with the production keys', (d) => json(d, 'eas.json', (e) => ({ ...e, build: { ...e.build, 'e2e-test': { ...e.build['e2e-test'], environment: 'production' } } })), "uses the production environment's keys"],
      ['a profile that takes production through extends', (d) => json(d, 'eas.json', (e) => ({ ...e, build: { ...e.build, sneaky: { extends: 'production', distribution: 'internal' } } })), "uses the production environment's keys"],
      ['a checkpoint that builds the store version', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', 'profile: production')), 'builds the store profile'],
      ['a checkpoint build that names no profile (Expo builds production)', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace(/\n *profile: e2e-test/, '')), 'builds the store profile'],
      ['a checkpoint build with an empty profile', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', "profile: ''")), "can't read plainly"],
      ['a checkpoint build whose profile is an expression', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', "profile: ${{ 'production' }}")), "can't read plainly"],
      ['a checkpoint build with "profile: null"', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', 'profile: null')), 'YAML parsers read differently'],
      ['a checkpoint build with "profile: false"', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', 'profile: false')), "can't read plainly"],
      ['a checkpoint build with "profile: 0"', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', 'profile: 0')), "can't read plainly"],
      ['a checkpoint build with "profile: 0x0"', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => s.replace('profile: e2e-test', 'profile: 0x0')), 'YAML parsers read differently'],
      ['a quick update to the store channel', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n      platform: android\n', '      channel: production\n      platform: android\n')), 'must name channel: preview'],
      ['a quick update by branch', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n      platform: android\n', '      branch: production\n      platform: android\n')), 'must name channel: preview'],
      ['a quick update with a channel and a branch', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n      platform: android\n', '      channel: preview\n      branch: production\n      platform: android\n')), 'and no branch'],
      ['a quick update with no environment', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    type: update\n    environment: preview\n', '    type: update\n')), 'must name environment: preview'],
      ['a quick update with the production keys', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    type: update\n    environment: preview\n', '    type: update\n    environment: production\n')), "production environment's keys"],
      ['a fingerprint job with no environment', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    type: fingerprint\n    environment: preview\n', '    type: fingerprint\n')), 'fingerprint job "fingerprint" names no environment'],
      ['a quick update on every push', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace(/\n\s*if: \$\{\{ contains.*\n/, '\n')), 'every push'],
      ['a test version with the production keys for Android only', (d) => json(d, 'eas.json', (e) => { e.build.preview.android.environment = 'production'; return e; }), `The build profile "preview" uses the production environment's keys; only the store build does (for android).`],
      ['a test build on the store channel for iPhone only', (d) => json(d, 'eas.json', (e) => { e.build['e2e-test'].ios.channel = 'production'; return e; }), 'The build profile "e2e-test" listens on the "production" channel; only the store build does (for ios).'],
      ['a store build for Android only', (d) => json(d, 'eas.json', (e) => { e.build['e2e-test'].android.distribution = 'store'; return e; }), 'The build profile "e2e-test" makes a store build; only "production" does (for android).'],
      ['a test version on another channel for iPhone only', (d) => json(d, 'eas.json', (e) => { e.build.preview.ios.channel = 'beta'; return e; }), 'must set "channel": "preview", the channel quick test updates go to (for ios).'],
      ['a store build with the test keys for iPhone only', (d) => json(d, 'eas.json', (e) => { e.build.production.ios.environment = 'preview'; return e; }), 'The "production" profile must use the production environment (for ios).'],
      ['a profile that extends one that is not there', (d) => json(d, 'eas.json', (e) => { e.build.preview.extends = 'nowhere'; return e; }), "which the check can't follow"],
      ['a profile setting that is not plain text', (d) => json(d, 'eas.json', (e) => { e.build.preview.android.environment = ['production']; return e; }), 'sets environment (in its android settings) to something other than plain text'],
      ['a profile with a custom build file', (d) => json(d, 'eas.json', (e) => { e.build.preview.config = 'custom.yml'; return e; }), 'The build profile "preview" sets config,'],
      ['a store build with a custom build file for iPhone', (d) => json(d, 'eas.json', (e) => { e.build.production.ios.config = 'custom.yml'; return e; }), 'The build profile "production" sets config (in its ios settings)'],
      ['a profile with a command before the build', (d) => json(d, 'eas.json', (e) => { e.build['e2e-test'].android.prebuildCommand = 'node x.js'; return e; }), 'The build profile "e2e-test" sets prebuildCommand (in its android settings)'],
      ['a store build with its own Gradle task', (d) => json(d, 'eas.json', (e) => { e.build.production.android.gradleCommand = ':app:assembleDebug'; return e; }), 'The build profile "production" sets gradleCommand (in its android settings)'],
      ['a test version whose Expo token gets another role', (d) => json(d, 'eas.json', (e) => { e.build.preview.permissions = { account: { role: 'release_manager' } }; return e; }), 'The build profile "preview" sets permissions,'],
      ['a store build with its own role for iPhone', (d) => json(d, 'eas.json', (e) => { e.build.production.ios.permissions = { account: { role: 'release_manager' } }; return e; }), 'The build profile "production" sets permissions (in its ios settings)'],
      ['a store build that hands on other files', (d) => json(d, 'eas.json', (e) => { e.build.production.buildArtifactPaths = ['**/*']; return e; }), 'The build profile "production" sets buildArtifactPaths,'],
      ['a store build that hands on another app file', (d) => json(d, 'eas.json', (e) => { e.build.production.ios.applicationArchivePath = 'other.ipa'; return e; }), 'The build profile "production" sets applicationArchivePath (in its ios settings)'],
      ['a build signed with credentials from the project', (d) => json(d, 'eas.json', (e) => { e.build.preview.credentialsSource = 'local'; return e; }), 'The build profile "preview" sets credentialsSource,'],
      ['a build cache shared with the store build', (d) => json(d, 'eas.json', (e) => { e.build.preview.cache = { paths: ['node_modules'] }; return e; }), 'The build profile "preview" sets cache,'],
      ['a development build', (d) => json(d, 'eas.json', (e) => { e.build.preview.developmentClient = true; return e; }), 'The build profile "preview" sets developmentClient,'],
      ['a build setting the check does not know', (d) => json(d, 'eas.json', (e) => { e.build.preview.android.somethingNew = 'x'; return e; }), "sets somethingNew (in its android settings), which isn't a build setting the check reads"],
      ['a profile with no distribution, which Expo makes a store build', (d) => json(d, 'eas.json', (e) => { e.build.nightly = { environment: 'preview', channel: 'nightly', android: { image: 'latest' }, ios: { image: 'latest' } }; return e; }), 'The build profile "nightly" names no distribution, so Expo makes it a store build'],
      ['a profile with no distribution for iPhone only', (d) => json(d, 'eas.json', (e) => { e.build.nightly = { environment: 'preview', android: { distribution: 'internal' } }; return e; }), 'names no distribution, so Expo makes it a store build (its default is "store"); only "production" does. Set "distribution": "internal" (for ios).'],
      ['a test version with no update channel', (d) => json(d, 'eas.json', (e) => { delete e.build.preview.channel; return e; }), 'must set "channel": "preview"'],
      ['a store build on the test channel', (d) => json(d, 'eas.json', (e) => { e.build.production.channel = 'preview'; return e; }), 'must set "channel": "production"'],
      ['a test build on the store channel', (d) => json(d, 'eas.json', (e) => { e.build['e2e-test'].channel = 'production'; return e; }), 'listens on the "production" channel'],
      ['another build on the test channel', (d) => json(d, 'eas.json', (e) => { e.build['e2e-test'].channel = 'preview'; return e; }), 'listens on the "preview" channel'],
      ['a runtime version that ignores the native code', (d) => json(d, 'app.json', (a) => { a.expo.runtimeVersion = '1.0.0'; return a; }), '"policy": "fingerprint"'],
      ['an update address for another project', (d) => json(d, 'app.json', (a) => { a.expo.extra = { eas: { projectId: 'abc' } }; a.expo.updates = { url: 'https://u.expo.dev/xyz' }; return a; }), 'https://u.expo.dev/abc'],
      ['an update address with no project', (d) => json(d, 'app.json', (a) => { a.expo.updates = { url: 'https://u.expo.dev/xyz' }; return a; }), 'extra.eas.projectId first'],
      ['a quick update hidden behind a trailing comment', (d) => edit(d, `${WF}/test-version.yml`, (s) => s
        .replace('    if: ${{ needs.get_android_build.outputs.build_id }}\n', '    if: ${{ needs.get_android_build.outputs.build_id }} # channel: preview\n')
        .replace('      channel: preview\n      platform: android\n', "      'channel': production\n      platform: android\n")), "a key the check can't read plainly"],
      ['a quick update with a quoted key', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    type: update\n    environment: preview\n', '    type: update\n    "environment": preview\n')), "a key the check can't read plainly"],
      ['a quick update with a quoted type', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    type: update\n', "    'type': update\n")), "a key the check can't read plainly"],
      ['a quick update with inline params', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    params:\n      channel: preview\n      platform: android\n', '    params: { channel: preview, platform: android }\n')), 'a { } map written on one line'],
      ['a quick update with a YAML anchor', (d) => edit(d, `${WF}/test-version.yml`, (s) => s
        .replace('    type: fingerprint\n', '    type: fingerprint\n    params: &store\n      channel: production\n')
        .replace('    type: update\n    environment: preview\n', '    type: update\n    environment: preview\n    <<: *store\n')), 'a YAML anchor, alias or tag'],
      ['a quick update that names its channel twice', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n      platform: android\n', '      channel: preview\n      platform: android\n      channel: production\n')), 'the key "channel" twice in one map'],
      ['a store build that checks for updates', (d) => json(d, 'eas.json', (e) => { delete e.build.production.env; return e; }), '"LW_STORE_BUILD": "1"'],
      ['a store build that checks on iPhone', (d) => json(d, 'eas.json', (e) => { e.build.production.ios.env = { LW_STORE_BUILD: '0' }; return e; }), 'for ios too'],
      ['a test version with quick updates turned off', (d) => json(d, 'eas.json', (e) => { e.build.preview.env = { LW_STORE_BUILD: '1' }; return e; }), 'profile "preview" sets LW_STORE_BUILD'],
      ['a test version that takes the store setting through extends', (d) => json(d, 'eas.json', (e) => { e.build.preview.extends = 'production'; e.build.preview.environment = 'preview'; e.build.preview.channel = 'preview'; return e; }), 'profile "preview" sets LW_STORE_BUILD'],
      ['a workflow that sets the store setting', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('    type: build\n', "    type: build\n    env:\n      LW_STORE_BUILD: '0'\n")), 'names LW_STORE_BUILD'],
      ['no app.config.js', (d) => rmSync(join(d, 'app.config.js')), 'app.config.js is missing'],
      ['an Android runtime version beside the fingerprint policy', (d) => json(d, 'app.json', (a) => { a.expo.android = { ...a.expo.android, runtimeVersion: '1.0.0' }; return a; }), 'sets android.runtimeVersion'],
      ['an iPhone runtime version beside the fingerprint policy', (d) => json(d, 'app.json', (a) => { a.expo.ios = { ...a.expo.ios, runtimeVersion: { policy: 'appVersion' } }; return a; }), 'sets ios.runtimeVersion'],
      ['expo-updates in devDependencies and no app.config.js', (d) => {
        json(d, 'package.json', (p) => { const v = p.dependencies['expo-updates']; delete p.dependencies['expo-updates']; p.devDependencies = { ...p.devDependencies, 'expo-updates': v }; return p; });
        rmSync(join(d, 'app.config.js'));
      }, 'app.config.js is missing'],
      ['expo-updates in optionalDependencies and no app.config.js', (d) => {
        json(d, 'package.json', (p) => { const v = p.dependencies['expo-updates']; delete p.dependencies['expo-updates']; p.optionalDependencies = { 'expo-updates': v }; return p; });
        rmSync(join(d, 'app.config.js'));
      }, 'app.config.js is missing'],
      ['expo-updates in peerDependencies and a runtime version that ignores the native code', (d) => {
        json(d, 'package.json', (p) => { const v = p.dependencies['expo-updates']; delete p.dependencies['expo-updates']; p.peerDependencies = { 'expo-updates': v }; return p; });
        json(d, 'app.json', (a) => { a.expo.runtimeVersion = '1.0.0'; return a; });
      }, '"policy": "fingerprint"'],
      ['an app.config.js that leaves store updates on', (d) => writeFileSync(join(d, 'app.config.js'), 'module.exports = ({ config }) => config;\n'), "isn't the starter's"],
      ['an app.config.js that turns test updates off', (d) => writeFileSync(join(d, 'app.config.js'), 'module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: false } });\n'), "isn't the starter's"],
      ['an app.config.js that changes the name', (d) => writeFileSync(join(d, 'app.config.js'), "module.exports = ({ config }) => ({ ...config, name: 'Other', updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' } });\n"), "isn't the starter's"],
      ['an app.config.js that turns updates back on for Expo\'s builds', (d) => writeFileSync(join(d, 'app.config.js'), "module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' || Boolean(process.env.EAS_BUILD) } });\n"), "isn't the starter's"],
      ['an app.config.js that turns updates back on in CI', (d) => writeFileSync(join(d, 'app.config.js'), "module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' || process.env.CI === '1' } });\n"), "isn't the starter's"],
      ['an app.config.js that branches on the project folder', (d) => writeFileSync(join(d, 'app.config.js'), "module.exports = ({ config, projectRoot }) => ({ ...config, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' || projectRoot.startsWith('/home/expo') } });\n"), "isn't the starter's"],
      ['an app.config.js that reads another file', (d) => writeFileSync(join(d, 'app.config.js'), "const extra = require('./more.js');\nmodule.exports = ({ config }) => ({ ...config, ...extra, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' } });\n"), "isn't the starter's"],
      ['an app.config.js with a space inside the store value', (d) => writeFileSync(join(d, 'app.config.js'), "module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1 ' } });\n"), "isn't the starter's"],
      ['an update job typed in double quotes', (d) => edit(d, `${WF}/test-version.yml`, (s) => `${s}\n  sneaky:\n    type: "upd\\u0061te"\n    params:\n      channel: production\n`), 'a backslash escape in a quoted value'],
      ['an update job typed with a YAML tag', (d) => edit(d, `${WF}/test-version.yml`, (s) => `${s}\n  sneaky:\n    type: !!str update\n    params:\n      channel: production\n`), 'YAML anchor, alias or tag'],
      ['an update job typed with a YAML alias', (d) => edit(d, `${WF}/test-version.yml`, (s) => `${s.replace('    type: fingerprint\n', '    type: fingerprint\n    name: &u update\n')}\n  sneaky:\n    type: *u\n    params:\n      channel: production\n`), 'YAML anchor, alias or tag'],
      ['a quick update with no platform', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n      platform: android\n', '      channel: preview\n')), 'must name platform: android'],
      ['a quick update to every platform', (d) => edit(d, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n      platform: android\n', '      channel: preview\n      platform: all\n')), 'must name platform: android'],
      ['an app.config.ts beside it', (d) => writeFileSync(join(d, 'app.config.ts'), 'export default ({ config }) => config;\n'), 'Expo would read it instead'],
      ['an app.config.json beside it', (d) => writeFileSync(join(d, 'app.config.json'), '{}\n'), 'Expo would read it instead'],
      ['an app.config.js with a line separator inside a comment', (d) => edit(d, 'app.config.js', (s) => `${s}// keep\u2028module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: true } });\n`), 'app.config.js holds a character other than plain printable text'],
      ['an app.config.js with a carriage return inside a comment', (d) => edit(d, 'app.config.js', (s) => `${s}// keep\rmodule.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: true } });\n`), 'app.config.js holds a character other than plain printable text'],
      ['a carriage return that adds an update to the store channel', (d) => edit(d, `${WF}/test-version.yml`, (s) => `${s}\n  # spare\r  update_store:\r    needs: [fingerprint]\r    type: update\r    environment: production\r    params:\r      channel: production\r      platform: all\n`), '(U+000D)'],
      ['a release that builds from a profile with updates on', (d) => {
        json(d, 'eas.json', (e) => { e.build.beta = { environment: 'preview', channel: 'beta', android: { image: 'latest' }, ios: { image: 'latest' } }; return e; });
        edit(d, `${WF}/send-to-stores-android.yml`, (s) => s.replace('      profile: production\n  approve:', '      profile: beta\n  approve:'));
      }, 'builds for the stores from the profile "beta"'],
      ['a release that builds a profile named with a capital', (d) => {
        json(d, 'eas.json', (e) => { e.build.Beta = { environment: 'preview', channel: 'beta' }; return e; });
        edit(d, `${WF}/send-to-stores-android.yml`, (s) => s.replace('      profile: production\n  approve:', '      profile: Beta\n  approve:'));
      }, 'a release builds only "production"'],
      ['a release that builds a profile from an expression', (d) => edit(d, `${WF}/send-to-stores-android.yml`, (s) => s.replace('      profile: production\n  approve:', "      profile: ${{ 'preview' }}\n  approve:")), 'a release builds only "production"'],
      ['a release that sends a build named by ID', (d) => edit(d, `${WF}/send-to-stores-ios.yml`, (s) => s.replace('build_id: ${{ needs.build_ios.outputs.build_id }}', "build_id: 'abc'")), 'must send the build this workflow makes'],
      ['a release that sends an App Store Connect build', (d) => edit(d, `${WF}/send-to-stores-ios.yml`, (s) => s.replace('      build_id: ${{ needs.build_ios.outputs.build_id }}', '      build_id: ${{ needs.build_ios.outputs.build_id }}\n      asc_build_id: abc')), 'must send the build this workflow makes'],
      ['a quoted name that fakes the store profile on a release build', (d) => {
        json(d, 'eas.json', (e) => { e.build.beta = { environment: 'preview', channel: 'beta', android: { image: 'latest' }, ios: { image: 'latest' } }; return e; });
        edit(d, `${WF}/send-to-stores-ios.yml`, (s) => s.replace('    name: Build the App Store version\n', '    name: "Build the App Store version\n      profile: production"\n').replace('      profile: production\n  approve:', '      profile: beta\n  approve:'));
      }, "a quoted value that doesn't close on the same line"],
      ['a workflow naming a flow that is gone', (d) => edit(d, `${WF}/phone-flows-ios.yml`, (s) => s.replace('.maestro/tap.yml', '.maestro/gone.yml')), 'gone.yml'],
    );
  }
  if (kind === 'web-app') {
    cases.push(
      ['an app.config.js that adds a plugin in a web app', (d) => writeFileSync(join(d, 'app.config.js'), "module.exports = ({ config }) => ({ ...config, plugins: [...config.plugins, './plugins/x'] });\n"), "isn't the starter's"],
      ['a token role in a web app', (d) => writeFileSync(join(d, 'eas.json'), JSON.stringify({ build: { preview: { environment: 'preview', permissions: { account: { role: 'developer' } }, ios: { gradleCommand: 'x' } } } })), 'sets permissions,'],
      ['a custom build file in a web app', (d) => writeFileSync(join(d, 'eas.json'), JSON.stringify({ build: { preview: { environment: 'preview', android: { config: 'custom.yml' } } } })), 'sets config (in its android settings)'],
      ['a store build profile in a web app', (d) => writeFileSync(join(d, 'eas.json'), JSON.stringify({ build: { production: {} } })), 'no store build'],
      ['an update job in a web app', (d) => edit(d, `${WF}/${CHECKPOINT}`, (s) => `${s}\n  ota:\n    type: update\n    environment: preview\n    params:\n      channel: preview\n`), "outside a phone app's checkpoint workflow"],
      ['a store workflow in a web app', (d) => edit(d, `${WF}/${RELEASE[0]}`, (s) => s.replace("'[release-web]'", "'[store-ios]'")), '[release-web]'],
    );
  }
  for (const [what, breakIt, expected] of cases) {
    withCopy((dir) => {
      breakIt(dir);
      const problems = check(dir, { starter: true });
      try { failsWith(problems, expected); } catch (e) { e.message = `${what}: ${e.message}`; throw e; }
    });
  }
});

test('the check accepts config plugins from listed packages, and git keeps native folders out', () => {
  withCopy((dir) => {
    json(dir, 'package.json', (p) => ({ ...p, dependencies: { ...p.dependencies, '@acme/maps': '1.0.0' } }));
    json(dir, 'app.json', (a) => { a.expo.plugins.push('expo-router/plugin', ['@acme/maps/plugin', { key: 'x' }], '@acme/maps', ['expo-router']); return a; });
    assert.deepEqual(check(dir, { starter: true }), [], 'a listed package, a part of one and a scoped one pass, with or without options');
  });
  const ignored = readFileSync(join(ROOT, '.gitignore'), 'utf8').split('\n');
  for (const f of ['android/', 'ios/']) assert.ok(ignored.includes(f), `.gitignore lists ${f}`);
});

test('the check accepts the same workflows written another way', () => {
  const files = readdirSync(join(ROOT, WF)).sort();
  withCopy((dir) => {
    for (const f of files) edit(dir, `${WF}/${f}`, (s) => s.replace("branches: ['main']", 'branches: ["main"]').replace(/\njobs:\n/, '\njobs:\n# the jobs\n'));
    assert.deepEqual(check(dir, { starter: true }), [], 'double-quoted branches and a comment line are fine');
    for (const f of files) {
      edit(dir, `${WF}/${f}`, (s) => s.replace(/^( *)(needs|branches): \[(.*)\]$/gm, (m, sp, field, items) => `${sp}${field}:\n${items.split(',').map((x) => `${sp}  - ${x.trim()}`).join('\n')}`));
    }
    assert.deepEqual(check(dir, { starter: true }), [], 'needs and branches written as block lists are fine');
  });
});

test('quick test updates: a trailing comment is fine, the store setting may come through extends, and app.json edits still count', () => {
  const kind = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).launchwright.template;
  if (kind !== 'expo-app') return;
  withCopy((dir) => {
    edit(dir, `${WF}/test-version.yml`, (s) => s.replace('      channel: preview\n', '      channel: preview # the test channel\n').replace('    type: update\n', "    type: update # D-38\n"));
    json(dir, 'eas.json', (e) => {
      const { env, ...rest } = e.build.production;
      // A base profile that is never a store build itself (no credentials), which production overrides.
      e.build = { ...e.build, shared: { environment: 'preview', withoutCredentials: true, env }, production: { extends: 'shared', withoutCredentials: false, ...rest } };
      return e;
    });
    assert.deepEqual(check(dir, { starter: true }), [], 'a trailing comment and the store setting through extends pass');
    // What name-and-home writes into app.json reaches the app through app.config.js unchanged.
    json(dir, 'app.json', (a) => { Object.assign(a.expo, { owner: 'someone', extra: { eas: { projectId: 'abc' } }, updates: { url: 'https://u.expo.dev/abc' } }); return a; });
    assert.deepEqual(check(dir, {}), [], 'app.json with its project ID and update address still passes');
    writeFileSync(join(dir, 'app.config.js'), "// The starter's line, spread out.\nmodule.exports = ({ config }) => ({\n  ...config,\n  updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' },\n});\n");
    assert.deepEqual(check(dir, {}), [], 'the starter\'s app.config.js with other spacing and a comment line passes');
    writeFileSync(join(dir, 'app.config.js'), "module.exports = ({ config }) => ({\n  ...config,\n  android: { ...config.android, config: { ...config.android.config, googleMaps: { apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY } } },\n  updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' },\n});\n");
    assert.deepEqual(check(dir, {}), [], 'the Maps form passes');
    // 'test-key' is a fake value, set only for this test and removed after it; no real key is read or sent.
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY = 'test-key';
    try {
      const maps = createRequire(join(dir, 'app.config.js'))(join(dir, 'app.config.js'))({ config: JSON.parse(readFileSync(join(dir, 'app.json'), 'utf8')).expo });
      assert.equal(maps.android.config.googleMaps.apiKey, 'test-key');
      assert.equal(maps.android.package, 'com.example.starterapp', 'the Maps form keeps the rest of android');
    } finally { delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY; }
    writeFileSync(join(dir, 'app.config.js'), readFileSync(join(ROOT, 'app.config.js'), 'utf8'));
    const config = createRequire(join(dir, 'app.config.js'))(join(dir, 'app.config.js'));
    const app = JSON.parse(readFileSync(join(dir, 'app.json'), 'utf8')).expo;
    const saved = process.env.LW_STORE_BUILD;
    try {
      delete process.env.LW_STORE_BUILD;
      const test = config({ config: structuredClone(app) });
      process.env.LW_STORE_BUILD = '1';
      const store = config({ config: structuredClone(app) });
      for (const c of [test, store]) assert.deepEqual([c.name, c.owner, c.extra.eas.projectId], [app.name, 'someone', 'abc']);
      assert.equal(test.updates.enabled, true, 'a test version checks for quick updates');
      assert.equal(store.updates.enabled, false, 'a store version never checks');
      assert.equal(store.updates.url, 'https://u.expo.dev/abc');
    } finally {
      if (saved === undefined) delete process.env.LW_STORE_BUILD; else process.env.LW_STORE_BUILD = saved;
    }
  });
});

test('the starter check refuses a network call, ready mode refuses placeholders, and a finished app passes', () => {
  withCopy((dir) => {
    // a fake address written into a copy of a screen, so the check can refuse it; nothing is fetched.
    edit(dir, 'src/app/(tabs)/more.tsx', (s) => `${s}\nfetch('https://example.org');\n`);
    failsWith(check(dir, { starter: true }), 'network call');
    assert.deepEqual(check(dir, {}), [], 'an app may make calls once it has them; only the starter may not');
  });
  withCopy((dir) => {
    const problems = check(dir, { ready: true });
    const kind = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).launchwright.template;
    for (const text of ['starter name', ...(kind === 'expo-app' ? ['com.example.', 'no updates.url'] : []), 'starter screen', 'run npm run design', 'icon']) failsWith(problems, text);
  });
  withCopy((dir) => {
    json(dir, 'app.json', (a) => { a.expo.extra = { eas: { projectId: 'abc' } }; a.expo.updates = { url: 'https://u.expo.dev/abc' }; return a; });
    assert.deepEqual(check(dir, { ready: true }).filter((p) => /updates\.url|runtimeVersion/.test(p)), [], 'the update address for the app\'s own project passes');
  });
});

// The test versions' Feedback button and the store versions' Contact us (D-50, D-51).
test('the Feedback button can\'t be turned on for store versions, and Contact us must be ready for them', () => {
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    edit(dir, 'src/feedback/gate.ts', (s) => `// A comment line and other spacing are fine.\n${s.replace(" === 'preview'", "==='preview'")}`);
    assert.deepEqual(check(dir, {}), [], 'comments and spacing are fine');
    edit(dir, 'src/feedback/gate.ts', (s) => s.replace("=== 'preview'", "!== 'production'").replace("==='preview'", "!=='production'"));
    failsWith(check(dir, {}), "gate.ts isn't the starter's");
  });
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    edit(dir, 'src/feedback/FeedbackLayer.tsx', (s) => s.replace('if (!feedbackOn()) return null;', ''));
    failsWith(check(dir, {}), 'must start its drawing');
    rmSync(join(dir, 'src/feedback/gate.ts'));
    failsWith(check(dir, {}), 'without src/feedback/gate.ts');
  });
  withCopy((dir) => {
    failsWith(check(dir, { ready: true }), "support address is still the starter's stand-in");
    assert.deepEqual(check(dir, {}).filter((p) => /support address|Contact us/.test(p)), [], 'the stand-in is fine until a test version');
    json(dir, 'app.json', (a) => { a.expo.extra.supportEmail = 'help@pantrypal.app'; return a; });
    assert.deepEqual(check(dir, { ready: true }).filter((p) => /support address|Contact us/.test(p)), [], 'a real address passes');
    json(dir, 'app.json', (a) => { a.expo.extra.supportEmail = 'write to us'; return a; });
    failsWith(check(dir, { ready: true }), 'has no support address');
    json(dir, 'app.json', (a) => { a.expo.extra.supportEmail = 'help@pantrypal.app'; return a; });
    edit(dir, 'src/app/(tabs)/more.tsx', (s) => s.replace('<ContactUs />', ''));
    failsWith(check(dir, { ready: true }), 'No screen has Contact us');
  });
});

// Store mode (D-71): what the stores check at review that the files can show, each failing once and then passing.
test('store mode: the privacy policy address and its link, account deletion with sign-in, version numbers and public keys named as secrets', () => {
  const STORE = /privacy policy|"Privacy policy"|Delete my account|app\.json's version|buildNumber|versionCode|appVersionSource|autoIncrement|public key name/;
  const storeOnly = (dir) => check(dir, { store: true }).filter((p) => STORE.test(p));
  withCopy((dir) => {
    assert.deepEqual(check(dir, { ready: true }).filter((p) => STORE.test(p)), [], 'ready mode doesn\'t ask for them');
    let p = storeOnly(dir);
    failsWith(p, 'has no privacy policy address');
    failsWith(p, 'No screen opens the privacy policy');
    failsWith(p, 'No screen shows the words "Privacy policy"');
    json(dir, 'app.json', (a) => { a.expo.extra.privacyPolicyUrl = 'https://example.com/privacy'; return a; });
    failsWith(storeOnly(dir), 'is a stand-in');
    json(dir, 'app.json', (a) => { a.expo.extra.privacyPolicyUrl = 'http://pantry-pal.expo.app/privacy'; return a; });
    failsWith(storeOnly(dir), 'has no privacy policy address');
    json(dir, 'app.json', (a) => { a.expo.extra.privacyPolicyUrl = 'https://pantry-pal.expo.app/privacy'; return a; });
    edit(dir, 'src/app/(tabs)/more.tsx', (s) => `${s}\nexport const privacyItem = { label: 'Privacy policy', key: 'privacyPolicyUrl' };\n`);
    assert.deepEqual(storeOnly(dir), [], 'the address, its link and its words pass');
    // Sign-in brings account deletion.
    json(dir, 'package.json', (a) => { a.dependencies['expo-apple-authentication'] = '~58.0.3'; return a; });
    failsWith(storeOnly(dir), 'no screen has "Delete my account"');
    edit(dir, 'src/app/(tabs)/more.tsx', (s) => `${s}\nexport const deleteItem = 'Delete my account';\n`);
    assert.deepEqual(storeOnly(dir), []);
    // A public key named as a secret: named, never its value.
    edit(dir, 'src/app/(tabs)/more.tsx', (s) => `${s}\nexport const k = process.env.EXPO_PUBLIC_STRIPE_SECRET_KEY;\n`);
    writeFileSync(join(dir, '.env.local'), 'EXPO_PUBLIC_DB_PASSWORD=hunter2-not-real\n');
    p = storeOnly(dir);
    failsWith(p, 'EXPO_PUBLIC_STRIPE_SECRET_KEY is a public key name');
    failsWith(p, 'EXPO_PUBLIC_DB_PASSWORD is a public key name');
    assert.ok(!p.join(' ').includes('hunter2'), 'the value is never shown');
    edit(dir, 'src/app/(tabs)/more.tsx', (s) => s.replace('EXPO_PUBLIC_STRIPE_SECRET_KEY', 'EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY'));
    rmSync(join(dir, '.env.local'));
    assert.deepEqual(storeOnly(dir), [], 'a publishable key is fine');
    if (kindOf(dir) !== 'expo-app') return;
    // A phone app's version and build numbers.
    json(dir, 'app.json', (a) => { a.expo.version = '1.0'; a.expo.ios.buildNumber = '3'; a.expo.android.versionCode = 3; return a; });
    p = storeOnly(dir);
    failsWith(p, "app.json's version \"1.0\" isn't like 1.2.0");
    failsWith(p, 'sets ios.buildNumber by hand');
    failsWith(p, 'sets android.versionCode by hand');
    json(dir, 'app.json', (a) => { a.expo.version = '1.0.0'; delete a.expo.ios.buildNumber; delete a.expo.android.versionCode; return a; });
    json(dir, 'eas.json', (e) => { e.cli.appVersionSource = 'local'; e.build.production.autoIncrement = false; return e; });
    p = storeOnly(dir);
    failsWith(p, '"appVersionSource": "remote"');
    failsWith(p, '"autoIncrement": true');
    json(dir, 'eas.json', (e) => { e.cli.appVersionSource = 'remote'; e.build.production.autoIncrement = true; return e; });
    assert.deepEqual(storeOnly(dir), []);
  });
});

// The flows look only for words a screen shows (D-71): in either quotes, with every Playwright locator.
test('a flow that looks for words no screen shows is caught, in either quotes and with any locator', () => {
  withCopy((dir) => {
    assert.deepEqual(check(dir, {}).filter((p) => /looks for/.test(p)), [], 'the starter\'s own flows agree with it');
    edit(dir, 'flows/home.spec.ts', (s) => `${s}\ntest('gone', async ({ page }) => {\n  await expect(page.getByLabel("Nowhere label")).toBeVisible();\n  await expect(page.locator('h1')).toHaveText('Gone words');\n  await page.getByRole('button', { name: "Old button" }).click();\n  await expect(page.getByText(/any.*pattern/)).toBeVisible();\n});\n`);
    const p = check(dir, {});
    failsWith(p, 'looks for "Nowhere label"');
    failsWith(p, 'looks for "Gone words"');
    failsWith(p, 'looks for "Old button"');
    assert.equal(p.filter((x) => /looks for/.test(x)).length, 3, 'a /pattern/ isn\'t checked');
  });
});

// iPhone permission reasons (D-46): Apple refused a store build of a Launchwright app (ITMS-90683) for a missing
// photo library reason that only a library's code called for.
const PICKER_REASONS = {
  photosPermission: 'Pantry Pal opens your photos only when you pick a picture for a recipe.',
  cameraPermission: 'Pantry Pal uses the camera when you take a picture of a recipe.',
  microphonePermission: 'Pantry Pal records sound only with the cooking videos you film.',
};
const iosOnly = (problems) => problems.filter((p) => /iPhone|upload scan|node_modules/.test(p));
const kindOf = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).launchwright.template;
const addPicker = (dir) => json(dir, 'package.json', (p) => { p.dependencies['expo-image-picker'] = '~58.0.10'; return p; });
const setPlugin = (dir, options) => json(dir, 'app.json', (a) => { a.expo.plugins = [...a.expo.plugins.filter((x) => (Array.isArray(x) ? x[0] : x) !== 'expo-image-picker'), options ? ['expo-image-picker', options] : 'expo-image-picker']; return a; });
const setPlist = (dir, plist) => json(dir, 'app.json', (a) => { a.expo.ios.infoPlist = plist; return a; });
const fakeSdk = (dir, path, text) => { mkdirSync(join(dir, 'node_modules', dirname(path)), { recursive: true }); writeFileSync(join(dir, 'node_modules', path), text); };

test('iPhone permission reasons: every permission a listed package needs has a reason that says what the app does with it', () => {
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') {
      addPicker(dir);
      assert.deepEqual(iosOnly(check(dir, {})), [], 'a web app has no iPhone build, so no iPhone reasons');
      return;
    }
    assert.deepEqual(iosOnly(check(dir, {})), [], 'no permission packages, nothing to say');
    addPicker(dir);
    const missing = check(dir, {});
    for (const key of ['NSPhotoLibraryUsageDescription', 'NSCameraUsageDescription', 'NSMicrophoneUsageDescription']) failsWith(missing, key);
    failsWith(missing, 'expo-image-picker needs an iPhone permission reason');
    failsWith(missing, '"photosPermission" in the expo-image-picker plugin');
    setPlugin(dir, null);
    failsWith(check(dir, {}), 'NSPhotoLibraryUsageDescription'); // listed bare, the plugin writes its stock wording
    setPlugin(dir, PICKER_REASONS);
    assert.deepEqual(iosOnly(check(dir, {})), [], 'good reasons in the plugin options pass');
    setPlugin(dir, { ...PICKER_REASONS, photosPermission: 'Allow $(PRODUCT_NAME) to access your photos' });
    failsWith(check(dir, {}), 'NSPhotoLibraryUsageDescription in app.json (the expo-image-picker plugin\'s photosPermission) is the library\'s stock wording');
    setPlugin(dir, { ...PICKER_REASONS, photosPermission: '$(PRODUCT_NAME) opens your photos only when you pick a recipe picture.' });
    assert.deepEqual(iosOnly(check(dir, {})), [], 'a specific sentence may name the app as $(PRODUCT_NAME)');
    setPlugin(dir, { ...PICKER_REASONS, photosPermission: '$(PRODUCT_NAME) $(PRODUCT_NAME) photos' });
    failsWith(check(dir, {}), 'too short'); // $(PRODUCT_NAME) can't pad a reason out
    setPlugin(dir, { ...PICKER_REASONS, photosPermission: 'Allow Pantry Pal to access your photos' });
    failsWith(check(dir, {}), "is the library's stock wording");
    setPlugin(dir, { ...PICKER_REASONS, photosPermission: 'For recipes.' });
    failsWith(check(dir, {}), 'too short');
    setPlugin(dir, { ...PICKER_REASONS, photosPermission: '' });
    failsWith(check(dir, {}), 'is empty');
    setPlugin(dir, { ...PICKER_REASONS, microphonePermission: false });
    assert.deepEqual(iosOnly(check(dir, {})), [], 'a permission turned off in the plugin options is not asked for (only the installed code can still call for it)');
  });
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    addPicker(dir);
    setPlist(dir, { NSPhotoLibraryUsageDescription: PICKER_REASONS.photosPermission, NSCameraUsageDescription: PICKER_REASONS.cameraPermission, NSMicrophoneUsageDescription: PICKER_REASONS.microphonePermission });
    assert.deepEqual(iosOnly(check(dir, {})), [], 'good reasons in ios.infoPlist pass');
    setPlist(dir, { NSPhotoLibraryUsageDescription: 'Allow $(PRODUCT_NAME) to access your photos', NSCameraUsageDescription: PICKER_REASONS.cameraPermission, NSMicrophoneUsageDescription: PICKER_REASONS.microphonePermission, NSBluetoothAlwaysUsageDescription: 'Bluetooth' });
    const problems = check(dir, {});
    failsWith(problems, "NSPhotoLibraryUsageDescription in app.json (expo.ios.infoPlist) is the library's stock wording");
    failsWith(problems, 'NSBluetoothAlwaysUsageDescription in app.json (expo.ios.infoPlist) is under 25 characters'); // any reason there, needed or not
  });
});

test('iPhone permission reasons: ready mode reads the installed packages\' iPhone code for what Apple\'s upload scan finds', () => {
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    failsWith(check(dir, { ready: true }), "packages aren't installed (no node_modules)");
    fakeSdk(dir, 'some-sdk/ios/Foo.m', '#import <Photos/Photos.h>\n// PHPhotoLibrary is only named in this comment\n[PHPhotoLibrary requestAuthorization:^(PHAuthorizationStatus s) {}];\n');
    fakeSdk(dir, 'quiet-sdk/ios/Bar.swift', '// CLLocationManager in a comment\nimport CoreLocation\nlet x = 1 // nothing here\n');
    fakeSdk(dir, 'quiet-sdk/ios/Block.m', '/* Contacts come later:\n   CNContactStore would go here\n*/\nint y = 2; /* LAContext */\n');
    fakeSdk(dir, 'no-ios/index.js', 'CNContactStore\n');
    fakeSdk(dir, '@scope/deep/node_modules/inner/ios/Cam.swift', 'let d = AVCaptureDevice.default(for: .video)\n');
    fakeSdk(dir, 'some-sdk/example/ios/Demo.swift', 'let s = EKEventStore()\n');
    assert.deepEqual(iosOnly(check(dir, {})), [], 'without --ready the installed code isn\'t read');
    const problems = iosOnly(check(dir, { ready: true }));
    failsWith(problems, 'some-sdk (PHPhotoLibrary in ios/Foo.m)');
    failsWith(problems, 'NSPhotoLibraryUsageDescription');
    failsWith(problems, 'inner (AVCaptureDevice in ios/Cam.swift)'); // one level of node_modules inside a package
    assert.equal(problems.length, 2, `only the photo library and the camera: comments, imports, a package with no iPhone code and an example app don't count:\n${problems.join('\n')}`);
    setPlist(dir, { NSPhotoLibraryUsageDescription: 'Pantry Pal never opens your photo library; nothing in it is read.', NSCameraUsageDescription: 'Pantry Pal uses the camera when you take a picture of a recipe.' });
    assert.deepEqual(iosOnly(check(dir, { ready: true })), [], 'with both reasons set, it passes');
  });
});

test('iPhone permission reasons: turning a permission off, and the precise-location text', () => {
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    json(dir, 'package.json', (p) => { p.dependencies['expo-location'] = '~58.0.23'; return p; });
    json(dir, 'app.json', (a) => { a.expo.plugins.push('expo-location'); return a; });
    const problems = check(dir, {});
    for (const key of ['NSLocationWhenInUseUsageDescription', 'NSLocationAlwaysAndWhenInUseUsageDescription', 'NSMotionUsageDescription', 'NSLocationTemporaryUsageDescriptionDictionary.ExpoLocationFullAccuracy']) failsWith(problems, key);
    failsWith(problems, 'turn it off instead with "locationAlwaysAndWhenInUsePermission": false in the expo-location plugin'); // a foreground-only app
    assert.ok(!problems.some((p) => /NSLocationWhenInUseUsageDescription.*turn it off/.test(p)), 'no turning off for what the code always asks for');
    assert.ok(!problems.some((p) => /NSLocationAlwaysUsageDescription/.test(p)), 'the key replaced since iOS 11 is never required');
    json(dir, 'app.json', (a) => { a.expo.plugins = a.expo.plugins.filter((x) => x !== 'expo-location').concat([['expo-location', { locationWhenInUsePermission: 'Pantry Pal uses your location to show shops near you.', locationAlwaysAndWhenInUsePermission: false, motionUsagePermission: false, locationFullAccuracyPermission: 'Pantry Pal asks for your precise location only to find the shop door.' }]]); a.expo.ios.infoPlist = { NSLocationTemporaryUsageDescriptionDictionary: { ExpoLocationFullAccuracy: 'x' } }; return a; });
    assert.deepEqual(iosOnly(check(dir, {})), [], 'turned off where the package allows it, and the precise-location text in the option (the plugin writes over infoPlist\'s)');
    // Motion turned off leaves the motion code out of expo-location's build, so its code doesn't ask for it.
    fakeSdk(dir, 'expo-location/ios/Motion.swift', 'let m = CMMotionActivityManager()\nlet l = CLLocationManager()\n');
    fakeSdk(dir, 'expo-sensors/ios/Pedometer.swift', 'let p = CMPedometer()\n');
    const ready = iosOnly(check(dir, { ready: true }));
    failsWith(ready, 'expo-sensors (CMPedometer in ios/Pedometer.swift)');
    assert.equal(ready.length, 1, ready.join('\n'));
    // expo-sensors' motionPermission false only changes a check while the app runs; its pedometer code stays, so
    // the motion reason is still asked for, and turning it off isn't offered.
    json(dir, 'package.json', (p) => { p.dependencies['expo-sensors'] = '~58.0.5'; return p; });
    json(dir, 'app.json', (a) => { a.expo.plugins.push(['expo-sensors', { motionPermission: false }]); return a; });
    const sensors = iosOnly(check(dir, { ready: true }));
    assert.equal(sensors.length, 1, sensors.join('\n'));
    failsWith(sensors, "expo-sensors (CMPedometer in ios/Pedometer.swift), so the app needs a reason for NSMotionUsageDescription even if it never uses motion and steps; the expo-sensors plugin's motionPermission is false, which removes it");
    json(dir, 'app.json', (a) => { a.expo.plugins = a.expo.plugins.filter((x) => !(Array.isArray(x) && x[0] === 'expo-sensors')); return a; });
    json(dir, 'app.json', (a) => { a.expo.plugins = a.expo.plugins.map((x) => (Array.isArray(x) && x[0] === 'expo-location' ? ['expo-location', { ...x[1], motionUsagePermission: undefined }] : x)); return a; });
    const motion = iosOnly(check(dir, {})).filter((p) => p.includes('NSMotionUsageDescription'));
    assert.equal(motion.length, 1, motion.join('\n'));
    failsWith(motion, 'expo-location and expo-sensors need an iPhone permission reason');
    assert.ok(!/turn it off/.test(motion[0]), 'not offered while expo-sensors, which can\'t turn it off, needs it too');
  });
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    // Add-only photo access in the code is a number Apple's scan can't see; the saving functions it can.
    fakeSdk(dir, 'picker-like/ios/Req.swift', 'let level = PHAccessLevel.addOnly\n');
    assert.deepEqual(iosOnly(check(dir, { ready: true })), []);
    fakeSdk(dir, 'saver/ios/Save.m', 'UIImageWriteToSavedPhotosAlbum(image, nil, nil, nil);\n');
    failsWith(iosOnly(check(dir, { ready: true })), 'saver (UIImageWriteToSavedPhotosAlbum in ios/Save.m), so the app needs a reason for NSPhotoLibraryAddUsageDescription');
  });
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    // A /* inside a string (a file-type filter) is not a comment, so names after it still count; a block comment
    // that starts a line still goes.
    fakeSdk(dir, 'filer/ios/Pick.swift', '/* PHPhotoLibrary in a header comment */\nlet types = ["image/*"]\nlet lib = PHPhotoLibrary.shared()\n');
    fakeSdk(dir, 'doc-only/ios/Doc.swift', '/*\n CNContactStore is mentioned here only\n */\nlet x = 1\n');
    const problems = iosOnly(check(dir, { ready: true }));
    failsWith(problems, 'filer (PHPhotoLibrary in ios/Pick.swift)');
    assert.ok(!problems.some((p) => p.includes('NSContactsUsageDescription')), problems.join('\n'));
    // expo-secure-store's stock Face ID wording is stock wording too.
    setPlist(dir, { NSPhotoLibraryUsageDescription: 'Pantry Pal never opens your photo library; nothing in it is read.', NSFaceIDUsageDescription: 'Allow $(PRODUCT_NAME) to access your Face ID biometric data.' });
    failsWith(iosOnly(check(dir, { ready: true })), 'NSFaceIDUsageDescription');
  });
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    // Calendar code: the iOS 17 key (full access or write-only) and, since the app runs on iOS 16.4 too, iOS 16's.
    fakeSdk(dir, 'cal-sdk/ios/Cal.swift', 'let store = EKEventStore()\n');
    let problems = iosOnly(check(dir, { ready: true }));
    failsWith(problems, 'NSCalendarsFullAccessUsageDescription (or NSCalendarsWriteOnlyAccessUsageDescription)');
    failsWith(problems, 'a reason for NSCalendarsUsageDescription even if');
    setPlist(dir, { NSCalendarsWriteOnlyAccessUsageDescription: 'Pantry Pal adds the cooking times you pick to your calendar.' });
    problems = iosOnly(check(dir, { ready: true }));
    assert.equal(problems.length, 1, problems.join('\n'));
    failsWith(problems, 'NSCalendarsUsageDescription');
  });
  withCopy((dir) => {
    if (kindOf(dir) !== 'expo-app') return;
    // Expo applies expo-location's plugin when it's installed even if it isn't listed, so its precise-location
    // text still comes from the plugin, never from infoPlist.
    json(dir, 'package.json', (p) => { p.dependencies['expo-location'] = '~58.0.23'; return p; });
    setPlist(dir, { NSLocationWhenInUseUsageDescription: 'Pantry Pal uses your location to show shops near you.', NSLocationAlwaysAndWhenInUseUsageDescription: 'Pantry Pal uses your location in the background to remind you near a shop.', NSMotionUsageDescription: 'Pantry Pal counts your steps to fill in your walk to the shop.', NSLocationTemporaryUsageDescriptionDictionary: { ExpoLocationFullAccuracy: 'Pantry Pal asks for your precise location only to find the shop door.' } });
    const problems = iosOnly(check(dir, {}));
    assert.equal(problems.length, 1, problems.join('\n'));
    failsWith(problems, 'NSLocationTemporaryUsageDescriptionDictionary.ExpoLocationFullAccuracy');
    failsWith(problems, 'as "locationFullAccuracyPermission" in the expo-location plugin');
  });
});

test('iPhone permission reasons: --ios-reasons checks only them, with the installed code, while placeholders remain', async () => {
  const { spawnSync } = await import('node:child_process');
  withCopy((dir) => {
    const run = (...args) => spawnSync(process.execPath, [join(dir, 'scripts/check-starter.mjs'), ...args, '--dir', dir], { encoding: 'utf8' });
    assert.equal(run('--ios-reasons', '--ready').status, 2, 'only the iPhone reasons, or the full check: not both');
    const kind = kindOf(dir);
    if (kind !== 'expo-app') { assert.equal(run('--ios-reasons').status, 0, 'a web app has no iPhone build'); return; }
    let r = run('--ios-reasons');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no node_modules/);
    assert.doesNotMatch(r.stderr, /starter name|starter screen/, 'no placeholder checks');
    fakeSdk(dir, 'expo-file-system/ios/Legacy/Helpers.swift', 'let a = PHAsset.fetchAssets(withLocalIdentifiers: ids, options: nil)\n');
    r = run('--ios-reasons');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /expo-file-system \(PHAsset in ios\/Legacy\/Helpers\.swift\)/);
    setPlist(dir, { NSPhotoLibraryUsageDescription: 'Pantry Pal never opens your photo library; only a library inside it could, and the app never asks it to.' });
    r = run('--ios-reasons');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /iPhone permission reasons: all good/);
    assert.equal(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts['check:ios'], 'node scripts/check-starter.mjs --ios-reasons');
  });
});

test('the icons are made: real PNG files, the app icon without an alpha channel, and set in app.json', async () => {
  const { spawnSync } = await import('node:child_process');
  withCopy((dir) => {
    const r = spawnSync(process.execPath, [join(dir, 'scripts/make-icons.mjs'), '--dir', dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const favicon = readFileSync(join(dir, 'assets/favicon.png'));
    assert.deepEqual([...favicon.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(favicon.readUInt32BE(16), 48);
    assert.equal(favicon[25], 2, 'colour type 2 is RGB: no alpha channel');
    const app = JSON.parse(readFileSync(join(dir, 'app.json'), 'utf8')).expo;
    assert.equal(app.web.favicon, './assets/favicon.png');
    if (existsSync(join(dir, 'assets/icon.png'))) {
      const icon = readFileSync(join(dir, 'assets/icon.png'));
      assert.equal(icon.readUInt32BE(16), 1024);
      assert.equal(icon[25], 2);
      assert.equal(readFileSync(join(dir, 'assets/adaptive-icon.png'))[25], 6, 'the adaptive icon keeps its transparency');
      assert.equal(app.icon, './assets/icon.png');
    }
    assert.deepEqual(check(dir, { ready: true }).filter((p) => /icon/i.test(p)), []);
  });
});

for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok   ${name}`); } catch (e) { failures++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').join('\n     ')}`); }
}
console.log(failures ? `\n${failures} of ${tests.length} failed.` : `\nAll ${tests.length} passed.`);
process.exitCode = failures ? 1 : 0;
