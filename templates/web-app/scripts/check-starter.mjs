#!/usr/bin/env node
// The starter's own check: what must stay true of this app (and, in the plugin, of the template),
// with plain Node and nothing installed. It does not replace npm test or npm run typecheck.
//
//   node scripts/check-starter.mjs              what must always hold
//   node scripts/check-starter.mjs --starter    also that the starter is untouched (used on the plugin's template)
//   node scripts/check-starter.mjs --ready      also that nothing is still a placeholder, and that the installed
//                                               packages' iPhone code needs no permission reason that's missing
//                                               (before a test version or a store build)
//   node scripts/check-starter.mjs --ios-reasons  only the iPhone permission reasons, the installed packages' code
//                                               included (before the first test builds, while placeholders remain)
//   node scripts/check-starter.mjs --store      --ready, and what the stores check at review that the files can
//                                               show (before a store send; the kit's check-store.mjs runs it with
//                                               the store answers)
//   --dir <app folder>                          check another folder (the tests use this)
//
// Always checked:
//   - Expo SDK 56 or later (Google needs Android API 36 and Apple needs Xcode 26 for new uploads).
//   - Nothing reaches the stores or production without the user's tap: a phone app's store build is the
//     one "production" profile, never sending by itself; eas.json's only submit profile is "production",
//     which uploads to Google's internal testing track and names no key file; a workflow that submits,
//     sends to TestFlight or deploys to production is a release workflow, started only by a push whose
//     message carries its own marker ([store-ios], [store-android], [testflight], [release-server] or
//     [release-web]), and each of those jobs waits for a require-approval job, which only a person
//     signed in to Expo can approve. TestFlight goes to internal groups only: no external groups, which
//     reach people outside the user's team and need Apple's review. The production environment's keys
//     appear only in a release workflow's jobs after the approval. No package script is named deploy,
//     release, submit, publish, ship, upload or launch.
//   - Quick test updates (D-38) reach test versions only: an update job is allowed only in a phone app's
//     checkpoint workflow, to the "preview" channel with the preview environment's keys. Only the "preview"
//     build profile listens on that channel, and the store build listens on "production", where nothing
//     here ever publishes. With expo-updates, the runtime version follows the fingerprint, and the update
//     address is Expo's for the app's own project ID. Store versions never check for updates at all: the
//     store build sets LW_STORE_BUILD to 1 and app.config.js then turns expo-updates off (every check sends
//     an install ID and launch errors to Expo, which the store privacy answers would have to declare).
//     Each workflow is read with a small YAML reader of its own (parseWorkflow, below), which takes only plain
//     blocks and refuses everything else, and every rule is checked on what it read: each job's type, its
//     environment and its params' channel, platform and profile, each from its own place. An update job has
//     only the keys it needs, with channel preview, platform android and environment preview. A workflow
//     and app.config.js hold only plain printable text, tabs and newlines (a carriage return or a line
//     separator would end a comment line). A release workflow builds only from the "production" profile.
//     app.config.js is the starter's exactly, or its Maps form.
//   - No analytics or tracking package, and no install script.
//   - Every colour and size comes from the theme: the sources hold no # colours of their own.
//   - The theme has every colour the design guide names, each text colour readable (4.5 to 1), taps 44+.
//   - The test versions' Feedback button (D-50) never shows in a store version: in a phone app,
//     src/feedback/gate.ts is the starter's exactly (on only on the "preview" update channel, which only the
//     Android test version listens on), and FeedbackLayer.tsx renders nothing when it's off.
//   - With --ready, the Contact us item is in the app (a screen uses ContactUs) and app.json's
//     expo.extra.supportEmail is a real address, not the starter's stand-in: store versions must have it.
//   - Phone-flow tests agree with the app: each flow's appId is the app's identifier, each quoted
//     screen text it looks for is in the sources, and each workflow names flows that exist.
//   - With --store (D-71): the privacy policy's live https address in app.json (expo.extra.privacyPolicyUrl, not a
//     stand-in), read by a screen that shows the words "Privacy policy"; with a sign-in package, a screen with
//     "Delete my account"; for a phone app, a version like 1.2.0 with the build numbers left to Expo (eas.json's
//     appVersionSource remote and the store build's autoIncrement, and no buildNumber or versionCode in app.json);
//     and no public key name (EXPO_PUBLIC_...) that says it's a secret, private key or password, since anything
//     public ends up in the app for anyone to read.
//   - A phone app's iPhone permission reasons (D-46): each permission a listed package needs (IOS_PERMISSIONS)
//     has a reason in app.json (expo.ios.infoPlist, or that package's plugin options), and every reason there
//     says what the app does with it: not empty, not the library's stock "Allow $(PRODUCT_NAME) to ..." wording,
//     at least 25 characters. With --ready, also each permission Apple's upload scan would find in the installed
//     packages' iPhone code (node_modules, which must be there), whichever package it's in.
// Exit code: 0 all good, 1 something is wrong (each listed), 2 a usage mistake. No packages.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { COLOR_NAMES, MIN_CONTRAST, PAIRS, contrast } from './apply-design.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(p, 'utf8');
const readJson = (p) => JSON.parse(read(p));
const walk = (dir, keep = () => true) => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? (n === 'node_modules' ? [] : walk(p, keep)) : keep(p) ? [p] : [];
  });
};

const BLOCKED_SCRIPT = /^((pre|post)?(deploy|release|submit|publish|ship|upload|launch)|eas-build-)/i; // eas-build-* run inside Expo's builds
// npm runs these on install (npm install and npm ci run the app's own dependencies scripts too), and pnpm runs
// pnpm:devPreinstall.
const INSTALL_SCRIPTS = ['preinstall', 'install', 'postinstall', 'preprepare', 'prepare', 'postprepare', 'prepublish', 'prepublishOnly', 'predependencies', 'dependencies', 'postdependencies', 'pnpm:devPreinstall'];
const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
// Native folders: with android/ or ios/ there, Expo skips prebuild and builds from them, so app.config.js
// never turns updates off and their Gradle and Podfile code runs too; modules/ holds the app's own native code.
const NATIVE_DIRS = ['android', 'ios', 'modules'];
// Analytics and tracking packages, matched on whole words of the package's name, so a name that only
// contains one (react-native-segmented-control, a "branch" inside another word) isn't refused.
const TRACKING_WORDS = ['analytics', 'amplitude', 'mixpanel', 'segment', 'posthog', 'sentry', 'bugsnag', 'datadog', 'appsflyer', 'adjust', 'branch', 'firebase', 'facebook', 'admob', 'applovin', 'onesignal', 'braze', 'clarity', 'hotjar', 'logrocket', 'fullstory'];
const isTracking = (name) => /google-mobile-ads/i.test(name) || name.toLowerCase().split(/[^a-z0-9]+/).some((w) => TRACKING_WORDS.includes(w));
const BLOCKED_JOBS = ['repack', 'update-rollout']; // never in any workflow here
const TEST_CHANNEL = 'preview'; // the one channel an update job may publish to (D-38)
const STORE_VAR = 'LW_STORE_BUILD'; // set to "1" by the store build only; app.config.js then turns updates off
// The fields (map keys) any job may have (an update job's params may have only channel and platform).
const JOB_FIELDS = ['name', 'needs', 'if', 'type', 'environment', 'params'];
// The job types a workflow here may use. Expo gives every other type the production environment's keys by
// default, and a message or doc job can print one (Expo's workflow syntax page).
const JOB_TYPES = ['build', 'get-build', 'fingerprint', 'update', 'maestro', 'deploy', 'require-approval', 'submit', 'testflight', 'repack', 'update-rollout'];
const RELEASE_JOBS = ['submit', 'testflight']; // only in a release workflow, after the user's approval
const MARKERS = { 'expo-app': ['[store-ios]', '[store-android]', '[testflight]', '[release-server]'], 'web-app': ['[release-web]'] };

// A workflow is read as a small, strict part of YAML (D-38), with no package, and anything outside it is
// refused, so no job, type, channel or profile can hide where the check doesn't look:
//   - block maps (key: value) and block lists (- item), indented with spaces;
//   - keys of letters, digits, _ and -, unquoted, each once in its map;
//   - values that are plain words, or quoted in ' ' or " " (no backslash), opening and closing on one line;
//   - a list on one line ([a, 'b']) of plain or quoted words only;
//   - # comments, on their own line or after a space outside quotes;
//   - a | or > block only as the value of run:, its lines skipped as text;
//   - ${{ }} only inside one value, on one line.
// Refused: tags, anchors and aliases (! & *), { } maps, lists inside lists on one line, values or quotes that
// run onto another line, ? keys, quoted keys, a key twice in one map, tabs, document markers, and any line
// the reader can't place. The result is plain objects, arrays and strings (null for an empty value).
const KEY = /^([A-Za-z0-9_-]+):(?= |$)/;
const FLOW_WORD = /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/;
const QUOTED_WORD = /^[A-Za-z0-9_./*@ +-]*$/;
class Odd extends Error {}
const odd = (why) => { throw new Odd(why); };
const closedExpressions = (v) => {
  for (let at = v.indexOf('${{'); at >= 0; at = v.indexOf('${{', at)) {
    const end = v.indexOf('}}', at + 3);
    if (end < 0) odd("a ${{ that doesn't close on the same line");
    at = end + 2;
  }
  return v;
};
// A plain value that YAML parsers don't all read as the same text: no value (null, ~), a yes/no/on/off/y/n
// that YAML 1.1 reads as true or false, or a number other than a plain whole number (0x1, 0o7, +1, 1.0, 1e3,
// .inf, 1:30). Refused, so the check never reads as a word what Expo reads as no value or a number.
const AMBIGUOUS = /^(null|Null|NULL|~|yes|Yes|YES|no|No|NO|on|On|ON|off|Off|OFF|y|Y|n|N|[-+.]?\.?(inf|Inf|INF|nan|NaN|NAN)|[-+]\d.*|0[xXoObB].*|\d[\d_]*[.eE:].*|\.\d.*|\d+_.*)$/;
const plainText = (v) => (AMBIGUOUS.test(v) ? odd(`the plain value "${v}", which YAML parsers read differently (quote it, or write a word)`) : v);
// A key YAML reads as no value, true or false, or a number: never a job id, so a "null:" job can't stand in for one.
const ODD_KEY = /^(null|Null|NULL|true|True|TRUE|false|False|FALSE|[\d_-]+)$/;
const afterValue = (rest) => { if (!/^( +#.*| *)$/.test(rest)) odd("text after a quoted value or a one-line list that YAML wouldn't read as a comment"); };
function scalar(s) {
  if (s[0] === "'") {
    let out = '', i = 1;
    for (;;) {
      const q = s.indexOf("'", i);
      if (q < 0) odd("a quoted value that doesn't close on the same line");
      out += s.slice(i, q);
      if (s[q + 1] === "'") { out += "'"; i = q + 2; continue; }
      afterValue(s.slice(q + 1));
      return closedExpressions(out);
    }
  }
  if (s[0] === '"') {
    const q = s.indexOf('"', 1);
    if (q < 0) odd("a quoted value that doesn't close on the same line");
    if (s.slice(1, q).includes('\\')) odd('a backslash escape in a quoted value');
    afterValue(s.slice(q + 1));
    return closedExpressions(s.slice(1, q));
  }
  if (s[0] === '[') {
    const q = s.indexOf(']');
    if (q < 0) odd("a [ ] list that doesn't close on the same line");
    afterValue(s.slice(q + 1));
    const inner = s.slice(1, q).trim();
    if (!inner) return [];
    return inner.split(',').map((raw) => {
      const w = raw.trim();
      const quoted = /^'([^']*)'$/.exec(w) ?? /^"([^"]*)"$/.exec(w);
      if (quoted && QUOTED_WORD.test(quoted[1])) return quoted[1];
      if (!quoted && FLOW_WORD.test(w)) return plainText(w);
      return odd('a [ ] list with something other than plain or quoted words in it');
    });
  }
  if (s[0] === '{') odd('a { } map written on one line');
  if (/^[&*!]/.test(s)) odd('a YAML anchor, alias or tag');
  if (/^[|>]/.test(s)) odd('a | or > block outside a run: step');
  if (/^([?:,\]}%@`#]|-( |$))/.test(s)) odd("a value the check can't read plainly");
  const cut = /\s#/.exec(s);
  const v = (cut ? s.slice(0, cut.index) : s).trimEnd();
  if (/: |:$/.test(v)) odd('a value with ": " in it, which YAML would read as another key');
  return v.includes('${{') ? closedExpressions(v) : plainText(v);
}
export function parseWorkflow(text) {
  const lines = text.split('\n');
  const map = () => Object.create(null);
  let root;
  const stack = []; // { indent, node }: the open maps and lists, innermost last
  let pending = null; // a key or list item with no value on its line: { set, indent }
  let block = null; // a run: | block: { over, at }, its lines deeper than over, at the first line's indent
  const put = (frame, key, value, col) => {
    if (Object.hasOwn(frame.node, key)) odd(`the key "${key}" twice in one map`);
    frame.node[key] = value;
    if (value === null) pending = { set: (v) => { frame.node[key] = v; }, indent: col };
  };
  const entry = (frame, s, col) => {
    const m = KEY.exec(s);
    if (!m) odd("a key the check can't read plainly (keys are letters, digits, _ and -, unquoted, then a colon and a space)");
    if (m[1] !== 'on' && (ODD_KEY.test(m[1]) || AMBIGUOUS.test(m[1]))) odd(`the key "${m[1]}", which YAML reads as no value, true or false, or a number`);
    const rest = s.slice(m[0].length).trimStart();
    if (!rest || rest[0] === '#') return put(frame, m[1], null, col);
    if (/^[|>]/.test(rest)) {
      if (m[1] !== 'run' || !/^[|>][-+]?( +#.*)?$/.test(rest)) odd('a | or > block outside a run: step');
      put(frame, m[1], '', col);
      block = { over: col, at: null };
      return undefined;
    }
    return put(frame, m[1], scalar(rest), col);
  };
  for (const [n, raw] of lines.entries()) {
    try {
      const indent = /^ */.exec(raw)[0].length;
      if (block) {
        if (!raw.trim()) continue;
        if (indent > block.over) {
          block.at ??= indent;
          if (indent < block.at) odd('a line in a run: | block indented less than its first line');
          continue;
        }
        block = null;
      }
      if (!raw.trim() || /^\s*#/.test(raw)) continue;
      if (raw.includes('\t')) odd('a tab (indent with spaces only)');
      const s = raw.slice(indent);
      if (indent === 0 && /^(---|\.\.\.|%)/.test(s)) odd('a document marker or directive');
      const list = /^-( |$)/.test(s);
      if (pending) {
        const p = pending;
        pending = null;
        if (indent > p.indent) {
          const node = list ? [] : map();
          p.set(node);
          stack.push({ indent, node });
        }
      }
      while (stack.length && indent < stack.at(-1).indent) stack.pop();
      if (!stack.length) {
        if (root !== undefined || indent !== 0) odd("a line the check can't place");
        root = list ? [] : map();
        stack.push({ indent: 0, node: root });
      }
      const top = stack.at(-1);
      if (indent !== top.indent) odd("a line the check can't place (deeper than the line above allows, or a value running onto another line)");
      if (!list) {
        if (Array.isArray(top.node)) odd('a key where a list item was expected');
        entry(top, s, indent);
        continue;
      }
      if (!Array.isArray(top.node)) odd('a list item where a key was expected');
      const after = s.slice(1).trimStart();
      const col = indent + s.length - after.length;
      const i = top.node.length;
      if (!after || after[0] === '#') {
        top.node.push(null);
        pending = { set: (v) => { top.node[i] = v; }, indent };
      } else if (/^-( |$)/.test(after)) odd('a list inside a list on one line');
      else if (KEY.test(after)) {
        const node = map();
        top.node.push(node);
        stack.push({ indent: col, node });
        entry(stack.at(-1), after, col);
      } else top.node.push(scalar(after));
    } catch (e) {
      if (e instanceof Odd) return { tree: null, problem: `line ${n + 1} has ${e.message} ("${raw.trim().slice(0, 80)}")` };
      throw e;
    }
  }
  return { tree: root ?? null, problem: null };
}
const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v) => (typeof v === 'string' ? v : null);
// A config plugin's package: the name Expo resolves it from, or null when it's a file of the app's own (it
// starts with ".", "/" or "~/", or a part of its path is "." or ".." or holds a character a package path
// doesn't). "pkg", "pkg/plugin", "@scope/pkg" and "@scope/pkg/plugin" give "pkg" or "@scope/pkg".
const PLUGIN_PART = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
const pluginPackage = (ref) => {
  if (typeof ref !== 'string') return null;
  const parts = ref.split('/');
  const n = ref.startsWith('@') ? 2 : 1;
  if (parts.length < n) return null;
  const scope = n === 2 ? parts[0].slice(1) : '';
  if (n === 2 && !PLUGIN_PART.test(scope)) return null;
  if (!parts.slice(n - 1).every((part) => PLUGIN_PART.test(part))) return null;
  return parts.slice(0, n).join('/');
};
// A name the jobs are judged by (type, environment, profile, channel, platform): a plain lower-case word that
// YAML reads as text. null, true, false, yes, no, on, off, y and n aren't text to YAML (js-yaml reads a plain
// null as no value, so a build with "profile: null" builds production), and numbers don't start with a letter.
const word = (v) => (typeof v === 'string' && /^[a-z][a-z0-9-]*$/.test(v) && !/^(null|true|false|yes|no|on|off|y|n)$/.test(v) ? v : null);
// The jobs of a parsed workflow, each read from its own place: { id: { type, env, profile, channel, platform,
// branch, needs, prod, node } }, and what in them the check can't use (a job that isn't a map, a type that isn't
// a plain word, params that aren't a map, needs that aren't job ids).
export function workflowJobs(tree) {
  const jobs = {};
  const problems = [];
  for (const [id, node] of Object.entries(isMap(tree?.jobs) ? tree.jobs : {})) {
    if (!isMap(node)) { problems.push(`the job "${id}" isn't written as a block of keys`); continue; }
    const params = node.params ?? {};
    if (!isMap(params)) problems.push(`the job "${id}" has params that aren't a block of keys`);
    if (node.type !== undefined && !word(node.type)) problems.push(`the job "${id}" has a job type the check can't read plainly`);
    const needs = node.needs === undefined || node.needs === null ? [] : Array.isArray(node.needs) ? node.needs : [node.needs];
    if (!needs.every((x) => typeof x === 'string')) problems.push(`the job "${id}" has needs that aren't job ids`);
    const p = isMap(params) ? params : {};
    // A switch counts as on unless it's missing, empty or false, so a value read another way never turns one off.
    const on = (v) => v !== undefined && v !== null && !(typeof v === 'string' && /^(false|False|FALSE)?$/.test(v));
    jobs[id] = {
      node,
      params: p,
      type: word(node.type),
      env: word(node.environment),
      envSet: node.environment !== undefined,
      // A build job with no profile builds "production", the store profile (Expo's pre-packaged jobs page,
      // Nov 29, 2026: "Defaults to `production`").
      // A profile written in a way the check can't read counts as no readable profile (null), never as production.
      profile: p.profile === undefined || p.profile === null ? (word(node.type) === 'build' ? 'production' : null) : word(p.profile),
      channel: word(p.channel),
      platform: word(p.platform),
      branch: p.branch !== undefined,
      needs: needs.filter((x) => typeof x === 'string'),
      prod: on(p.prod),
      betaReview: on(p.submit_beta_review),
    };
  }
  return { jobs, problems };
}
// The markers a workflow's start condition (on: push: if:) requires: each contains(github.commit_message,
// '[...]') that isn't negated with !.
export function startMarkers(ifText) {
  return [...(ifText ?? '').matchAll(/(!\s*)?contains\(\s*github\.commit_message\s*,\s*['"](\[[a-z-]+\])['"]\s*\)/g)].filter((m) => !m[1]).map((m) => m[2]);
}
// app.config.js may be only one of these (D-38), compared without comment lines and without spacing outside
// quotes: the starter's, or the starter's with the Google Maps key for Android (the app services skill, Maps).
// An exact match, not a run of the file, because the file runs again on Expo's servers, where a branch on
// anything else (EAS_BUILD, CI, projectRoot, a file read) could leave a store build checking for updates.
export const APP_CONFIGS = {
  starter: "module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' } });",
  maps: "module.exports = ({ config }) => ({ ...config, android: { ...config.android, config: { ...config.android.config, googleMaps: { apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY } } }, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' } });",
};
// A JavaScript file's text without its comment lines (whole lines starting with //), without spacing outside
// quotes and without a trailing comma before a closing bracket, so a space inside a string (a '1 ' that never
// matches) still counts.
export function squeeze(text) {
  let out = '', quote = null, comma = false;
  for (const ch of text.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')) {
    if (quote) { out += ch; if (ch === quote) quote = null; continue; }
    if (/\s/.test(ch)) continue;
    if (comma && /[)\]}]/.test(ch)) out = out.slice(0, -1);
    comma = ch === ',';
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    out += ch;
  }
  return out;
}
// The Feedback button's switch (D-50), compared like app.config.js: without comment lines and spacing.
export const FEEDBACK_GATE = "import * as Updates from 'expo-updates'; export const feedbackOn = (): boolean => Updates.channel === 'preview';";
const FEEDBACK_OFF = "if (!feedbackOn()) return null;";
// The starter's stand-in support address, and the domains kept for examples.
const STAND_IN_EMAIL = /@example\.(com|org|net)$/i;
// Sign-in packages: an app with one has accounts, so it must let people delete theirs in the app (Apple 5.1.1(v),
// Google's account deletion policy: the rules check's sources). Exported so the kit's store check uses the same list.
export const SIGN_IN_PACKAGES = ['expo-apple-authentication', '@react-native-google-signin/google-signin'];
// A public key's name that says it holds a secret: EXPO_PUBLIC_ values are put in the app for anyone to read.
const SECRET_PUBLIC_NAME = /\bEXPO_PUBLIC_[A-Z0-9_]*(SECRET|PRIVATE|PASSWORD)[A-Z0-9_]*\b/g;
const PLACEHOLDER_TEXT = ['Starter screen', 'Your app starts here', "This screen is replaced with your app's main screen"];

// eas.json's build profiles read the way Expo's eas-json reads them (D-38): a profile is its extends chain merged
// from the base up (env, android and ios merged key by key), and the build for one platform is the profile's
// common settings with its android or ios settings laid on top, which win. So every rule is checked for each
// platform. What the check can't read plainly is listed as a problem. Each profile and its android and ios
// settings may hold only the keys in BUILD_KEYS (from eas-json 27.11.0's build profile schema, read Nov 29,
// 2026): the settings the kit's own eas.json uses, and tool versions, which pick tools on Expo's own images. A key
// in BUILD_REFUSED changes what the build runs, which commands run, which signing credentials it uses, which role
// its Expo token gets or what it hands on, and Expo's builds hold an Expo sign-in, so each is refused with why.
// Any other key isn't one eas-json knows. (Expo's "Configure Expo Build with eas.json": "The platform-specific
// options take precedence over globally-defined ones"; eas-json refuses an extends chain 5 profiles deep.)
const BUILD_KEYS = {
  common: ['environment', 'channel', 'distribution', 'env', 'autoIncrement', 'withoutCredentials', 'resourceClass', 'uploadSourceMaps', 'node', 'corepack', 'yarn', 'pnpm', 'bun', 'autoSubmit'],
  top: ['extends'],
  android: ['image', 'buildType', 'ndk'],
  ios: ['image', 'simulator', 'bundler', 'fastlane', 'cocoapods'],
};
const BUILD_REFUSED = {
  config: 'points to a custom build file in .eas/build, which can replace every build step with shell commands',
  prebuildCommand: 'replaces the prebuild command the build runs',
  gradleCommand: 'replaces the Gradle task the Android build runs',
  buildConfiguration: 'changes the Xcode build configuration the iPhone build runs',
  scheme: 'picks another Xcode scheme to build',
  developmentClient: 'makes a development build, which runs code from a development server',
  expoCli: 'swaps the Expo command-line tool the build runs',
  cache: 'carries files saved by one build into the next ones, store builds included',
  buildArtifactPaths: 'changes what the build hands on',
  applicationArchivePath: 'changes which file the build hands on as the app',
  artifactPath: 'changes which file the build hands on as the app',
  credentialsSource: 'can sign the build with credentials from a file in the project instead of Expo\'s',
  keystoreName: 'picks another Android signing key',
  enterpriseProvisioning: 'changes how the iPhone build is signed',
  permissions: 'sets the role the build\'s Expo token acts with',
  releaseChannel: 'names an old update channel that the check doesn\'t read',
};
export function easProfiles(builds) {
  const problems = [];
  const all = isMap(builds) ? builds : {};
  if (builds !== undefined && !isMap(builds)) problems.push('eas.json\'s "build" isn\'t a set of profiles the check can read.');
  const merge = (base, over) => {
    const r = { ...base, ...over };
    if (isMap(base.env) && isMap(over.env)) r.env = { ...base.env, ...over.env };
    for (const pl of ['android', 'ios']) if (isMap(base[pl]) && isMap(over[pl])) r[pl] = merge(base[pl], over[pl]);
    return r;
  };
  const resolve = (name, seen = [name]) => {
    const { extends: base, ...rest } = all[name];
    if (base === undefined) return rest;
    if (typeof base !== 'string' || !isMap(all[base]) || seen.includes(base) || seen.length >= 5) return null; // eas-json stops at 5 deep
    const b = resolve(base, [...seen, base]);
    return b && merge(b, rest);
  };
  const readable = new Set();
  for (const [name, p] of Object.entries(all)) {
    if (!isMap(p)) { problems.push(`The build profile "${name}" isn't a set of settings the check can read; write it as { ... }.`); continue; }
    let ok = true;
    for (const [where, o] of [['', p], ['android', p.android], ['ios', p.ios]]) {
      if (o === undefined) continue;
      const at = where ? ` (in its ${where} settings)` : '';
      if (!isMap(o)) { problems.push(`The build profile "${name}" has ${where} settings the check can't read; write them as { ... }.`); ok = false; continue; }
      for (const k of Object.keys(o)) {
        if (Object.hasOwn(BUILD_REFUSED, k)) problems.push(`The build profile "${name}" sets ${k}${at}, which ${BUILD_REFUSED[k]}; the starter's builds keep Expo's own steps, signing and outputs, since each build holds an Expo sign-in.`);
        else if (!BUILD_KEYS.common.includes(k) && !(where ? BUILD_KEYS[where] : BUILD_KEYS.top).includes(k) && !(!where && ['android', 'ios'].includes(k))) { problems.push(`The build profile "${name}" sets ${k}${at}, which isn't a build setting the check reads.`); ok = false; }
      }
      for (const k of ['environment', 'channel', 'distribution', 'extends', 'buildType']) if (o[k] !== undefined && typeof o[k] !== 'string') { problems.push(`The build profile "${name}" sets ${k}${at} to something other than plain text.`); ok = false; }
      for (const k of ['autoSubmit', 'simulator', 'withoutCredentials']) if (o[k] !== undefined && typeof o[k] !== 'boolean') { problems.push(`The build profile "${name}" sets ${k}${at} to something other than true or false.`); ok = false; }
      if (o.env !== undefined && (!isMap(o.env) || Object.values(o.env).some((v) => typeof v !== 'string'))) { problems.push(`The build profile "${name}" has an env${at} the check can't read; write it as { "NAME": "text" }.`); ok = false; }
      if (where && ['android', 'ios', 'extends'].some((k) => o[k] !== undefined)) { problems.push(`The build profile "${name}" has android, ios or extends inside its ${where} settings, which the check can't read.`); ok = false; }
    }
    if (p.extends !== undefined && resolve(name) === null) { problems.push(`The build profile "${name}" extends "${p.extends}", which the check can't follow (no such profile, one that comes back round, or a chain of more than 5 profiles).`); ok = false; }
    if (ok) readable.add(name);
  }
  // The build of one profile for one platform, or null when the check can't read it (the problem is listed).
  const view = (name, pl) => {
    if (!readable.has(name)) return null;
    let chainOk = true;
    for (let n = name, seen = []; n !== undefined && !seen.includes(n); seen.push(n), n = all[n]?.extends) if (!readable.has(n)) chainOk = false;
    const r = chainOk ? resolve(name) : null;
    if (!r) return null;
    const { android, ios, ...common } = r;
    return merge(common, isMap(r[pl]) ? r[pl] : {});
  };
  return { problems, names: Object.keys(all).filter((n) => readable.has(n)), all, view };
}

// A package version that npm reads as a plain registry range or tag: comparators such as ~1.2.3, ^1, >=1.2 <2,
// 1.x, *, a range 1.2.3 - 2.0.0, joined with ||, or a tag of letters, digits and -. Nothing with a :, /, \, #, @
// or a tarball ending, which npm reads as a file, a git or web address or an alias.
const COMPARATOR = /^(?:[<>]=?|=|~|\^)?v?(?:\d+|[xX*])(?:\.(?:\d+|[xX*])){0,2}(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export function registrySpec(spec) {
  if (typeof spec !== 'string') return false;
  if (/[:/\\#@]|\.(tgz|tar|tar\.gz)$/i.test(spec) || /^\s*[.~]\//.test(spec)) return false;
  if (/^[A-Za-z][A-Za-z0-9-]*$/.test(spec)) return true; // a tag, such as latest
  return spec.split('||').every((part) => {
    const tokens = part.trim().replace(/([<>]=?|=|~|\^)\s+/g, '$1').split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    if (tokens.length === 3 && tokens[1] === '-') return COMPARATOR.test(tokens[0]) && COMPARATOR.test(tokens[2]);
    return tokens.every((t) => COMPARATOR.test(t));
  });
}
// iPhone permission reasons (D-46). Apple refuses an upload whose code uses a protected API (photos, camera,
// location...) without that permission's reason in Info.plist (ITMS-90683), even when the app never asks for it
// and only a library's code mentions it; and its review refuses a reason that doesn't say what the app does with
// the data. An Expo app sets each reason in app.json, under expo.ios.infoPlist or as an option of the library's
// config plugin (Expo's permissions guide, read Dec 2, 2026). A plugin's option wins over infoPlist, and a
// listed plugin with neither writes its own stock wording ("Allow $(PRODUCT_NAME) to ..."). Expo also applies the
// plugin of an installed package that isn't listed, with no options, for expo-av, expo-calendar, expo-camera,
// expo-image-picker, expo-location, expo-media-library, expo-sensors and expo-local-authentication (the
// "legacyExpoPlugins" in @expo/prebuild-config 58.0.21, read Dec 2, 2026); so every package the app lists is
// checked whether it's in plugins or not.
// Each package's plugin options and the keys each sets, from the package's Expo SDK 58 page and its plugin's
// own code (npm, SDK 58 versions), read Dec 2, 2026. A function of the plugin's options, since expo-calendar's
// keys change with writeOnlyAccess and expo-maps sets one only with requestLocationPermission.
// expo-notifications needs none ("No usage description is required", its page).
// expo-location also writes its own stock text for the precise-location prompt (Info.plist's
// NSLocationTemporaryUsageDescriptionDictionary, under ExpoLocationFullAccuracy) over whatever infoPlist holds,
// unless its locationFullAccuracyPermission option gives one or is false (its plugin's code), so that reason goes
// in the option.
const FULL_ACCURACY = 'NSLocationTemporaryUsageDescriptionDictionary.ExpoLocationFullAccuracy';
export const IOS_PERMISSIONS = {
  'expo-image-picker': () => ({ photosPermission: ['NSPhotoLibraryUsageDescription'], cameraPermission: ['NSCameraUsageDescription'], microphonePermission: ['NSMicrophoneUsageDescription'] }),
  'expo-media-library': () => ({ photosPermission: ['NSPhotoLibraryUsageDescription'], savePhotosPermission: ['NSPhotoLibraryAddUsageDescription'] }),
  'expo-camera': () => ({ cameraPermission: ['NSCameraUsageDescription'], microphonePermission: ['NSMicrophoneUsageDescription'] }),
  'expo-location': () => ({ locationWhenInUsePermission: ['NSLocationWhenInUseUsageDescription'], locationAlwaysAndWhenInUsePermission: ['NSLocationAlwaysAndWhenInUseUsageDescription'], locationAlwaysPermission: ['NSLocationAlwaysUsageDescription'], motionUsagePermission: ['NSMotionUsageDescription'], locationFullAccuracyPermission: [FULL_ACCURACY] }),
  'expo-contacts': () => ({ contactsPermission: ['NSContactsUsageDescription'] }),
  'expo-calendar': (o) => ({
    calendarPermission: o.writeOnlyAccess ? ['NSCalendarsUsageDescription'] : ['NSCalendarsUsageDescription', 'NSCalendarsFullAccessUsageDescription'],
    remindersPermission: ['NSRemindersUsageDescription', 'NSRemindersFullAccessUsageDescription'],
    ...(o.writeOnlyAccess ? { writeOnlyCalendarPermission: ['NSCalendarsWriteOnlyAccessUsageDescription'] } : {}),
  }),
  'expo-local-authentication': () => ({ faceIDPermission: ['NSFaceIDUsageDescription'] }),
  'expo-sensors': () => ({ motionPermission: ['NSMotionUsageDescription'] }),
  'expo-audio': () => ({ microphonePermission: ['NSMicrophoneUsageDescription'] }),
  'expo-av': () => ({ microphonePermission: ['NSMicrophoneUsageDescription'] }),
  'expo-tracking-transparency': () => ({ userTrackingPermission: ['NSUserTrackingUsageDescription'] }),
  'expo-maps': (o) => (o.requestLocationPermission ? { locationPermission: ['NSLocationWhenInUseUsageDescription'] } : {}),
};
const IOS_OLD_KEYS = ['NSLocationAlwaysUsageDescription']; // replaced since iOS 11; never required, still checked when set
// Options an app may set to false when it never uses that permission: false removes the reason, and nothing in
// the package's iPhone code that Apple's scan finds still asks for it. For expo-location's motion option, false
// also leaves its motion code out of the build (IOS_CODE_OFF). Every other option's false leaves code the scan
// still finds; expo-sensors' motionPermission false only changes a check while the app runs, and its pedometer
// code (CMPedometer) stays, so it isn't offered.
const IOS_TURN_OFF = {
  'expo-location': ['locationAlwaysAndWhenInUsePermission', 'motionUsagePermission', 'locationFullAccuracyPermission'],
  'expo-calendar': ['remindersPermission'],
  'expo-camera': ['microphonePermission'],
  'expo-image-picker': ['microphonePermission'],
};
// An option whose false leaves the package's own code for that permission out of the build (a Swift flag its
// podspec sets, which its code's #if blocks read), so the scan doesn't ask for that key from that package.
const IOS_CODE_OFF = { 'expo-location': { motionUsagePermission: 'NSMotionUsageDescription' } };
// What each key is for, in the words of a message.
const IOS_WHAT = {
  NSPhotoLibraryUsageDescription: 'photos', NSPhotoLibraryAddUsageDescription: 'saving to the photo library', NSCameraUsageDescription: 'the camera',
  NSMicrophoneUsageDescription: 'the microphone', NSLocationWhenInUseUsageDescription: 'location', NSLocationAlwaysAndWhenInUseUsageDescription: 'location in the background',
  NSLocationAlwaysUsageDescription: 'location in the background', NSContactsUsageDescription: 'contacts', NSCalendarsUsageDescription: 'the calendar',
  NSCalendarsFullAccessUsageDescription: 'the calendar', NSCalendarsWriteOnlyAccessUsageDescription: 'adding to the calendar', NSRemindersUsageDescription: 'reminders',
  NSRemindersFullAccessUsageDescription: 'reminders', NSFaceIDUsageDescription: 'Face ID', NSMotionUsageDescription: 'motion and steps', [FULL_ACCURACY]: 'precise location',
  NSSpeechRecognitionUsageDescription: 'speech recognition', NSBluetoothAlwaysUsageDescription: 'Bluetooth', NSUserTrackingUsageDescription: 'tracking',
};
// The API names Apple's upload scan looks for, as whole words, and the key each needs. A key with a second one
// after it is met by either (an app that only adds calendar events has the write-only key instead).
const IOS_APIS = [
  [/\b(PHPhotoLibrary|PHAsset|UIImagePickerController)\b/, ['NSPhotoLibraryUsageDescription']],
  [/\b(UIImageWriteToSavedPhotosAlbum|UISaveVideoAtPathToSavedPhotosAlbum)\b/, ['NSPhotoLibraryAddUsageDescription']], // functions; PHAccessLevel.addOnly is only a number in the build
  [/\bAVCaptureDevice\b/, ['NSCameraUsageDescription']],
  [/\b(requestRecordPermission|AVAudioRecorder)\b/, ['NSMicrophoneUsageDescription']],
  [/\bCLLocationManager\b/, ['NSLocationWhenInUseUsageDescription']],
  [/\bCNContactStore\b/, ['NSContactsUsageDescription']],
  [/\bEKEventStore\b/, ['NSCalendarsFullAccessUsageDescription', 'NSCalendarsWriteOnlyAccessUsageDescription']],
  // The iOS 16 key too: Expo SDK 58 runs on iOS 16.4 and later (its modules' and React Native's podspecs), and
  // iOS 16 reads only NSCalendarsUsageDescription.
  [/\bEKEventStore\b/, ['NSCalendarsUsageDescription']],
  [/\b(CMMotionActivityManager|CMPedometer)\b/, ['NSMotionUsageDescription']],
  [/\bLAContext\b/, ['NSFaceIDUsageDescription']],
  [/\bSFSpeechRecognizer\b/, ['NSSpeechRecognitionUsageDescription']],
  [/\bCBCentralManager\b/, ['NSBluetoothAlwaysUsageDescription']],
  [/\bATTrackingManager\b/, ['NSUserTrackingUsageDescription']],
];
// A reason that says nothing about this app: empty, the library's stock wording (with $(PRODUCT_NAME), or the
// same words with the app's name put in), or too short to say what the app does with the data. A specific sentence
// may still use $(PRODUCT_NAME) for the app's name. A vague one in other words ("This app needs your camera") passes:
// telling vague from specific is the reviewer's eye, not a word list.
const STOCK_REASON = /^Allow .+ to (access your (photos|camera|microphone|location|contacts|calendars?|reminders|device motion)|use your (precise )?location|access your precise location|save photos|add events to your calendars?|use Face ?ID|access your Face ID biometric data|detect your current motion activity|collect app-related data that can be used for tracking you or your device)\.?$/i;
export const MIN_REASON = 25;
export function reasonProblem(text) {
  if (typeof text !== 'string' || !text.trim()) return 'is empty';
  if (STOCK_REASON.test(text.trim())) return "is the library's stock wording";
  // $(PRODUCT_NAME) becomes the app's name in the build: counted as a short name, so it can't pad a reason out.
  if (text.trim().replaceAll('$(PRODUCT_NAME)', 'App').length < MIN_REASON) return `is under ${MIN_REASON} characters, too short to say what the app does with it`;
  return null;
}
// The iPhone code of the installed packages, read for the API names above: node_modules/<package> (and
// @scope/<package>) and one level of node_modules inside each. A package counts when it has an ios folder or a
// .podspec at its top; its .m, .mm, .swift and .h files are read, outside examples, tests, docs and Android
// code. Comment and import lines are skipped. Gives { key list, package, file, name found } for the first file
// in each package that names each API.
const SCAN_SKIP = new Set(['node_modules', 'android', '.git', 'example', 'examples', 'Example', 'demo', 'test', 'tests', '__tests__', 'docs', 'e2e', 'fixtures']);
export function nativeApiHits(appDir) {
  const list = (d) => { try { return readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
  const packagesIn = (nm) => list(nm).filter((e) => !e.name.startsWith('.') && isDir(join(nm, e.name))).flatMap((e) => (e.name.startsWith('@') ? list(join(nm, e.name)).filter((s) => isDir(join(nm, e.name, s.name))).map((s) => `${e.name}/${s.name}`) : [e.name]));
  const hits = [];
  const scan = (name, pdir) => {
    if (!isDir(join(pdir, 'ios')) && !list(pdir).some((e) => e.name.endsWith('.podspec'))) return;
    const found = new Set();
    const files = (d) => list(d).flatMap((e) => (e.isDirectory() ? (SCAN_SKIP.has(e.name) ? [] : files(join(d, e.name))) : e.isFile() && /\.(m|mm|swift|h)$/.test(e.name) ? [join(d, e.name)] : []));
    for (const file of files(pdir)) {
      let text;
      try { if (statSync(file).size > 2e6) continue; text = read(file); } catch { continue; }
      if (!IOS_APIS.some(([re]) => re.test(text))) continue;
      // Block comments that start a line go (their line breaks kept), and so do ones that open and close on one line;
      // then // lines and import lines are skipped. Any other /* may sit inside a string ("image/*"), so it's left:
      // blanking from there would hide every name after it, a pass Apple then refuses.
      const code = text.replace(/(^|\n)([ \t]*)(\/\*[\s\S]*?(\*\/|$))/g, (m, nl, ws, c) => nl + ws + c.replace(/[^\n]/g, '')).replace(/\/\*[^\n]*?\*\//g, '');
      for (const line of code.split('\n')) {
        const t = line.trim();
        if (/^(\/\/|#import|#include|@import|import )/.test(t)) continue;
        for (const [re, keys] of IOS_APIS) {
          if (found.has(keys[0])) continue;
          const m = re.exec(t);
          if (m) { found.add(keys[0]); hits.push({ keys, pkg: name, file: relative(pdir, file).split('\\').join('/'), api: m[0].replace(/^\./, '') }); }
        }
      }
    }
  };
  const top = join(appDir, 'node_modules');
  for (const name of packagesIn(top)) {
    scan(name, join(top, name));
    const inner = join(top, name, 'node_modules');
    for (const sub of packagesIn(inner)) scan(sub, join(inner, sub));
  }
  return hits;
}
// The check itself: every key a listed package needs has a reason, each reason passes reasonProblem, and, with
// scan, every key the installed packages' iPhone code calls for has one too.
export function iosReasons(dir, pkg, app, { scan = false } = {}) {
  const problems = [];
  if (Array.isArray(app.platforms) && !app.platforms.includes('ios')) return problems;
  const ios = isMap(app.ios) ? app.ios : {};
  if (ios.infoPlist !== undefined && !isMap(ios.infoPlist)) { problems.push("app.json's ios.infoPlist isn't a set of settings the check can read; write it as { ... }."); return problems; }
  const plist = ios.infoPlist ?? {};
  const deps = new Set(DEP_FIELDS.flatMap((f) => (isMap(pkg[f]) ? Object.keys(pkg[f]) : [])));
  const name = typeof app.name === 'string' && app.name && !/^Starter\b/.test(app.name) ? app.name : 'The app';
  // Each library's options, from its entry in plugins ({} when it's listed bare or not at all).
  const options = {};
  for (const entry of Array.isArray(app.plugins) ? app.plugins : []) {
    const lib = pluginPackage(Array.isArray(entry) ? entry[0] : entry);
    if (Object.hasOwn(IOS_PERMISSIONS, lib ?? '')) options[lib] = { listed: true, o: Array.isArray(entry) && isMap(entry[1]) ? entry[1] : {} };
  }
  const reasons = new Map(); // key -> [{ text, where }]
  const add = (key, text, where) => { if (!reasons.has(key)) reasons.set(key, []); reasons.get(key).push({ text, where }); };
  for (const [key, text] of Object.entries(plist)) if (/^NS\w+UsageDescription$/.test(key)) add(key, text, 'app.json (expo.ios.infoPlist)');
  const temporary = plist.NSLocationTemporaryUsageDescriptionDictionary;
  for (const [k, text] of Object.entries(isMap(temporary) ? temporary : {})) {
    // expo-location's plugin, listed or just installed (Expo applies it either way), writes its own text over
    // ExpoLocationFullAccuracy, so there only its option counts.
    if (`NSLocationTemporaryUsageDescriptionDictionary.${k}` === FULL_ACCURACY && (options['expo-location'] || deps.has('expo-location'))) continue;
    add(`NSLocationTemporaryUsageDescriptionDictionary.${k}`, text, 'app.json (expo.ios.infoPlist)');
  }
  const turnedOff = new Map(); // key -> "the <lib> plugin's <option> is false, which removes it"
  const needs = new Map(); // key -> [lib]
  const canSet = new Map(); // key -> ['as "option" in the <lib> plugin's options']
  const canTurnOff = new Map(); // key -> { lib: '"option": false in the <lib> plugin's options' }
  const push = (map, key, v) => { if (!map.has(key)) map.set(key, []); if (!map.get(key).includes(v)) map.get(key).push(v); };
  for (const lib of Object.keys(IOS_PERMISSIONS)) {
    const { listed = false, o = {} } = options[lib] ?? {};
    if (!deps.has(lib) && !listed) continue;
    for (const [opt, keys] of Object.entries(IOS_PERMISSIONS[lib](o))) {
      for (const key of keys) {
        push(canSet, key, `as "${opt}" in the ${lib} plugin's options (app.json plugins)`);
        if (IOS_TURN_OFF[lib]?.includes(opt)) canTurnOff.set(key, { ...canTurnOff.get(key), [lib]: `"${opt}": false in the ${lib} plugin's options` });
        if (o[opt] === false) turnedOff.set(key, `the ${lib} plugin's ${opt} is false, which removes it`);
        else if (o[opt] !== undefined) add(key, o[opt], `app.json (the ${lib} plugin's ${opt})`);
        if (deps.has(lib) && o[opt] !== false && !IOS_OLD_KEYS.includes(key)) push(needs, key, lib);
      }
    }
  }
  const has = (keys) => keys.some((k) => reasons.has(k) && !turnedOff.has(k));
  const where = (key) => [...(key === FULL_ACCURACY ? [] : [`in app.json under expo.ios.infoPlist.${key}`]), ...(canSet.get(key) ?? [])].join(', or ');
  // Offered only when every package that needs it can turn it off.
  const orOff = (key, libs) => (libs.every((lib) => canTurnOff.get(key)?.[lib]) ? ` If the app never uses ${IOS_WHAT[key]}, turn it off instead with ${libs.map((lib) => canTurnOff.get(key)[lib]).join(' and ')}.` : '');
  for (const [key, libs] of needs) {
    if (has([key])) continue;
    problems.push(`${libs.join(' and ')} ${libs.length > 1 ? 'need' : 'needs'} an iPhone permission reason for ${key} (${IOS_WHAT[key] ?? 'its permission'}), and there is none${turnedOff.has(key) ? ` (${turnedOff.get(key)})` : ''}. Write one plain sentence on what the app uses ${IOS_WHAT[key] ?? 'it'} for, ${where(key)}. Apple refuses an upload without it, and a library's stock wording is usually refused in review.${orOff(key, libs)}`);
  }
  if (scan) {
    if (!existsSync(join(dir, 'node_modules'))) problems.push("The app's packages aren't installed (no node_modules), so the check can't look through their iPhone code for the permissions Apple's upload scan finds. Run npm ci (or npm install) in the app's folder, then run the check again.");
    // A package whose option left that permission's code out of the build (IOS_CODE_OFF) doesn't ask for it.
    const codeOff = (hit) => Object.entries(IOS_CODE_OFF[hit.pkg] ?? {}).some(([opt, key]) => key === hit.keys[0] && options[hit.pkg]?.o[opt] === false);
    const byKey = new Map();
    for (const hit of nativeApiHits(dir)) if (!codeOff(hit)) push(byKey, hit.keys.join(), hit);
    for (const hits of byKey.values()) {
      const keys = hits[0].keys;
      if (has(keys) || needs.has(keys[0])) continue; // a missing one a package needs is listed above already
      const found = hits.slice(0, 3).map((h) => `${h.pkg} (${h.api} in ${h.file})`).join(', ') + (hits.length > 3 ? ` and ${hits.length - 3} more` : '');
      const off = keys.map((k) => turnedOff.get(k)).find(Boolean);
      problems.push(`Apple's upload scan will find ${IOS_WHAT[keys[0]]} in the iPhone code of ${found}, so the app needs a reason for ${keys[0]}${keys[1] ? ` (or ${keys[1]})` : ''} even if it never uses ${IOS_WHAT[keys[0]]}${off ? `; ${off}` : ''}. Apple refused a build for this (ITMS-90683). Write one plain, true sentence ${where(keys[0])}: what the app uses ${IOS_WHAT[keys[0]]} for, or, if it never does, that it doesn't and that only a library inside it could.`);
    }
  }
  for (const [key, list] of reasons) {
    for (const { text, where: at } of list) {
      const why = typeof text === 'string' ? reasonProblem(text) : "isn't text";
      if (why) problems.push(`The iPhone reason for ${key} in ${at} ${why}. Apple wants one plain sentence on what the app uses ${IOS_WHAT[key] ?? 'it'} for, such as "${name} ${IOS_EXAMPLE[key] ?? 'uses this only for the feature that asks, and never shares it'}."`);
    }
  }
  return problems;
}
// Only the iPhone reasons, with the installed packages' code read (--ios-reasons): for the first test builds,
// before an app has its real name and screens, when ready mode's placeholder checks would still fail.
export function checkIosReasons(dir) {
  const files = ['package.json', 'app.json'].filter((f) => !existsSync(join(dir, f)));
  if (files.length) return files.map((f) => `${f} is missing.`);
  const pkg = readJson(join(dir, 'package.json'));
  const appJson = readJson(join(dir, 'app.json'));
  if (pkg.launchwright?.template === 'web-app') return [];
  return iosReasons(dir, pkg, isMap(appJson?.expo) ? appJson.expo : {}, { scan: true });
}
const IOS_EXAMPLE = {
  NSPhotoLibraryUsageDescription: 'opens your photos only when you pick one to add to your profile',
  NSPhotoLibraryAddUsageDescription: 'saves the pictures you make to your photos when you tap Save',
  NSCameraUsageDescription: 'uses the camera when you take a picture of a receipt',
  NSMicrophoneUsageDescription: 'uses the microphone to record the voice notes you add',
  NSLocationWhenInUseUsageDescription: 'uses your location to show shops near you',
  NSLocationAlwaysAndWhenInUseUsageDescription: 'uses your location in the background to log your runs',
  NSContactsUsageDescription: 'reads your contacts so you can pick who to invite',
  NSCalendarsUsageDescription: 'adds the classes you book to your calendar',
  NSCalendarsFullAccessUsageDescription: 'reads your calendar to find free times for a booking',
  NSCalendarsWriteOnlyAccessUsageDescription: 'adds the classes you book to your calendar',
  NSRemindersUsageDescription: 'adds a reminder for each task you set a date on',
  NSRemindersFullAccessUsageDescription: 'adds a reminder for each task you set a date on',
  NSFaceIDUsageDescription: 'uses Face ID to unlock your private notes',
  NSMotionUsageDescription: 'counts your steps to fill in your daily walk',
  [FULL_ACCURACY]: 'asks for your precise location only to find the exact pickup spot',
};
export function check(dir, { starter = false, ready = false, store = false } = {}) {
  if (store) ready = true;
  const problems = [];
  const bad = (msg) => problems.push(msg);
  const rel = (p) => relative(dir, p).split('\\').join('/');
  const need = (p) => { if (!existsSync(join(dir, p))) { bad(`${p} is missing.`); return false; } return true; };

  if (!need('package.json') || !need('app.json')) return problems;
  const pkg = readJson(join(dir, 'package.json'));
  const appJson = readJson(join(dir, 'app.json'));
  // Expo reads the whole file as the settings when "expo" is missing, so it must be there.
  if (!isMap(appJson?.expo)) bad('app.json needs its settings inside "expo": { ... }.');
  const app = isMap(appJson?.expo) ? appJson.expo : {};
  const kind = pkg.launchwright?.template;
  if (!['expo-app', 'web-app'].includes(kind)) bad('package.json needs "launchwright": { "template": "expo-app" or "web-app" }.');

  // Expo SDK
  const sdk = Number(/(\d+)/.exec(pkg.dependencies?.expo ?? '')?.[1]);
  if (!(sdk >= 56)) bad(`The Expo SDK must be 56 or later; package.json has expo "${pkg.dependencies?.expo}".`);

  // Scripts and packages
  for (const name of Object.keys(pkg.scripts ?? {})) {
    if (BLOCKED_SCRIPT.test(name)) bad(`The package script "${name}" looks like a deploy or release; the user does that, so it doesn't belong here.`);
    if (INSTALL_SCRIPTS.includes(name)) bad(`The package script "${name}" would run on install; none is allowed.`);
  }
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    if (isTracking(name)) bad(`The package "${name}" is analytics or tracking; nothing may be added that the README doesn't disclose.`);
  }
  // Every package comes from the npm registry by a plain version range or tag: no file:, link:, portal: or
  // workspace: package, no path or tarball, no git, github:, gitlab: or bitbucket: package, no owner/repo
  // shorthand, no web address and no npm: alias. npm runs such a package's own install scripts (a git one's
  // prepare too) inside Expo's build, which holds an Expo sign-in, and nothing here reads them. No workspaces,
  // overrides or resolutions (or pnpm's settings), which can swap any package for another. Ordinary registry
  // packages can still run their own install scripts; the kit's rule to add only reputable, well-used
  // libraries covers those.
  for (const field of DEP_FIELDS) {
    const deps = pkg[field];
    if (deps === undefined) continue;
    if (!isMap(deps)) { bad(`package.json's ${field} isn't a list of packages the check can read.`); continue; }
    for (const [name, spec] of Object.entries(deps)) {
      if (!registrySpec(spec)) bad(`The package "${name}" in ${field} comes from "${String(spec).slice(0, 60)}", not the npm registry; use a version from the registry, such as "^1.2.3".`);
    }
  }
  for (const key of ['workspaces', 'overrides', 'resolutions', 'pnpm']) if (pkg[key] !== undefined) bad(`package.json has "${key}", which can swap packages for others; the starter has none.`);

  // Native code (D-38). Expo applies config plugins after app.config.js, so a plugin could turn updates back
  // on in a store build, and each one runs on Expo's build machine. Only a package listed in package.json may
  // be one (a part of it, such as pkg/plugin, too), never a file of the app's own. app.config.js is one of
  // APP_CONFIGS exactly, which add no plugins, and no other app config file may take its place. No committed
  // native folders either.
  const custom = 'a custom native change needs its own reviewed piece, and changing this rule is a change to the kit';
  const listed = new Set(DEP_FIELDS.flatMap((f) => (isMap(pkg[f]) ? Object.keys(pkg[f]) : [])));
  if (app.plugins !== undefined && !Array.isArray(app.plugins)) bad(`app.json's plugins isn't a list the check can read; ${custom}.`);
  for (const entry of Array.isArray(app.plugins) ? app.plugins : []) {
    const ref = Array.isArray(entry) ? entry[0] : entry;
    const name = pluginPackage(ref);
    if (name === null) bad(`app.json has the plugin ${JSON.stringify(ref ?? null)?.slice(0, 60)}, which isn't a package listed in package.json. A plugin changes the app's native code and runs on Expo's build machine; ${custom}.`);
    else if (!listed.has(name)) bad(`app.json has the plugin "${ref}", but the package "${name}" isn't in package.json. Add it with \`npx expo install ${name}\`, then run the check again.`);
  }
  for (const f of ['app.config.ts', 'app.config.mjs', 'app.config.cjs', 'app.config.mts', 'app.config.cts', 'app.config.json']) {
    if (existsSync(join(dir, f))) bad(`${f} is there; Expo would read it instead of app.json or app.config.js. Keep the settings in app.json and app.config.js.`);
  }
  if (existsSync(join(dir, 'app.config.js'))) {
    if (/[^\x20-\x7E\n\t]/.test(read(join(dir, 'app.config.js')))) bad(`app.config.js holds a character other than plain printable text, a tab or a newline (a carriage return or a line separator can end a // comment line, so what follows runs); put it back as the starter has it.`);
    else if (!Object.values(APP_CONFIGS).map(squeeze).includes(squeeze(read(join(dir, 'app.config.js'))))) bad(`app.config.js isn't the starter's: it may only pass app.json through and turn updates off when ${STORE_VAR} is "1" (or add the Google Maps key in the app services skill's form), so a store build never checks for updates. Put it back as the starter has it, and keep the app's settings in app.json.`);
  }
  for (const f of NATIVE_DIRS) {
    if (existsSync(join(dir, f))) bad(`${f}/ is there. ${f === 'modules' ? 'It holds native code of the app\'s own, which runs in the build' : `Expo would build from it and skip its own step that makes it, so app.config.js could never turn updates off, and its build code runs on Expo's build machine. If a local build made it, delete it (.gitignore keeps it out of git)`}; ${custom}.`);
  }

  // eas.json
  // expo-updates in any of the four fields can end up installed, so any of them turns the update rules on.
  const updates = DEP_FIELDS.some((f) => isMap(pkg[f]) && pkg[f]['expo-updates'] !== undefined);
  if (kind === 'expo-app') {
    if (need('eas.json')) {
      const eas = readJson(join(dir, 'eas.json'));
      const { problems: easProblems, names, all: builds, view } = easProfiles(eas.build);
      for (const p of easProblems) bad(p);
      // Each rule run for the android build and the iOS build; a problem in only one says which.
      const forBoth = (name, rule) => {
        const [a, i] = ['android', 'ios'].map((pl) => { const v = view(name, pl); return v ? rule(v, pl) : []; });
        for (const m of new Set([...a, ...i])) bad(a.includes(m) && i.includes(m) ? m : `${m.replace(/\.$/, '')} (for ${a.includes(m) ? 'android' : 'ios'}).`);
      };
      for (const name of names) {
        const store = /^(production|release|store|prod)/i.test(name);
        if (store && name !== 'production') bad(`eas.json has a build profile "${name}", which looks like a store build; the one store build profile is "production", which the guard keeps for the user's release.`);
        forBoth(name, (v) => {
          const out = [];
          // A profile with no "environment" gets one Expo picks from its other settings, which can be production
          // (Expo's environment variables page, Nov 2, 2026), so each one names it.
          if (!v.environment) out.push(`The build profile "${name}" names no environment; Expo would pick one, which can be production. Set "environment": "${name === 'production' ? 'production' : 'preview'}".`);
          else if (name === 'production' && v.environment !== 'production') out.push('The "production" profile must use the production environment.');
          else if (name !== 'production' && v.environment === 'production') out.push(`The build profile "${name}" uses the production environment's keys; only the store build does.`);
          if (v.autoSubmit) out.push(`The build profile "${name}" sends to a store by itself; sending waits for the user's tap.`);
          // eas-json gives a profile with no distribution "store" (its schema's default), so a missing one is a store
          // build too, unless the build needs no credentials (Expo then signs nothing for a store).
          if (name !== 'production' && v.distribution === 'store') out.push(`The build profile "${name}" makes a store build; only "production" does.`);
          else if (name !== 'production' && v.distribution === undefined && v.withoutCredentials !== true) out.push(`The build profile "${name}" names no distribution, so Expo makes it a store build (its default is "store"); only "production" does. Set "distribution": "internal".`);
          if (name === 'production' && (v.distribution === 'internal' || v.buildType === 'apk' || v.simulator)) out.push('The "production" profile must make store versions: no internal distribution, apk or simulator.');
          // Update channels (D-38): quick test updates go to "preview", which only the test version listens on.
          if (name === 'production' && v.channel !== 'production') out.push(`The "production" profile must set "channel": "production"; store versions never listen on the test channel.`);
          else if (name !== 'production' && v.channel === 'production') out.push(`The build profile "${name}" listens on the "production" channel; only the store build does.`);
          else if (name === 'preview' && v.channel !== TEST_CHANNEL) out.push(`The "preview" profile must set "channel": "${TEST_CHANNEL}", the channel quick test updates go to.`);
          else if (!['preview', 'production'].includes(name) && v.channel === TEST_CHANNEL) out.push(`The build profile "${name}" listens on the "${TEST_CHANNEL}" channel; only the test version the user installs does.`);
          if (name === 'preview' && v.distribution !== 'internal') out.push('eas.json needs a "preview" profile with distribution "internal": the test version the user installs.');
          return out;
        });
      }
      for (const [name, profile] of Object.entries(eas.submit ?? {})) {
        if (name !== 'production') bad(`eas.json has a submit profile "${name}"; the only one is "production", used by the send-to-stores workflows after the user approves.`);
        const a = profile.android ?? {}, i = profile.ios ?? {};
        if (profile.android && a.track !== 'internal') bad(`The submit profile must set android.track to "internal", not "${a.track}": it uploads to Google's internal testing only, and the user moves a version on in Play Console.`);
        for (const k of ['serviceAccountKeyPath', 'ascApiKeyPath', 'ascApiKeyId', 'ascApiKeyIssuerId', 'appleId']) if (a[k] !== undefined || i[k] !== undefined) bad(`The submit profile names ${k}; keys and sign-ins stay on Expo, never in the repo.`);
        if (a.rollout !== undefined || (a.releaseStatus && !['draft', 'completed'].includes(a.releaseStatus))) bad('The submit profile sets a rollout; releasing to people is the user\'s step in Play Console.');
      }
      if (view('e2e-test', 'ios')?.simulator !== true || view('e2e-test', 'android')?.buildType !== 'apk') bad('eas.json needs an "e2e-test" profile with ios.simulator true and android.buildType "apk", for the phone-flow tests.');
      if (!builds.preview) bad('eas.json needs a "preview" profile with distribution "internal": the test version the user installs.');
      // The store build turns expo-updates off (D-38): LW_STORE_BUILD is "1" on "production" for both phones, and
      // set on no other profile (a profile that "production" only extends may hold it), so test versions keep their
      // quick updates. The env of each platform's build, merged the way Expo merges it (above).
      const storeBase = [];
      for (let n = builds.production?.extends, seen = []; typeof n === 'string' && !seen.includes(n); seen.push(n), n = builds[n]?.extends) storeBase.push(n);
      for (const name of names) {
        if (storeBase.includes(name)) continue;
        for (const platform of ['android', 'ios']) {
          const v = view(name, platform)?.env?.[STORE_VAR];
          if (name === 'production' && updates && v !== '1') { bad(`The "production" profile must set "env": { "${STORE_VAR}": "1" } (for ${platform} too), so store versions never check for updates.`); break; }
          if (name !== 'production' && v !== undefined) { bad(`The build profile "${name}" sets ${STORE_VAR}; only the store build does, and a test version with it gets no quick updates.`); break; }
        }
      }
    }
    // expo-updates (D-38): the runtime version follows the fingerprint, so an update reaches only a build with
    // the same native code, and the update address is Expo's for this app's own project. A runtime version
    // under android or ios takes the place of the top-level one for that phone, so neither may be set.
    for (const platform of ['android', 'ios']) {
      if (isMap(app[platform]) && app[platform].runtimeVersion !== undefined) bad(`app.json sets ${platform}.runtimeVersion, which takes the place of the fingerprint policy for that phone, so an older test version with other native code could take a quick update and crash. Keep the runtime version only at the top of app.json, as "runtimeVersion": { "policy": "fingerprint" }.`);
    }
    if (updates) {
      if (app.runtimeVersion?.policy !== 'fingerprint') bad('app.json needs "runtimeVersion": { "policy": "fingerprint" }, so a quick update reaches only a test version with the same native code.');
      const id = app.extra?.eas?.projectId;
      const url = app.updates?.url;
      if (url !== undefined && url !== `https://u.expo.dev/${id}`) bad(`app.json's updates.url must be https://u.expo.dev/ and the app's Expo project ID${id ? ` (https://u.expo.dev/${id})` : ', which goes in extra.eas.projectId first'}.`);
      if (ready && !url) bad(`app.json has no updates.url, so the test version could never take a quick update; set it to https://u.expo.dev/${id ?? '<the Expo project ID>'} when the project ID goes in.`);
      // Store versions never check (D-38): app.config.js turns updates off when LW_STORE_BUILD is "1", and keeps
      // everything else from app.json, which Claude edits. Its form, and that no other app config file takes its
      // place, is checked above for every app.
      if (!existsSync(join(dir, 'app.config.js'))) bad(`app.config.js is missing; it turns updates off in store versions (when ${STORE_VAR} is "1"), so they never check for updates.`);
    }
  } else if (kind === 'web-app') {
    if (existsSync(join(dir, 'eas.json'))) {
      const eas = readJson(join(dir, 'eas.json'));
      if (eas.submit) bad('eas.json has a "submit" section; a web app is never submitted.');
      if (eas.build?.production) bad('eas.json has a "production" build profile; a web app has no store build.');
      for (const p of easProfiles(eas.build).problems) bad(p);
    }
    if (!['single', 'static', 'server'].includes(app.web?.output)) bad('app.json needs web.output set to single, static or server (Expo Hosting needs it).');
  }

  // iPhone permission reasons (D-46): the listed packages' always; the installed packages' iPhone code in ready mode
  if (kind === 'expo-app') for (const p of iosReasons(dir, pkg, app, { scan: ready })) bad(p);

  // Workflows: in the plugin's template, workflows/; in an app, .eas/workflows, where the kit copies them
  const flowsDir = existsSync(join(dir, 'workflows')) ? 'workflows' : '.eas/workflows';
  const flows = walk(join(dir, flowsDir), (p) => /\.ya?ml$/.test(p));
  if (kind === 'expo-app' && !flows.length) bad(`${flowsDir}/ has no phone-flow workflow.`);
  for (const file of flows) {
    const text = read(file);
    // Only plain printable text, tabs and newlines: YAML also breaks lines at a carriage return, U+0085, U+2028
    // and U+2029, so one inside a # comment line could start a job the check never reads.
    const strange = /[^\x20-\x7E\n\t]/.exec(text);
    if (strange) { bad(`${rel(file)} holds a character other than plain printable text, a tab or a newline (U+${strange[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}); YAML can read it as a line break.`); continue; }
    // The workflow read as the strict part of YAML above; anything else is refused and nothing more is checked.
    const { tree, problem } = parseWorkflow(text);
    if (problem) { bad(`${rel(file)} ${problem}; write it as plain YAML blocks, the way the starter's workflows are written.`); continue; }
    if (tree === null) continue; // only comments: nothing runs
    if (!isMap(tree) || !isMap(tree.jobs)) { bad(`${rel(file)} has no block of jobs under jobs:; write it the way the starter's workflows are written.`); continue; }
    const extra = Object.keys(tree).filter((k) => !['name', 'on', 'jobs'].includes(k));
    if (extra.length) bad(`${rel(file)} has the top-level key "${extra[0]}"; a workflow here has only name, on and jobs.`);
    const { jobs, problems: jobProblems } = workflowJobs(tree);
    for (const p of jobProblems) bad(`${rel(file)}: ${p}; write each job as a block of plain keys.`);
    const code = text.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n'); // for command text in run: steps
    // The start: only on: push:, with branches and an if: whose markers say when it runs.
    const on = isMap(tree.on) ? tree.on : {};
    const push = isMap(on.push) ? on.push : {};
    const ifLine = str(push.if) ?? '';
    const markers = startMarkers(ifLine);
    const approvals = Object.keys(jobs).filter((id) => jobs[id].type === 'require-approval');
    const release = Object.values(jobs).some((j) => RELEASE_JOBS.includes(j.type) || (j.type === 'deploy' && j.prod));
    for (const [id, j] of Object.entries(jobs)) if (BLOCKED_JOBS.includes(j.type)) bad(`${rel(file)} has a "${j.type}" job ("${id}"), which reaches real users' phones; only the user does that.`);
    // A quick test update (D-38): only in a phone app's checkpoint workflow, only to the test channel, with
    // the preview environment's keys (an update job with no environment gets production's). Only the keys an
    // update job needs, each read from its own place.
    for (const [id, j] of Object.entries(jobs).filter(([, x]) => x.type === 'update')) {
      if (kind !== 'expo-app' || release || approvals.length) bad(`${rel(file)} has an update job ("${id}") outside a phone app's checkpoint workflow; quick updates go to test versions only, never to store versions.`);
      const stray = [...Object.keys(j.node).filter((k) => !JOB_FIELDS.includes(k)), ...Object.keys(j.params).filter((k) => !['channel', 'platform', 'branch'].includes(k)).map((k) => `params: ${k}`)];
      if (stray.length) bad(`${rel(file)}: the update job "${id}" has a key the check won't read ("${stray[0]}"); an update job has only name, needs, if, type, environment and params, and its params only channel and platform.`);
      if (j.channel !== TEST_CHANNEL || j.branch) bad(`${rel(file)}: the update job "${id}" must name channel: ${TEST_CHANNEL} and no branch, so it reaches only the test version, never the store version.`);
      if (j.platform !== 'android') bad(`${rel(file)}: the update job "${id}" must name platform: android; with none, the update goes to the iPhone too.`);
      if (j.env !== 'preview') bad(`${rel(file)}: the update job "${id}" must name environment: preview; one with none gets the production environment's keys.`);
    }
    // Jobs that name no environment get production's (Expo's workflow syntax page), and ${{ env.X }} reads one of
    // its values into a param or a name, so no expression here reads env.
    if (/\$\{\{(?:(?!\}\}).)*\benv\b/.test(code)) bad(`${rel(file)} reads an environment value in a \${{ }} expression; workflows here never read env, so no key can show.`);
    if (new RegExp(STORE_VAR).test(code)) bad(`${rel(file)} names ${STORE_VAR}; only eas.json's "production" profile sets it, so a workflow can't turn a store version's updates back on or a test version's off.`);
    if (/--prod\b|--production\b|--auto-submit\b/.test(code)) bad(`${rel(file)} runs a command that deploys to production or submits; use the workflow's own jobs, behind an approval.`);
    if (Object.values(jobs).some((j) => j.params.external_groups !== undefined || j.betaReview)) bad(`${rel(file)} sends to TestFlight's external testers; test versions go to the user's internal group only.`);
    // A deploy or fingerprint job with no environment gets the production environment's keys (Expo's workflow
    // environment page, Nov 10, 2026; pre-packaged jobs, Nov 29, 2026), so each one names it. The production
    // environment's keys only in a release workflow, and only in a job that waits for the approval.
    for (const [id, j] of Object.entries(jobs)) {
      // A job of its own shell steps, or hooks on a built-in job, runs commands with the project's Expo token
      // (Expo's workflow syntax page), which no rule here can read; the kit's workflows use only Expo's own jobs.
      if (j.node.steps !== undefined || j.node.hooks !== undefined || j.node.type === undefined) bad(`${rel(file)}: the job "${id}" ${j.node.type === undefined ? 'has no type' : 'runs shell steps or hooks'}; workflows here use only Expo's own job types, whose every setting the check can read.`);
      else if (j.type && !JOB_TYPES.includes(j.type)) bad(`${rel(file)}: the job "${id}" is a "${j.type}" job; workflows here use only ${JOB_TYPES.filter((t) => !BLOCKED_JOBS.includes(t)).join(', ')}.`);
      // A job holds only these keys: env, defaults, outputs and the rest can change what a build runs or set a
      // variable such as LW_STORE_BUILD inside it (Expo's workflow syntax page), and the check doesn't read them.
      const extra = Object.keys(j.node).filter((k) => !JOB_FIELDS.includes(k));
      if (extra.length) bad(`${rel(file)}: the job "${id}" sets ${extra.join(', ')}; a job here holds only ${JOB_FIELDS.join(', ')}.`);
      // A submit or TestFlight job sends only the build its own workflow made, after waiting for it: a build named
      // by ID could be any build, such as a test version that checks for updates.
      if (RELEASE_JOBS.includes(j.type)) {
        const from = /^\$\{\{ needs\.([A-Za-z0-9_-]+)\.outputs\.build_id \}\}$/.exec(str(j.params.build_id) ?? '');
        if (j.params.asc_build_id !== undefined || !from || !j.needs.includes(from[1]) || !['build', 'get-build'].includes(jobs[from[1]]?.type)) bad(`${rel(file)}: the ${j.type} job "${id}" must send the build this workflow makes: build_id: \${{ needs.<its build job>.outputs.build_id }}, with that job under needs.`);
      }
      if (['deploy', 'fingerprint'].includes(j.type) && !j.envSet) bad(`${rel(file)}: the ${j.type} job "${id}" names no environment, so Expo gives it the production environment's keys; set environment: preview (or production only after the approval).`);
      else if (j.envSet && !['preview', 'development', 'production'].includes(j.env)) bad(`${rel(file)}: the job "${id}" names the environment "${j.env}"; use preview, development or production.`);
      if (j.env === 'production' && !(release && j.needs.some((n) => approvals.includes(n)))) bad(`${rel(file)} uses the production environment's keys outside a job that waits for the user's approval ("${id}").`);
      if (j.type === 'build' && j.profile === 'production' && !release) bad(`${rel(file)}: the job "${id}" builds the store profile in a workflow that sends nothing; checkpoints build "preview" or "e2e-test".`);
      else if (j.type === 'build' && !release && !word(j.profile)) bad(`${rel(file)}: the job "${id}" names its build profile in a way the check can't read plainly; write the profile's name, "preview" or "e2e-test", as a plain word.`);
    }
    if (on.schedule !== undefined) bad(`${rel(file)} runs on a schedule; nothing here runs by itself in the background.`);
    else if (Object.keys(on).some((k) => k !== 'push') || !isMap(on.push)) bad(`${rel(file)} starts on something other than a push with its marker; nothing else may start a workflow here.`);
    const pushKeys = Object.keys(push).filter((k) => !['branches', 'if'].includes(k));
    if (pushKeys.length) bad(`${rel(file)}: its push trigger names "${pushKeys[0]}"; it names only branches and if.`);
    const marker = markers[0];
    if (release) {
      // A release builds only the store profile: another profile with no distribution is a store build too, but
      // without LW_STORE_BUILD, so its store version would check for updates.
      for (const [id, j] of Object.entries(jobs)) if (['build', 'get-build'].includes(j.type) && j.profile !== 'production') bad(`${rel(file)}: the job "${id}" builds for the stores from ${j.profile ? `the profile "${j.profile}"` : 'no named profile'}; a release builds only "production".`);
      if (!approvals.length) bad(`${rel(file)} submits or deploys to production without a require-approval job; the user's tap on Expo's site must come first.`);
      for (const [id, j] of Object.entries(jobs)) {
        if ((RELEASE_JOBS.includes(j.type) || (j.type === 'deploy' && j.prod)) && !j.needs.some((n) => approvals.includes(n))) bad(`${rel(file)}: the job "${id}" doesn't wait for the approval job; list it under needs.`);
      }
      if (!markers.some((m) => (MARKERS[kind] ?? []).includes(m)) || markers.includes('[checkpoint]') || /\|\|/.test(ifLine)) bad(`${rel(file)} must run only for a push whose message says ${(MARKERS[kind] ?? []).join(' or ')}.`);
    } else {
      if (Object.values(jobs).some((j) => ['build', 'maestro', 'deploy', 'update', 'fingerprint', 'get-build'].includes(j.type)) && (!markers.includes('[checkpoint]') || /\|\|/.test(ifLine))) bad(`${rel(file)} starts builds on every push; it should run only when the commit message says [checkpoint], to protect the free plan's builds.`);
      if (approvals.length) bad(`${rel(file)} waits for an approval but sends nothing; a checkpoint workflow runs without one.`);
    }
    const branches = Array.isArray(push.branches) ? push.branches : [push.branches];
    if (marker && !(branches.length === 1 && branches[0] === 'main')) bad(`${rel(file)} must run only for pushes to the working branch, main.`);
    for (const j of Object.values(jobs)) {
      const paths = j.params.flow_path === undefined ? [] : Array.isArray(j.params.flow_path) ? j.params.flow_path : [j.params.flow_path];
      for (const f of paths) if (typeof f !== 'string' || !existsSync(join(dir, f))) bad(`${rel(file)} names the flow ${f}, which doesn't exist.`);
    }
  }

  // The theme
  if (need('src/theme/tokens.json')) {
    const t = readJson(join(dir, 'src/theme/tokens.json'));
    for (const n of COLOR_NAMES) if (!/^#[0-9a-f]{6}$/i.test(t.colors?.[n] ?? '')) bad(`The theme has no # colour for "${n}".`);
    for (const [fg, bg, what] of PAIRS) {
      if (!t.colors?.[fg] || !t.colors?.[bg]) continue;
      const r = contrast(t.colors[fg], t.colors[bg]);
      if (r < MIN_CONTRAST) bad(`Too faint: ${what}, ${fg} on ${bg} is ${r.toFixed(2)} to 1.`);
    }
    if (!(t.tapTarget >= 44)) bad('The tap target must be at least 44.');
    for (const [k, v] of Object.entries(t.type ?? {})) if (!(v.size >= 13)) bad(`The "${k}" text is under 13.`);
  }

  // Sources
  const sources = walk(join(dir, 'src'), (p) => /\.(tsx?|jsx?)$/.test(p));
  const sourceText = sources.map(read).join('\n');
  for (const file of sources) {
    if (/\/src\/theme\//.test(`/${rel(file)}`)) continue;
    const hit = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b(?![0-9a-zA-Z])|\b(rgba?|hsla?)\(/.exec(read(file));
    if (hit) bad(`${rel(file)} holds the colour ${hit[0]}; colours come from the theme (src/theme).`);
  }
  if (/lorem ipsum/i.test(sourceText)) bad('The sources hold "lorem ipsum"; every screen needs real words.');

  // The test versions' Feedback button (D-50): off in every store version, by the update channel.
  if (kind === 'expo-app') {
    const gate = join(dir, 'src/feedback/gate.ts');
    const layer = join(dir, 'src/feedback/FeedbackLayer.tsx');
    if (existsSync(gate) && squeeze(read(gate)) !== squeeze(FEEDBACK_GATE)) bad('src/feedback/gate.ts isn\'t the starter\'s: the Feedback button may show only on the "preview" update channel, which only the Android test version listens on, so it never shows in a store version. Put it back as the starter has it.');
    if (existsSync(layer) && !squeeze(read(layer)).includes(squeeze(FEEDBACK_OFF))) bad(`src/feedback/FeedbackLayer.tsx must start its drawing with "${FEEDBACK_OFF}", so the Feedback button never shows in a store version.`);
    if (existsSync(layer) && !existsSync(gate)) bad('src/feedback/FeedbackLayer.tsx is there without src/feedback/gate.ts, its switch; put the starter\'s gate.ts back.');
  }

  // Phone-flow tests agree with the app
  const ids = [app.ios?.bundleIdentifier, app.android?.package].filter(Boolean);
  const flowFiles = [
    ...walk(join(dir, '.maestro'), (p) => /\.ya?ml$/.test(p)),
    ...walk(join(dir, 'flows'), (p) => /\.spec\.ts$/.test(p)),
  ];
  if (!flowFiles.length) bad('There are no phone-flow tests (.maestro/ for a phone app, flows/ for a web app).');
  const screenText = `${sourceText}\n${read(join(dir, 'app.json'))}`;
  for (const file of flowFiles) {
    const text = read(file);
    if (file.endsWith('.yml')) {
      const id = /^appId:\s*(\S+)/m.exec(text)?.[1];
      if (!id) bad(`${rel(file)} has no appId.`);
      else if (ids.length && !ids.every((x) => x === id)) bad(`${rel(file)} has appId ${id}, but app.json has ${ids.join(' and ')}.`);
    }
    // The text a flow looks for, in ' or " quotes: Maestro's assertVisible and tapOn; Playwright's getByText,
    // getByLabel, getByPlaceholder, getByTitle and getByAltText, getByRole's name, and toHaveText or
    // toContainText. A /pattern/ isn't checked. So a flow that silently stops matching the app is caught (D-71).
    const quoted = [
      ...text.matchAll(/(?:assertVisible|tapOn):\s*(['"])(.+?)\1/g),
      ...text.matchAll(/(?:getBy(?:Text|Label|Placeholder|Title|AltText)|getByRole\([^)]*?name:|to(?:Have|Contain)Text)\s*\(?\s*(['"])(.+?)\1/g),
    ].map((m) => m[2]);
    for (const q of quoted) {
      const literal = q.replace(/\.\*|\^|\$/g, '');
      if (literal && !screenText.includes(literal)) bad(`${rel(file)} looks for "${literal}", which no screen shows.`);
    }
  }

  // The untouched starter
  if (starter) {
    if (/\bfetch\s*\(|XMLHttpRequest|axios|https?:\/\//.test(sourceText.replace(/\/\/[^\n]*/g, ''))) bad('The starter makes a network call or names a web address; the README says it makes none.');
    if (!/^Starter/.test(readJson(join(dir, 'src/theme/tokens.json')).style ?? '')) bad('The starter\'s theme has been changed; the plugin\'s template keeps the neutral starter theme.');
  }

  // Ready for a test version
  if (ready) {
    if (/^Starter\b/.test(app.name ?? '') || /^starter-/.test(app.slug ?? '')) bad('app.json still has the starter name or slug.');
    if (ids.some((x) => x.startsWith('com.example.'))) bad(`The app identifier is still ${ids.find((x) => x.startsWith('com.example.'))}; set the real one (the user's choice) in app.json and .maestro.`);
    for (const t of PLACEHOLDER_TEXT) if (sourceText.includes(t)) bad(`A starter screen is still there ("${t}"); replace it with the app's own screen.`);
    if (/^Starter/.test(readJson(join(dir, 'src/theme/tokens.json')).style ?? '')) bad('The theme is still the starter\'s; run npm run design.');
    const icons = kind === 'web-app' ? [app.web?.favicon] : [app.icon, app.android?.adaptiveIcon?.foregroundImage, app.web?.favicon];
    for (const f of icons) if (!f || !existsSync(join(dir, f))) bad(`An icon is missing${f ? `: ${f}` : ''}; run npm run icons.`);
    // Contact us (D-51): the store versions' way to reach the app's maker, by email.
    const email = app.extra?.supportEmail;
    if (typeof email !== 'string' || !/^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[A-Za-z]{2,}$/.test(email)) bad('app.json has no support address: set expo.extra.supportEmail to the email people write to from Contact us (the user\'s choice, in project/decisions.md).');
    else if (STAND_IN_EMAIL.test(email)) bad(`app.json's support address is still the starter's stand-in (${email}); set expo.extra.supportEmail to the user's choice, in project/decisions.md.`);
    const contact = sources.filter((f) => !/\/components\/ContactUs\.[jt]sx?$/.test(f.split('\\').join('/')) && /<ContactUs\b/.test(read(f)));
    if (!contact.length) bad('No screen has Contact us: put <ContactUs /> (src/components/ContactUs.tsx) in the app\'s settings or More screen. Store versions must have it.');
  }

  // Ready for a store send (D-71)
  if (store) problems.push(...storeItems(dir, { pkg, app, phone: kind === 'expo-app', sourceText }));
  return problems;
}

// The store items (D-71), from the privacy policy's address to the public key names: what the stores check at
// review that the files can show. check() runs them with --store; the kit's check-store.mjs runs them alone for
// an app the user already had, which the rest of this check (made for the starters) doesn't fit. phone: the app
// is on iPhone or Android. sourceText: the app's own source files, joined.
export function storeItems(dir, { pkg = {}, app = {}, phone = false, sourceText = '' } = {}) {
  const problems = [];
  const bad = (msg) => problems.push(msg);
  const url = app.extra?.privacyPolicyUrl;
  if (typeof url !== 'string' || !/^https:\/\/[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(\/\S*)?$/.test(url)) bad('app.json has no privacy policy address: set expo.extra.privacyPolicyUrl to the policy\'s live https address, the production address with /privacy on the end (the launch-prep skill, section 2c).');
  else if (/^https:\/\/([^/]*\.)?example\.(com|org|net)(\/|$)/i.test(url)) bad(`app.json's privacy policy address is a stand-in (${url}); set expo.extra.privacyPolicyUrl to the policy's live address.`);
  if (!/privacyPolicyUrl/.test(sourceText)) bad('No screen opens the privacy policy: a settings item reads expo.extra.privacyPolicyUrl and opens it (Apple wants the policy linked inside the app).');
  if (!/Privacy policy/.test(sourceText)) bad('No screen shows the words "Privacy policy": the settings item that opens it is named that.');
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const signIn = SIGN_IN_PACKAGES.filter((n) => Object.hasOwn(deps, n));
  if (signIn.length && !/Delete my account/.test(sourceText)) bad(`The app has sign-in (${signIn.join(', ')}), but no screen has "Delete my account": both stores need a way to delete the account inside the app.`);
  if (phone) {
    if (!/^\d+\.\d+\.\d+$/.test(app.version ?? '')) bad(`app.json's version "${app.version ?? ''}" isn't like 1.2.0: the stores show it to people.`);
    const eas = existsSync(join(dir, 'eas.json')) ? readJson(join(dir, 'eas.json')) : null;
    if (eas?.cli?.appVersionSource !== 'remote') bad('eas.json must keep "appVersionSource": "remote" under cli, so Expo numbers each store build and none is turned away for a number used before.');
    if (eas?.build?.production?.autoIncrement !== true) bad('eas.json\'s production build must keep "autoIncrement": true, so each store build gets a new build number.');
    if (eas?.cli?.appVersionSource === 'remote') {
      if (app.ios?.buildNumber !== undefined) bad('app.json sets ios.buildNumber by hand, but Expo keeps the build numbers here (appVersionSource remote): take it out.');
      if (app.android?.versionCode !== undefined) bad('app.json sets android.versionCode by hand, but Expo keeps the build numbers here (appVersionSource remote): take it out.');
    }
  }
  const envFiles = readdirSync(dir).filter((n) => /^\.env/.test(n)).map((n) => join(dir, n)).filter((p) => statSync(p).isFile());
  const named = new Set([sourceText, read(join(dir, 'app.json')), ...envFiles.map(read)].flatMap((t) => t.match(SECRET_PUBLIC_NAME) ?? []));
  for (const n of named) bad(`${n} is a public key name (EXPO_PUBLIC_), so its value is put in the app for anyone to read, yet its name says it's a secret: a secret stays on the server (the keys skill).`);
  return problems;
}

function main(argv) {
  const args = argv.slice(2);
  const i = args.indexOf('--dir');
  const dir = resolve(i >= 0 ? args[i + 1] : join(HERE, '..'));
  const known = ['--starter', '--ready', '--store', '--ios-reasons', '--dir'];
  const stray = args.filter((a, k) => a.startsWith('--') && !known.includes(a) && !(k > 0 && args[k - 1] === '--dir'));
  const iosOnly = args.includes('--ios-reasons');
  if (stray.length || (i >= 0 && !args[i + 1]) || (iosOnly && (args.includes('--starter') || args.includes('--ready') || args.includes('--store')))) { console.error(`Usage: node scripts/check-starter.mjs [--starter] [--ready | --store] [--dir <folder>]\n       node scripts/check-starter.mjs --ios-reasons [--dir <folder>]`); return 2; }
  const problems = iosOnly ? checkIosReasons(dir) : check(dir, { starter: args.includes('--starter'), ready: args.includes('--ready'), store: args.includes('--store') });
  if (problems.length) {
    console.error(`${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  console.log(iosOnly ? 'iPhone permission reasons: all good.' : args.includes('--store') ? 'Store check: all good.' : 'Starter check: all good.');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv);
