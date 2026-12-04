#!/usr/bin/env node
// Decides whether finished work on an app's working branch may go into main by itself (spec section
// 3, "Automatic merges"). The kit copies this file to launchwright/scripts/ in a project; the app's
// GitHub workflow, .github/workflows/launchwright-auto-merge.yml, runs main's copy of it (never the
// branch's), so a branch can't change the rules it is judged by.
//
//   node launchwright/scripts/merge-gate.mjs --base origin/main --head <commit> --branch <name> [--repo <dir>]
//
// It goes ahead only when all of these hold, read from main, not from the branch:
// - launchwright/kit.json says merges "automatic" (the user's answer at setup), in an app, not the home;
// - the branch is the working branch in launchwright/guard/guard.json, and that isn't main;
// - the branch isn't a kit update (kit/<name>): those always wait for the user's tap;
// - the newest commit says [reviewed], which the coordinator adds only after the reviewer passed
//   everything on the branch;
// - the change touches none of the protected paths (PROTECTED below, plus the guard's protectedPaths
//   and approvedText): what runs on GitHub or Expo, the kit and the guard, the app's Expo and store
//   settings, a host's deploy settings, and text the user approved. Those wait for the user's tap.
// The type check and tests run after this, in the workflow; the merge waits for them too.
//
// It prints its answer, writes go=true|false and app_path to GITHUB_OUTPUT and a plain-words line to
// GITHUB_STEP_SUMMARY when they're set, and exits 0 either way. Exit code 2: a usage mistake; 1: git
// couldn't read the change. Plain Node 20+, no packages.

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MARKER = '[reviewed]';
// Changes that never go in by themselves. Matched against each changed path, in any case.
export const PROTECTED = [
  { re: /^\.github\//i, what: "GitHub's workflows (.github/)" },
  { re: /^launchwright\//i, what: "the kit and the guard (launchwright/)" },
  { re: /^\.claude\//i, what: "the coding agent's settings (.claude/)" },
  { re: /(^|\/)(AGENTS|CLAUDE|CLAUDE\.local)\.md$/i, what: 'the rules every agent follows (AGENTS.md, CLAUDE.md)' },
  { re: /(^|\/)\.mcp\.json$/i, what: 'the tools agents may use (.mcp.json)' },
  { re: /(^|\/)\.husky\//i, what: "git's hooks (.husky/)" },
  { re: /(^|\/)\.eas\//i, what: "Expo's workflows (.eas/)" },
  { re: /(^|\/)eas\.json$/i, what: "Expo's build and store settings (eas.json)" },
  { re: /(^|\/)app\.json$|(^|\/)app\.config\.[^/]+$/i, what: "the app's settings (app.json or app.config)" },
  { re: /(^|\/)(vercel\.json|netlify\.toml)$/i, what: "the host's deploy settings" },
];
const APP_PATH = /^(?!-)(?!\/)(?!.*(^|\/)\.\.(\/|$))[A-Za-z0-9._/-]{1,200}$/;

const norm = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

// The user's own protected and approved places from the guard's settings, as path prefixes.
function ownPlaces(guard) {
  const list = [...(guard?.protectedPaths ?? []), ...(guard?.approvedText ?? [])].filter((p) => typeof p === 'string' && norm(p));
  return list.map((p) => norm(p).toLowerCase());
}

export function protectedChanges(changed, guard = {}) {
  const own = ownPlaces(guard);
  const out = [];
  for (const path of changed.map(norm)) {
    const hit = PROTECTED.find((p) => p.re.test(path));
    if (hit) { out.push({ path, what: hit.what }); continue; }
    const lower = path.toLowerCase();
    if (own.some((p) => lower === p || lower.startsWith(`${p}/`))) out.push({ path, what: 'a place the guard keeps for the user (guard.json)' });
  }
  return out;
}

// The decision, from what main says and what the branch changed. Pure, for the test.
export function decide({ kit, guard, branch, message, changed }) {
  const stop = (why) => ({ go: false, why });
  if (!kit) return stop("Launchwright isn't on the app's main version yet, so this change waits for your Merge tap on GitHub.");
  if (kit.type === 'home' || !['expo', 'web', 'existing'].includes(kit.type)) return stop('This is the home project, not an app: nothing goes in by itself here.');
  if (kit.merges === 'self') return stop('You chose to tap Merge yourself, so this change waits for your tap on GitHub.');
  if (kit.merges !== 'automatic') return stop("You haven't chosen yet whether changes go in by themselves, so this one waits for your tap on GitHub. Claude asks you the next time it matters.");
  if (/^kit\//i.test(branch)) return stop('Kit updates always wait for your Merge tap on GitHub.');
  const working = guard?.workingBranch;
  if (!working || working === 'main') return stop("This project has no working branch of its own, so there's nothing to merge.");
  if (branch !== working) return stop(`Only the working branch (${working}) goes in by itself, not ${branch}.`);
  if (!String(message ?? '').includes(MARKER)) return stop("Claude's reviewer hasn't passed the newest change yet, so nothing goes in until it does.");
  if (!changed.length) return stop('Nothing new to put in: main already has all of it.');
  const hits = protectedChanges(changed, guard);
  if (hits.length) {
    const kinds = [...new Set(hits.map((h) => h.what))];
    return { ...stop(`This change touches ${kinds.join('; ')}, which never goes in by itself, so it waits for your Merge tap on GitHub.`), files: hits.map((h) => h.path) };
  }
  const appPath = kit.appPath == null ? '.' : norm(kit.appPath) || '.';
  if (!APP_PATH.test(appPath)) return stop("The app's folder in the kit's settings isn't a folder inside this repo, so nothing goes in by itself.");
  return { go: true, appPath, why: 'Reviewed, and nothing protected changed: the type check and tests run next, and it goes in only if they pass.' };
}

const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
const jsonAt = (repo, ref, path) => {
  let text;
  try { text = git(repo, 'show', `${ref}:${path}`); } catch { return null; }
  try { return JSON.parse(text); } catch { return null; }
};

// What main says, and what the branch changed since it last split from main.
export function gather(repo, { base, head }) {
  const kit = jsonAt(repo, base, 'launchwright/kit.json');
  const guard = jsonAt(repo, base, 'launchwright/guard/guard.json') ?? {};
  const message = git(repo, 'log', '-1', '--format=%B', head);
  const changed = git(repo, 'diff', '--name-only', '--no-renames', '-z', `${base}...${head}`).split('\0').filter(Boolean);
  return { kit, guard, message, changed };
}

class Usage extends Error {}

function parseArgs(argv) {
  const opts = { repo: '.' };
  const names = { '--base': 'base', '--head': 'head', '--branch': 'branch', '--repo': 'repo' };
  for (let i = 0; i < argv.length; i++) {
    const key = names[argv[i]];
    if (!key || argv[i + 1] == null) throw new Usage(`don't know ${argv[i]}`);
    opts[key] = argv[++i];
  }
  for (const k of ['base', 'head', 'branch']) if (!opts[k]) throw new Usage('usage: node merge-gate.mjs --base origin/main --head <commit> --branch <name> [--repo <dir>]');
  if (opts.base.startsWith('-') || opts.head.startsWith('-')) throw new Usage('--base and --head are git names, not options');
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  let facts;
  try { facts = gather(resolve(opts.repo), opts); } catch (e) {
    console.error(`Merge gate: git couldn't read the change (${String(e.stderr || e.message).trim().split('\n')[0]}).`);
    process.exit(1);
  }
  const result = decide({ ...facts, branch: opts.branch });
  console.log(JSON.stringify(result));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `go=${result.go}\napp_path=${result.go ? result.appPath : ''}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const files = result.files?.length ? `\n\nFiles that wait for you:\n${result.files.slice(0, 20).map((f) => `- ${f}`).join('\n')}\n` : '\n';
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${result.why}${files}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) {
    if (e instanceof Usage) { console.error(`Merge gate: ${e.message}`); process.exit(2); }
    throw e;
  }
}
