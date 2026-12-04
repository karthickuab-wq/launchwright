#!/usr/bin/env node
// Launchwright's status recorder for a user's project. It's the only way a project's status
// changes: Claude runs it, and never edits status/ by hand. Each command writes one small file
// under status/ (so parallel threads never touch the same file), commits only that file, and
// pushes it to the branch this copy is on, pulling newer commits first if the push is turned away.
// Where the guard's settings give no working branch (only the user pushes), it commits and doesn't push.
// The status page (render-status.mjs) is built from these files.
//
// It works in any repo that has the kit (launchwright/kit.json, found from the current folder
// upwards); --root <folder> names the project instead. In a repo without the kit it does nothing.
// The plan comes from project/plan.json; `rebaseline` fixes a baseline in status/baseline.json,
// and from then on the page measures against it.
//
// Generalized from the Launchwright build's own buildkit/status.mjs.
// Plain Node 20+, no packages. Run `node status.mjs help` for the commands.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const HELP = `Usage: node status.mjs <command> [options]
Options for every command: --root <project folder>, --no-push (write without committing).

  start <piece> --title "<what>" [--phase <id>] [--model "<model, effort>"]   a piece begins
  finish <piece> --summary "<what was done, plain words>"                    a piece is done
  fail <piece> --summary "<what went wrong>"                                 a piece failed
  block <piece> --summary "<what it waits for>"                              a piece can't go on
  ask <id> --level <blocking|do-by|fyi> --text "<the question or task>"       something waits on the user
        [--do-by YYYY-MM-DD] [--holding "<what it holds up>"] [--no-alert]   (blocking and do-by also alert the phone, where phone alerts are set up)
        [--needed <start|end>:<phase id>]                                    when it's needed: the start or end of a phase
  answered <id> [--note "<the answer, in the user's words>"]                 the user answered
  phase <id>                                                                 a phase of the plan begins (the open one ends)
  mode <running|waiting|paused|done> [--note "<why>"]                         what the build is doing overall
  task-done <task id>                                                        one of the user's planned tasks is done
  rebaseline <plan.json>                                                     a new baseline (only at a stop, with the user's OK)
  page-link <https link>                                                     where the published status page opens (phone alerts, where set up, link to it)
  later "<idea>" --from <who> [--state <state>]                              an idea for after version 1, on the Later list (who: you, reviewer, design-review, rules-check, plan or market-check;
                                                                             state: waiting, the default, building, built or dropped; building only once version 1 is out, one at a time; not waiting, dropped or built while a piece of it runs)
  v1-passed <C<n>, the last checkpoint> --note "<what was sent>"            version 1 is out: its first store version was sent (the user's Approve tap done) or the site is live;
                                                                             the last checkpoint must be answered first. Recorded once: a later send changes nothing
  v1-passed --already-live --note "<launched before this rule|existing app>" an app already live or in use when its first new feature starts, with no version 1 record: no checkpoint needed
  send-check                                                                 before a store or web send: refuses while an idea is being built, a Later piece is running, or one with no idea record is unfinished; nothing written
  builds --ios <n> --android <n> --from <expo|usage-page> [--plan <free|paid>]  this month's Expo builds on the whole Expo account, as read (failed and cancelled builds included)
  builds --add <ios|android|both>                                            one more build started on Expo (after a push that starts one), added to this month's count
  build-check [--ios <n>] [--android <n>]                                    before a push that starts Expo builds: refuses when this month's count isn't read yet, or the free builds left are too few; nothing written
  milestone idea --at <ISO time or YYYY-MM-DD>                               when the idea first came in (its source.md's Started line), recorded once when the app gets its home;
                                                                             the status page measures the time from it to the first test version on the phone
  show                                                                       a short summary, nothing written`;

export const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,40}$/;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const LEVELS = ['blocking', 'do-by', 'fyi'];
export const MODES = ['running', 'waiting', 'paused', 'done'];
// The Later list (the build plan's "Version 1 first" rule): who suggested each idea, in the words the
// status page shows, and where each one is. An idea is built only after version 1 is out, one at a time.
export const LATER_FROM = { you: 'you', reviewer: 'a reviewer', 'design-review': 'the design review', 'rules-check': 'the rules check', plan: 'the plan', 'market-check': 'the market check' };
export const LATER_STATES = ['waiting', 'building', 'built', 'dropped'];
// The revert piece that sets an idea aside, and the one that brings it back, with their retries (.fixN).
export const ASIDE = /^aside\.\d+(\.fix\d+)*$/;
export const UNASIDE = /^unaside\.\d+(\.fix\d+)*$/;

export class StatusError extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}
// Whether a value is a link that starts with https:// (a page's own link; nothing is fetched here).
const startsHttps = (v) => typeof v === 'string' && v.startsWith('https://');
const stop = (msg, code = 2) => {
  throw new StatusError(msg, code);
};

export const readJson = (file, fallback = null) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};
export const writeJson = (file, value) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
};
export const readDir = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => readJson(join(dir, f)))
        .filter(Boolean)
    : [];

// The project's root: the folder holding launchwright/kit.json, from `from` upwards. Null outside a project.
export function findRoot(from = process.cwd()) {
  let dir = resolve(from);
  for (;;) {
    if (existsSync(join(dir, 'launchwright', 'kit.json'))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

// Everything the page and the alerts need to know about a project, read from its files.
export function loadProject(root) {
  const kit = readJson(join(root, 'launchwright', 'kit.json'), {}) || {};
  const baseline = readJson(join(root, 'status', 'baseline.json'));
  const plan = normalizePlan(baseline || readJson(join(root, 'project', 'plan.json'), {}));
  const timeZone = [kit.timezone, kit.timeZone, plan.timezone].find((z) => typeof z === 'string' && validZone(z)) || 'UTC';
  const name = [plan.project, plan.name, kit.name, kit.project].find((n) => typeof n === 'string' && n.trim()) || 'Your app';
  const link = readJson(join(root, 'status', 'page-link.json'), {})?.url;
  return { root, kit, plan, hasBaseline: !!baseline, timeZone, name: name.trim(), pageLink: startsHttps(link) ? link : null };
}
// The plan's dates, from either shape: the kit's project/plan.json keeps them under "baseline"
// ({ baseline: { finish, phases } }); a flat plan has { live, phases }. Each phase is
// { id, name, start, end } and each of the user's tasks { id, text, doBy, minutes, neededFor, needed, closedBy },
// where closedBy names the question whose answer also does the task, and needed ({ phase, at: start or end })
// is the moment the build needs it, so the page can move its day with the build.
export function normalizePlan(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const b = p.baseline && typeof p.baseline === 'object' ? p.baseline : {};
  const phases = Array.isArray(p.phases) ? p.phases : Array.isArray(b.phases) ? b.phases : [];
  const live = [p.live, b.finish].find((d) => typeof d === 'string' && DATE.test(d)) || null;
  return { ...p, live, phases, userTasks: Array.isArray(p.userTasks) ? p.userTasks : [] };
}

// The same idea however it's spaced or capitalised, for matching a record to the plan's list.
const ideaKey = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').replace(/[\s.!?]+$/, '').trim();
const slug = (s) => ideaKey(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '') || 'idea';

// Whether version 1 is out: the v1-passed record (null until then). Version 1 passes when its first store
// version is sent (the user's Approve tap done) or its site is live, after its last checkpoint passed
// cleanly; an app that was live or in use before this rule gets the record marked alreadyLive.
export function v1Status(root) {
  const v = readJson(join(root, 'status', 'v1.json'));
  return v && typeof v.passed === 'string' ? v : null;
}

// Whether a plan was made under the version 1 first rule: the build plan writes version1.coreJob, and
// may write a Later list. An older kit's { includes, waits } and the kit's empty template (coreJob null,
// later []) don't count, so a project from before the rule, or an existing app just set up, stays quiet.
export function planKnowsVersion1(plan) {
  const v1 = plan && typeof plan.version1 === 'object' && plan.version1 ? plan.version1 : null;
  return !!v1 && ((typeof v1.coreJob === 'string' && !!v1.coreJob.trim()) || (Array.isArray(v1.later) && v1.later.length > 0));
}

// The Later list: the plan's (version1.later, each { idea, from } or a plain idea, which is the user's;
// an older plan's version1.waits counts too, but only once the project knows the rule), with the status
// records on top. A record for an idea the plan already holds changes where it is; a record for a new
// one adds it. In the order they were added.
export function laterList(root, plan = loadProject(root).plan) {
  const v1 = plan && typeof plan.version1 === 'object' && plan.version1 && knowsVersion1(root, plan) ? plan.version1 : {};
  const items = new Map();
  const put = (idea, from) => {
    if (typeof idea !== 'string' || !idea.trim()) return null;
    const key = ideaKey(idea);
    if (!items.has(key)) items.set(key, { id: null, idea: idea.replace(/\s+/g, ' ').trim(), from: LATER_FROM[from] ? from : 'you', state: 'waiting', added: null });
    return items.get(key);
  };
  for (const list of [v1.later, v1.waits]) for (const x of Array.isArray(list) ? list : []) typeof x === 'string' ? put(x, 'you') : x && put(x.idea, x.from);
  const records = readDir(join(root, 'status', 'later')).sort((a, b) => String(a.added).localeCompare(String(b.added)));
  for (const r of records) {
    const item = put(r.idea, r.from);
    if (item) Object.assign(item, { id: typeof r.id === 'string' && ID.test(r.id) ? r.id : null, state: LATER_STATES.includes(r.state) ? r.state : 'waiting', added: item.added ?? r.added ?? null });
  }
  return [...items.values()];
}

// The state a Later idea is recorded in (status/later/), matched by its words however they're spaced or
// capitalised; undefined when it has no record (an idea only in the plan's list has none).
export function laterRecord(root, idea) {
  let state;
  const records = readDir(join(root, 'status', 'later')).sort((a, b) => String(a.added).localeCompare(String(b.added)));
  for (const r of records) if (r && typeof r.idea === 'string' && ideaKey(r.idea) === ideaKey(idea)) state = LATER_STATES.includes(r.state) ? r.state : 'waiting';
  return state;
}

// Whether the project knows the version 1 first rule at all: a plan made under it (planKnowsVersion1),
// a v1-passed record, or a Later record. An older project launched before the rule, or an existing app
// before its --already-live record, has none of them, so the page and show say nothing about version 1
// there, rather than telling a live app it isn't out.
export function knowsVersion1(root, plan = loadProject(root).plan) {
  return planKnowsVersion1(plan) || !!v1Status(root) || readDir(join(root, 'status', 'later')).length > 0;
}

// The Later idea a piece builds, from its plan entry's "later" (a fix piece, L1.1.fix2, counts by its
// base piece's entry when it has none of its own); null for any other piece.
function pieceIdeaIn(plans, pid) {
  for (let id = pid; id; ) {
    for (const p of plans) {
      const e = (Array.isArray(p.pieces) ? p.pieces : []).find((x) => x && x.id === id);
      if (e) return e.later ? String(e.later) : null;
    }
    const fix = /^(.+)\.fix\d+$/.exec(id);
    id = fix ? fix[1] : null;
  }
  return null;
}
const plansOf = (root) => [readJson(join(root, 'project', 'plan.json'), {}) || {}, loadProject(root).plan || {}];

// The piece records of one Later idea, by their plan entries' "later".
function piecesOf(root, idea, all = readDir(join(root, 'status', 'pieces'))) {
  const plans = plansOf(root);
  return all.filter((r) => {
    const i = r && typeof r.id === 'string' ? pieceIdeaIn(plans, r.id) : null;
    return i && ideaKey(i) === ideaKey(idea);
  });
}

// The pieces of one Later idea that are still running (not done, failed or blocked), and any running
// un-revert piece (unaside.<n>), which brings an idea back: their work may still land on the working
// branch, after any revert.
export function runningPiecesOf(root, idea) {
  const all = readDir(join(root, 'status', 'pieces')).filter((r) => r && typeof r.id === 'string');
  return [...piecesOf(root, idea, all), ...all.filter((r) => UNASIDE.test(r.id))].filter((r) => r.state === 'running').map((r) => r.id);
}

// What a store or web send would carry that isn't tested yet, so send-check refuses:
// - the idea recorded as building (one at a time), whatever its pieces' states;
// - a running piece of any Later idea, whatever the idea's record says (its work can still land);
// - an unfinished piece (failed or blocked) whose plan entry names a Later idea that has no record.
// Left out: a stopped piece (failed or blocked) whose idea is recorded as built, dropped or waiting
// (dropped and set aside both mean its commits were reverted first: the build relay's "Setting an
// idea aside"), and a failed or blocked try once a later try of the same piece (its .fixN) is done.
export function laterInFlight(root) {
  const plans = plansOf(root);
  const tryOf = (id) => {
    const m = /^(.+?)((?:\.fix\d+)*)$/.exec(id);
    const n = /\.fix(\d+)$/.exec(m[2]);
    return { base: m[1], n: n ? Number(n[1]) : 0 };
  };
  const pieces = readDir(join(root, 'status', 'pieces')).filter((r) => r && typeof r.id === 'string');
  const superseded = (r) => {
    const t = tryOf(r.id);
    return pieces.some((o) => o.state === 'done' && o.id !== r.id && tryOf(o.id).base === t.base && (tryOf(o.id).n > t.n || o.id.startsWith(`${r.id}.fix`)));
  };
  const out = [];
  for (const r of pieces) {
    if (r.state === 'done') continue;
    const idea = pieceIdeaIn(plans, r.id);
    if (!idea) continue;
    const rec = laterRecord(root, idea);
    if (r.state === 'running' && rec !== 'building') out.push(`piece ${r.id} (running), which builds "${idea}"${rec ? `, recorded as ${rec}` : ', an idea with no record on the Later list'}`);
    else if (r.state !== 'running' && rec === undefined && !superseded(r)) out.push(`piece ${r.id} (${r.state || 'started'}), which builds "${idea}", an idea with no record on the Later list`);
  }
  for (const x of laterList(root, plans[1])) if (x.state === 'building') out.push(`"${x.idea}", recorded as being built`);
  return out;
}

// Expo's builds this month, for the whole Expo account (the build-relay skill, "Expo's builds"). Expo's
// Free plan has 15 Android and 15 iPhone builds a month, then new builds wait until the 1st. Expo doesn't say
// whether every app on the account shares them, whether failed builds count, or in which time zone the month
// turns, so the kit takes the careful answers: the account's apps share them, every build counts, whatever
// became of it, and months are UTC months. status/builds.json holds
// the last count read from Expo (its connector's build list, or the user's screenshot of the usage page)
// and the builds this app started since.
export const FREE_BUILDS = 15;
export const BUILDS_WARN = 3; // the page warns, and the plan holds builds back, at this many left
export const BUILD_FROM = { expo: 'Read from Expo', 'usage-page': 'From your Expo usage screenshot' };
export function buildsStatus(root, nowIso = new Date().toISOString()) {
  const r = readJson(join(root, 'status', 'builds.json'));
  if (!r || typeof r !== 'object') return null;
  const month = nowIso.slice(0, 7);
  const thisMonth = r.month === month;
  const n = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
  const paid = r.plan === 'paid';
  const one = (k) => {
    const used = thisMonth ? n(r[k]) : 0;
    const left = paid ? null : Math.max(0, FREE_BUILDS - used);
    return { used, left, since: thisMonth ? n(r.since?.[k]) : 0, warn: !paid && left <= BUILDS_WARN };
  };
  return { month, recordMonth: r.month, thisMonth, read: thisMonth && BUILD_FROM[r.from] && r.read ? r.read : null, from: thisMonth ? r.from : null, plan: paid ? 'paid' : 'free', ios: one('ios'), android: one('android') };
}

function validZone(z) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

export function parse(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      opt[key] = next !== undefined && !next.startsWith('--') ? (i++, next) : true;
    } else pos.push(a);
  }
  return { pos, opt };
}

const text = (v, what) => {
  if (typeof v !== 'string' || !v.trim()) stop(`Give ${what}.`);
  return v.replace(/\s+/g, ' ').trim().slice(0, 600);
};
const stamp = (iso) => iso.replace(/[:.]/g, '-');

const WRITES = ['start', 'finish', 'fail', 'block', 'ask', 'answered', 'phase', 'mode', 'task-done', 'rebaseline', 'page-link', 'later', 'v1-passed', 'builds', 'milestone'];

// Time to wow: from the idea's first message (status/milestones/idea.json, from its source.md's Started line)
// to the first checkpoint's test version being ready on the phone (the earliest C<n> ask's since). The part of
// it spent waiting on the user is the blocking asks and the waiting mode inside that window. Null when either
// end is missing (an existing app, an older project, or no checkpoint yet).
export const MILESTONES = ['idea'];
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
export function timeToWow(root, nowIso = new Date().toISOString()) {
  const idea = readJson(join(root, 'status', 'milestones', 'idea.json'));
  const from = idea && typeof idea.at === 'string' ? Date.parse(idea.dateOnly ? `${idea.at}T00:00:00Z` : idea.at) : NaN;
  const waiting = readDir(join(root, 'status', 'waiting'));
  const checkpoints = waiting.filter((w) => /^C\d{1,3}$/.test(w.id) && Number.isFinite(Date.parse(w.since))).sort((a, b) => Date.parse(a.since) - Date.parse(b.since));
  if (!Number.isFinite(from) || !checkpoints.length) return null;
  const first = checkpoints[0];
  const to = Date.parse(first.since);
  if (to < from) return null;
  const now = Date.parse(nowIso);
  const modes = readDir(join(root, 'status', 'modes')).filter((m) => Number.isFinite(Date.parse(m.at))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const spans = [
    ...waiting.filter((w) => w.level === 'blocking' && w.id !== first.id).map((w) => [Date.parse(w.since), w.answered ? Date.parse(w.answered) : now]),
    ...modes.map((m, i) => [Date.parse(m.at), i + 1 < modes.length ? Date.parse(modes[i + 1].at) : now, m.mode]).filter((x) => x[2] === 'waiting'),
  ].map(([a, b]) => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let waitingMs = 0;
  let cursor = -Infinity;
  for (const [a, b] of spans) {
    const start = Math.max(a, cursor);
    if (b > start) waitingMs += b - start;
    cursor = Math.max(cursor, b);
  }
  return { from, to, ms: to - from, waitingMs, about: !!idea.dateOnly, fromDate: idea.dateOnly ? idea.at : null, checkpoint: first.id, tried: first.answered || null };
}
// The line the page and show print, in the project's time zone.
export function wowLine(w, timeZone = 'UTC') {
  if (!w) return null;
  const H = 36e5;
  const len = (ms) => {
    const m = Math.round(ms / 6e4);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return m % 60 && h < 10 ? `${h} h ${m % 60} min` : `${h} h`;
    const d = Math.floor(h / 24);
    return `${d} day${d === 1 ? '' : 's'}${h % 24 ? ` ${h % 24} h` : ''}`;
  };
  const day = (ms) => new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric' }).format(new Date(ms));
  const when = (ms) => new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
  if (w.about) {
    const d = Math.max(0, Math.round(w.ms / (24 * H)));
    return `From your idea to the app on your phone: about ${d} day${d === 1 ? '' : 's'} (${w.fromDate ? day(Date.parse(`${w.fromDate}T12:00:00Z`)) : day(w.from)} to ${day(w.to)}).${w.waitingMs >= 6e4 ? ` ${len(w.waitingMs)} of it was waiting on you.` : ''}`;
  }
  return `From your idea to the app on your phone: ${len(w.ms)} (${when(w.from)} to ${when(w.to)}).${w.waitingMs >= 6e4 ? ` ${len(w.waitingMs)} of it was waiting on you.` : ''}`;
}

// Whether the folder is a git repo of its own: git's top folder for it is the folder itself. A folder
// with no repo of its own inside another repo (a test's temporary folder inside a clone, say) would
// otherwise commit and push to that outer repo, which isn't the project's (D-86).
// The variables that point git at another repo, its files or how far up to look. Git runs without them,
// so it finds the repo from the folder alone, and the own-repo check can't be talked round (D-86).
const GIT_POINTERS = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CEILING_DIRECTORIES'];
// Git gets the user's own environment so it can use the user's usual git sign-in to push to the
// project's own repository. This script reads no key from it.
export function gitEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  for (const name of GIT_POINTERS) delete env[name];
  return env;
}
export function ownsRepo(root) {
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() }).trim();
    return realpathSync.native(top) === realpathSync.native(root);
  } catch {
    return false;
  }
}
export const NOT_OWN_REPO = 'This project folder isn\'t a git repo of its own, so nothing was recorded. Run it again with --no-push, or from inside the project\'s repo.';

// The branch a change will be committed on, checked before anything is written, so a refused
// change leaves no stray files behind (the build's lesson 28).
function branchOf(root) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });
  if (!ownsRepo(root)) stop(NOT_OWN_REPO, 1);
  let branch;
  try {
    branch = git('rev-parse', '--abbrev-ref', 'HEAD').trim();
  } catch {
    stop(NOT_OWN_REPO, 1);
  }
  if (branch === 'HEAD') stop('This copy isn\'t on a branch, so nothing was recorded. Switch to the project\'s working branch first.', 1);
  return branch;
}

// What a piece does about the status page where only the user pushes (D-42). Elsewhere only the
// coordinator publishes the page, from its own synced copy; with no working branch nothing a piece
// records reaches that copy until the user takes it in, and pieces run one at a time, so in the
// Claude versions that one piece publishes it. A local version's coordinator shares the folder, so
// it needs no such note. This script says it after a fail, block, ask or mode there, since a mode
// such as done or waiting may be the last record before the turn ends; piece.mjs after its start,
// its finish, and a start held by the user's pause.
const soloNote = (root, opt, log) => {
  if (SOLO_PAGE_NOTE && !opt['no-push'] && onlyUserPushes(root)) log(SOLO_PAGE_NOTE);
};
let solo = null;
solo = 'There\'s no working branch, so only this copy holds the records and you own the status page (launchwright/skills/status-page/SKILL.md, section 1, "With no working branch"): if no link is recorded yet, publish it and record the link with page-link first; publish after any "Before your piece, record" lines, and again before your turn ends, whatever happens.';
export const SOLO_PAGE_NOTE = solo;

// A project whose guard settings give no working branch (workingBranch null): a push there would
// build or deploy, so only the user pushes, and a change is committed here and not pushed.
export function onlyUserPushes(root) {
  const guard = readJson(join(root, 'launchwright', 'guard', 'guard.json'), {});
  return !!guard && typeof guard === 'object' && 'workingBranch' in guard && guard.workingBranch === null;
}

// What git says when GitHub turns a copy away for its access, not for newer commits: Claude's access to
// the repository ended (the user took it back, or the repository is no longer in the list it may reach)
// or changed. A pull or rebase can't fix that, so it's a stop of its own, with its own exit code. Only git's
// own "fatal:" lines, GitHub's "remote:" lines and git's "error: RPC failed;" line (a push refused over HTTP
// says "error: RPC failed; HTTP 403 curl 22 The requested URL returned error: 403", then only "fatal: the
// remote end hung up unexpectedly") are read: a commit's subject that git prints (a rebase clash says "could
// not apply <sha>... <subject>") can say "access denied" too, and that's a clash, not this.
export const AUTH_REFUSED = /returned error: 40[13]|Authentication failed|could not read Username|Permission to \S+ denied|Repository not found|access denied/i;
export const ACCESS_CODE = 4;
export const authRefused = (output) => String(output || '').split('\n').some((l) => /^\s*(fatal:|remote:|error: RPC failed;)/i.test(l) && AUTH_REFUSED.test(l));
// The repository's name for the message, never its full address, which can hold a token.
export function repoName(root) {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() }).trim();
    const m = /[/:]([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(url.replace(/^[a-z+]+:\/\/[^@/]*@/i, 'x://'));
    return m ? m[1] : 'the project';
  } catch {
    return 'the project';
  }
}
const gitOutput = (e) => `${e?.stderr || ''}${e?.stdout || ''}${e?.message || ''}`;
// The plain stop for a copy GitHub turned away. `kept` says what is safe here.
export function accessStop(root, kept = "Nothing is lost: it's committed here.") {
  throw new StatusError(`GitHub turned this copy away: Claude's access to ${repoName(root)} has ended or changed. ${kept} Don't try again yet. Report it; the coordinator asks the user to check Claude's GitHub access (the build-relay skill, "GitHub turned the build away").`, ACCESS_CODE);
}

// Pushes this copy's branch, pulling newer commits first if the push is turned away (three tries).
// Used by save below and by piece.mjs, when it pushes a change a turned-away push left behind.
// `again` is what to do once a stop is sorted out: piece.mjs runs its own command again.
// A push turned away for its access (authRefused) stops at once: no pull, no rebase.
export function pushBranch(root, branch, log, message, again = 'run the same status command again') {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });
  if (!ownsRepo(root)) stop(NOT_OWN_REPO, 1);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      git('push', '-q', 'origin', `HEAD:${branch}`);
      return log(`Recorded and pushed: ${message}`);
    } catch (pushError) {
      if (authRefused(gitOutput(pushError))) accessStop(root, "Nothing is lost: the status change is committed here, not pushed.");
      // Changes that aren't in a commit stop the pull, and in a shared folder they're other
      // helpers' own: leave them alone rather than call it a clash.
      if (git('status', '--porcelain', '--untracked-files=no').trim()) {
        stop(`The status change is committed here, not pushed: GitHub has newer commits on ${branch}, and changes in this folder that aren't in a commit stop this copy from taking them. If they're yours, commit them; leave other helpers' alone. Then ${again}.`, 1);
      }
      try {
        git('pull', '-q', '--rebase', 'origin', branch);
      } catch (pullError) {
        try {
          git('rebase', '--abort');
        } catch {
          // nothing to abort
        }
        if (authRefused(gitOutput(pullError))) accessStop(root, "Nothing is lost: the status change is committed here, not pushed.");
        stop(`Newer commits on ${branch} clash with this copy's own. The status change is committed here, not pushed. Bring them in with git pull --rebase origin ${branch}, settle each clash and run git rebase --continue (not a merge), then ${again}.`, 1);
      }
    }
  }
  stop(`The push was turned away three times. The status change is committed here: ${again} later.`, 1);
}

// Commit only the given files and push them to this copy's branch, unless only the user pushes here.
function save(root, files, message, opt, log, again) {
  const rel = files.map((f) => relative(root, f));
  if (opt['no-push']) return log(`Written (not committed): ${rel.join(', ')}`);
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });
  const branch = branchOf(root);
  git('add', '--', ...rel);
  try {
    git('commit', '-q', '-m', message, '--', ...rel);
  } catch (e) {
    if (!/nothing (added )?to commit|no changes added/i.test(`${e.stdout}${e.stderr}`)) throw e;
    // Nothing new, but an earlier run's change may be committed here and not pushed yet.
    let ahead = 0;
    try {
      ahead = onlyUserPushes(root) ? 0 : Number(git('rev-list', '--count', `refs/remotes/origin/${branch}..HEAD`).trim());
    } catch {
      ahead = 0;
    }
    if (!ahead) return log('Nothing changed.');
    return pushBranch(root, branch, log, `${message} (already committed here)`, again);
  }
  if (onlyUserPushes(root)) return log(`Recorded, not pushed (only the user pushes here): ${message}`);
  let hasRemote = true;
  try {
    git('remote', 'get-url', 'origin');
  } catch {
    hasRemote = false;
  }
  if (!hasRemote) return log(`Recorded (no remote to push to): ${message}`);
  return pushBranch(root, branch, log, message, again);
}

// Runs one command. Returns nothing; throws StatusError on a problem. `deps` lets tests replace
// the clock, the alert sender and the log.
export async function run(argv, deps = {}) {
  const log = deps.log || ((s) => console.log(s));
  const now = deps.now || (() => new Date().toISOString());
  const [cmd, ...rest] = argv;
  const { pos, opt } = parse(rest);
  if (!cmd || cmd === 'help' || cmd === '--help') return log(HELP);

  const root = typeof opt.root === 'string' ? (existsSync(join(resolve(opt.root), 'launchwright', 'kit.json')) ? resolve(opt.root) : null) : findRoot(deps.cwd);
  if (!root) stop("This isn't a Launchwright project (there's no launchwright/kit.json here or above), so nothing was recorded.", 3);
  if (WRITES.includes(cmd) && !opt['no-push']) branchOf(root);
  const STATUS = join(root, 'status');
  const id = pos[0];
  const needId = (what) => {
    if (!id || !ID.test(id)) stop(`Give ${what}: letters, digits, dots, dashes or underscores (for example 1.2 or sign-in).`);
    return id;
  };
  const pieceFile = join(STATUS, 'pieces', `${id}.json`);
  const waitingFile = join(STATUS, 'waiting', `${id}.json`);
  const done = (files, message) => save(root, files, message, opt, log, deps.again);

  if (cmd === 'start') {
    needId('the piece id');
    if (opt.phase !== undefined && !(typeof opt.phase === 'string' && ID.test(opt.phase))) stop('--phase needs the id of a phase in the plan.');
    const before = readJson(pieceFile, {}) || {};
    // Two threads on one piece: a start while its record says running, less than an hour ago, may mean
    // the earlier thread is still at work. A warning, not a refusal, so a real restart still goes ahead.
    const startedMs = Date.parse(before.started);
    const at = now();
    if (before.state === 'running' && Number.isFinite(startedMs) && Date.parse(at) - startedMs < 36e5) {
      log(`${id} is already running since ${before.started}: if that thread is still working, stop this one and report it, so two threads don't do the same piece.`);
    }
    writeJson(pieceFile, {
      id,
      title: typeof opt.title === 'string' ? text(opt.title, 'a title') : id,
      phase: typeof opt.phase === 'string' ? opt.phase : null,
      state: 'running',
      started: at,
      finished: null,
      summary: null,
      model: typeof opt.model === 'string' ? opt.model.slice(0, 60) : null,
      attempts: (before.attempts || 0) + 1,
    });
    return done([pieceFile], `status: ${id} started`);
  }

  if (['finish', 'fail', 'block'].includes(cmd)) {
    needId('the piece id');
    const piece = readJson(pieceFile);
    if (!piece) stop(`There's no record of ${id} starting: run start first.`);
    const state = { finish: 'done', fail: 'failed', block: 'blocked' }[cmd];
    Object.assign(piece, { state, finished: now(), summary: text(opt.summary, '--summary "<plain words>"') });
    writeJson(pieceFile, piece);
    await done([pieceFile], `status: ${id} ${state}`);
    if (cmd !== 'finish') soloNote(root, opt, log);
    return;
  }

  if (cmd === 'ask') {
    needId('the question id');
    const level = opt.level;
    if (!LEVELS.includes(level)) stop('Give --level blocking, do-by or fyi.');
    const doBy = opt['do-by'];
    if (doBy !== undefined && !(typeof doBy === 'string' && DATE.test(doBy))) stop('--do-by needs a date like 2026-12-03.');
    if (level === 'do-by' && !doBy) stop('A do-by item needs --do-by YYYY-MM-DD.');
    const holding = typeof opt.holding === 'string' ? text(opt.holding, 'what it holds up').slice(0, 160) : null;
    const nm = typeof opt.needed === 'string' ? /^(start|end):([A-Za-z0-9][A-Za-z0-9._-]{0,40})$/.exec(opt.needed) : null;
    if (opt.needed !== undefined && !nm) stop('--needed takes start:<phase id> or end:<phase id>, for example end:build.');
    const item = { id, level, text: text(opt.text, '--text "<the question or task>"'), since: now(), doBy: doBy || null, needed: nm ? { phase: nm[2], at: nm[1] } : null, holding, state: 'open', answered: null, note: null };
    writeJson(waitingFile, item);
    done([waitingFile], `status: waiting on the user (${id})`);
    if (level !== 'fyi' && !opt['no-alert']) {
      let send = deps.sendAlert;
      if (send) {
        const p = loadProject(root);
        const r = await send(level, item.text, { doBy: item.doBy, project: p.name, link: p.pageLink });
        log(r.ok ? 'Phone alert sent.' : `No phone alert: ${r.reason}`);
      }
    }
    soloNote(root, opt, log);
    return;
  }

  if (cmd === 'answered') {
    needId('the question id');
    const item = readJson(waitingFile);
    if (!item) stop(`There's no open item called ${id}.`);
    Object.assign(item, { state: 'answered', answered: now(), note: typeof opt.note === 'string' ? text(opt.note, 'a note') : null });
    writeJson(waitingFile, item);
    return done([waitingFile], `status: ${id} answered`);
  }

  if (cmd === 'phase') {
    needId('the phase id from the plan');
    const at = now();
    const files = [];
    for (const p of readDir(join(STATUS, 'phases'))) {
      if (p.id !== id && p.started && !p.finished) {
        p.finished = at;
        const f = join(STATUS, 'phases', `${p.id}.json`);
        writeJson(f, p);
        files.push(f);
      }
    }
    const f = join(STATUS, 'phases', `${id}.json`);
    const existing = readJson(f);
    if (!existing || existing.finished) {
      writeJson(f, { id, started: existing?.started || at, finished: null });
      files.push(f);
    }
    return files.length ? done(files, `status: phase ${id}`) : log(`Phase ${id} is already the open phase.`);
  }

  if (cmd === 'mode') {
    const mode = pos[0];
    if (!MODES.includes(mode)) stop('Give the mode: running, waiting, paused or done.');
    const at = now();
    const note = typeof opt.note === 'string' ? text(opt.note, 'a note') : null;
    const runFile = join(STATUS, 'run.json');
    const event = join(STATUS, 'modes', `${stamp(at)}.json`);
    writeJson(runFile, { mode, since: at, note });
    writeJson(event, { mode, at, note });
    await done([runFile, event], `status: mode ${mode}`);
    soloNote(root, opt, log);
    return;
  }

  if (cmd === 'task-done') {
    needId('the task id from the plan');
    const { plan } = loadProject(root);
    if (!(plan.userTasks || []).some((t) => t.id === id)) stop(`The plan has no task of the user's called ${id}.`);
    const f = join(STATUS, 'tasks', `${id}.json`);
    writeJson(f, { id, done: now() });
    return done([f], `status: user task ${id} done`);
  }

  if (cmd === 'rebaseline') {
    const src = pos[0];
    const raw = src ? readJson(resolve(deps.cwd || process.cwd(), src)) : null;
    const plan = raw ? normalizePlan(raw) : null;
    const okPhase = (p) => p && ID.test(p.id) && DATE.test(p.start) && DATE.test(p.end) && p.start <= p.end;
    if (!plan || !plan.phases.length || !plan.phases.every(okPhase))
      stop('Give a plan file with phases (each with id, name, start and end dates) and, if it has one, a finish date.');
    const at = now();
    const current = join(STATUS, 'baseline.json');
    const old = readJson(current);
    const files = [current];
    if (old) {
      const hist = join(STATUS, 'baseline-history', `${stamp(at)}.json`);
      writeJson(hist, old);
      files.push(hist);
    }
    writeJson(current, { ...raw, baselineSet: at.slice(0, 10) });
    return done(files, 'status: new baseline plan');
  }

  if (cmd === 'page-link') {
    const url = pos[0];
    // 8 is the length of https:// itself, so a link must have something after it.
    if (!(startsHttps(url) && url.length > 8 && !/\s/.test(url) && url.length < 400)) stop('Give the page\'s https link.');
    const f = join(STATUS, 'page-link.json');
    writeJson(f, { url, set: now() });
    return done([f], 'status: status page link');
  }

  if (cmd === 'later') {
    const idea = text(pos.join(' '), 'the idea, in quotes, in the words of whoever suggested it').slice(0, 200);
    const from = opt.from;
    if (from !== undefined && !LATER_FROM[from]) stop(`--from takes ${Object.keys(LATER_FROM).join(', ')}.`);
    const state = opt.state;
    if (state !== undefined && !LATER_STATES.includes(state)) stop(`--state takes ${LATER_STATES.join(', ')}.`);
    const { plan } = loadProject(root);
    const list = laterList(root, plan);
    const known = list.find((x) => ideaKey(x.idea) === ideaKey(idea));
    if (!known && !from) stop('A new idea needs --from: who suggested it.');
    // Set aside, dropped or built while one of its pieces still runs, that piece's work would land
    // after the revert (or after the checkpoint) and go out untested: it finishes, or stops and is
    // recorded as failed, first.
    // The same holds for an idea with no record yet, whose pieces the plan names.
    const name = known ? known.idea : idea;
    if (['waiting', 'dropped', 'built'].includes(state)) {
      const running = runningPiecesOf(root, name);
      if (!running.length && ['waiting', 'dropped'].includes(state) && !['waiting', 'dropped'].includes(laterRecord(root, name))) {
        // Set aside or dropped once any of its pieces started (done, failed or blocked alike: a builder
        // pushes after each step): their commits come off the working branch first, by a revert piece
        // (aside.<n>, or its retry aside.<n>.fixN) done after the idea's last piece and after any
        // un-revert (unaside.<n>). A revert piece with nothing to take off finishes with no commit.
        const all = readDir(join(STATUS, 'pieces')).filter((r) => r && typeof r.id === 'string');
        const mine = piecesOf(root, name, all);
        if (mine.length) {
          const at = (r) => String(r.finished || r.started || '');
          const last = [...mine, ...all.filter((r) => UNASIDE.test(r.id))].map(at).sort().pop() || '';
          const aside = all.some((r) => ASIDE.test(r.id) && r.state === 'done' && at(r) > last);
          if (!aside) stop(`"${name}" has pieces started (${mine.map((r) => `${r.id}, ${r.state}`).join('; ')}), and no revert piece has taken their commits off the working branch since. Start the revert piece, aside.<n>, first (the build-relay skill, "Setting an idea aside"), and record this once it's done. Nothing was recorded.`);
        }
      }
      if (running.length) stop(`"${name}" still has ${running.length === 1 ? 'a piece' : 'pieces'} running: ${running.join(', ')}. Let ${running.length === 1 ? 'it' : 'them'} finish, or stop ${running.length === 1 ? 'it' : 'them'} and record ${running.length === 1 ? 'it' : 'them'} as failed, before recording it as ${state}, so a revert covers ${running.length === 1 ? 'its' : 'their'} commits too. Nothing was recorded.`);
    }
    if (state === 'building' && known?.state !== 'building') {
      if (!v1Status(root)) stop('Version 1 comes first: an idea from the Later list is built only once version 1 is out, sent to the stores or live on the web (the v1-passed record). Nothing was recorded.');
      const other = list.find((x) => x.state === 'building' && ideaKey(x.idea) !== ideaKey(idea));
      if (other) stop(`One idea at a time: "${other.idea}" is being built. Record it as built once its checkpoint passes, or, with the user's yes, set it aside (waiting) or drop it, after the revert piece (the build-relay skill, "Setting an idea aside"). Nothing was recorded.`);
    }
    // One file per idea, named from its words; another idea with the same start gets a number.
    let rid = known?.id || slug(idea);
    for (let n = 2; !known?.id && readJson(join(STATUS, 'later', `${rid}.json`)); n++) rid = `${slug(idea).slice(0, 37)}-${n}`;
    const f = join(STATUS, 'later', `${rid}.json`);
    const at = now();
    writeJson(f, { id: rid, idea: known ? known.idea : idea, from: known ? known.from : from, state: state || known?.state || 'waiting', added: known?.added || at, changed: at });
    return done([f], `status: later (${rid})`);
  }

  if (cmd === 'v1-passed') {
    const f = join(STATUS, 'v1.json');
    const already = v1Status(root);
    if (already) return log(`Version 1 is already out (recorded ${already.passed}). Nothing was recorded: only the first send counts.`);
    const live = opt['already-live'];
    if (live !== undefined) {
      if (live !== true || id) stop('--already-live takes no checkpoint id: it is for an app that was already live or in use before its first new feature, with no version 1 record.');
      const note = text(opt.note, '--note "launched before this rule" or --note "existing app"');
      writeJson(f, { passed: now(), checkpoint: null, alreadyLive: true, note });
      return done([f], 'status: version 1 already live (before the version 1 first rule)');
    }
    if (!id || !/^C\d{1,3}$/.test(id)) stop('Give the id of version 1\'s last checkpoint, such as C2 (or --already-live, with no id, for an app live before this rule).');
    const item = readJson(waitingFile);
    if (!item || item.state !== 'answered') stop(`${id} isn't answered yet. Version 1 passes only once its last checkpoint is answered with nothing left to fix, and its first store version or web launch is sent. Nothing was recorded.`);
    const note = text(opt.note, '--note "<what was sent: the stores, or the site>"');
    writeJson(f, { passed: now(), checkpoint: id, note });
    return done([f], `status: version 1 is out (last checkpoint ${id})`);
  }

  if (cmd === 'send-check') {
    const inFlight = laterInFlight(root);
    if (inFlight.length) stop(`Not sending: the working branch may hold a Later idea that isn't tested yet: ${inFlight.join('; ')}. Nothing was sent. Two ways out. Finish it: its pieces done and its checkpoint passed, then record it as built. A piece whose thread stopped without finishing: record it as failed (the status script's fail command). Or, if the send can't wait and the user says yes, set it aside: a revert piece the coordinator starts takes the idea's commits off the working branch in one new commit, then record the idea as waiting, or as dropped if the user drops it (the build-relay skill, "Setting an idea aside").`, 1);
    return log('Ready to send: no idea from the Later list is being built.');
  }

  if (cmd === 'builds') {
    const f = join(STATUS, 'builds.json');
    const at = now();
    const month = at.slice(0, 7);
    const old = readJson(f);
    const rec = old && old.month === month ? old : { month, ios: 0, android: 0, from: null, read: null, plan: old?.plan === 'paid' ? 'paid' : 'free', since: { ios: 0, android: 0 } };
    rec.since = { ios: Number(rec.since?.ios) || 0, android: Number(rec.since?.android) || 0 };
    if (opt.plan !== undefined) {
      if (!['free', 'paid'].includes(opt.plan)) stop('--plan takes free or paid: the Expo plan the project\'s decisions record.');
      rec.plan = opt.plan;
    }
    const count = (k) => {
      const v = opt[k];
      if (!(typeof v === 'string' && /^\d{1,3}$/.test(v))) stop(`--${k} needs the number of ${k === 'ios' ? 'iPhone' : 'Android'} builds this month, such as 4.`);
      return Number(v);
    };
    if (opt.add !== undefined) {
      if (opt.ios !== undefined || opt.android !== undefined || opt.from !== undefined) stop('--add takes no counts: give either --add or the counts read from Expo.');
      const which = { ios: ['ios'], android: ['android'], both: ['ios', 'android'] }[opt.add];
      if (!which) stop('--add takes ios, android or both.');
      for (const k of which) {
        rec[k] = (Number(rec[k]) || 0) + 1;
        rec.since[k] += 1;
      }
    } else if (opt.ios !== undefined || opt.android !== undefined || opt.from !== undefined) {
      if (!BUILD_FROM[opt.from]) stop(`--from takes ${Object.keys(BUILD_FROM).join(', ')}: where the count was read.`);
      Object.assign(rec, { ios: count('ios'), android: count('android'), from: opt.from, read: at, since: { ios: 0, android: 0 } });
    } else if (opt.plan === undefined) stop('Give the counts read from Expo (--ios, --android and --from), or --add for a build just started.');
    rec.changed = at;
    writeJson(f, rec);
    return done([f], 'status: Expo builds this month');
  }

  if (cmd === 'build-check') {
    const want = {};
    for (const k of ['ios', 'android']) {
      if (opt[k] === undefined) continue;
      if (!(typeof opt[k] === 'string' && /^\d{1,2}$/.test(opt[k]))) stop(`--${k} needs how many ${k === 'ios' ? 'iPhone' : 'Android'} builds the push may start, such as 1.`);
      want[k] = Number(opt[k]);
    }
    if (!Object.keys(want).length) stop('Give --ios <n>, --android <n> or both: the builds the push may start.');
    const b = buildsStatus(root, now());
    const name = { ios: 'iPhone', android: 'Android' };
    if (!b || !b.read) stop(`This month's Expo builds aren't counted yet${b?.thisMonth ? ' (only this app\'s own builds are recorded, not the whole Expo account\'s)' : ''}. Read the count for the whole Expo account first and record it with the builds command (the build-relay skill, "Expo's builds"). Nothing was pushed.`, 1);
    if (b.plan === 'paid') return log(`Expo's paid plan: ${Object.keys(want).map((k) => `${name[k]} ${b[k].used} used this month`).join('; ')}. Builds come from the plan's credit, then cost money: past the credit, it's the user's yes first.`);
    const short = Object.keys(want).filter((k) => want[k] > b[k].left);
    if (short.length) stop(`Not enough free Expo builds this month: ${short.map((k) => `${name[k]} needs ${want[k]}, ${b[k].left} left`).join('; ')}. On the Free plan new builds wait until the 1st. Ask the user: wait until the 1st (recommended), skip that build where the checkpoint skill allows it, or upgrade Expo (their money, their yes). Nothing was pushed.`, 1);
    const low = Object.keys(want).filter((k) => b[k].left - want[k] <= BUILDS_WARN);
    log(`Enough free Expo builds: ${Object.keys(want).map((k) => `${name[k]} ${b[k].left} left`).join('; ')}.${low.length ? ` After this, ${low.map((k) => `${name[k]} has ${b[k].left - want[k]} left`).join(' and ')} this month: the plan holds the rest for what matters.` : ''}`);
    return;
  }

  if (cmd === 'milestone') {
    if (!MILESTONES.includes(id)) stop(`Give the milestone: ${MILESTONES.join(', ')}.`);
    const raw = opt.at;
    const dateOnly = typeof raw === 'string' && DATE.test(raw);
    if (!(typeof raw === 'string' && (dateOnly || (ISO_TIME.test(raw) && Number.isFinite(Date.parse(raw)))))) stop('--at needs the time the idea came in, like 2026-12-02T18:20:00Z, or the date alone, like 2026-12-02.');
    const atMs = Date.parse(dateOnly ? `${raw}T00:00:00Z` : raw);
    if (!Number.isFinite(atMs) || atMs > Date.parse(now()) + 5 * 6e4) stop('--at is in the future: give the time the idea first came in, from its source.md\'s Started line.');
    const f = join(STATUS, 'milestones', `${id}.json`);
    const old = readJson(f);
    if (old && typeof old.at === 'string') return log(`The ${id} milestone is already recorded (${old.at}). Nothing was recorded: only the first counts.`);
    writeJson(f, { id, at: dateOnly ? raw : new Date(atMs).toISOString(), dateOnly, recorded: now() });
    return done([f], `status: milestone ${id}`);
  }

  if (cmd === 'show') {
    const runState = readJson(join(STATUS, 'run.json'), {}) || {};
    const pieces = readDir(join(STATUS, 'pieces'));
    const open = readDir(join(STATUS, 'waiting')).filter((w) => w.state === 'open');
    log(`Mode: ${runState.mode || 'not set'}${runState.note ? ` (${runState.note})` : ''}`);
    log(`Running: ${pieces.filter((p) => p.state === 'running').map((p) => p.id).join(', ') || 'none'}`);
    log(`Done: ${pieces.filter((p) => p.state === 'done').length} pieces`);
    log(`Waiting on the user: ${open.map((w) => `${w.id} (${w.level})`).join(', ') || 'nothing'}`);
    // Failed tries per piece (P2.3 with its fixes, P2.3.fix1, ...), while its newest try isn't done: from two
    // on, the next try follows the build-relay skill's section 5 (a step up, or a fuller brief).
    const families = new Map();
    for (const p of pieces) {
      if (!p || typeof p.id !== 'string') continue;
      const base = p.id.replace(/(\.fix\d+)+$/, '');
      if (!families.has(base)) families.set(base, []);
      families.get(base).push(p);
    }
    for (const [base, tries] of [...families].sort((a, b) => a[0].localeCompare(b[0]))) {
      const failed = tries.filter((p) => p.state === 'failed').length;
      if (failed >= 2 && !tries.some((p) => p.state === 'done')) log(`${base}: ${failed} failed tries; the next try follows the build-relay skill, section 5 (a step up, or a fuller brief), not the same again.`);
    }
    const wow = wowLine(timeToWow(root, now()), loadProject(root).timeZone);
    if (wow) log(wow);
    const eb = buildsStatus(root, now());
    if (eb) log(`Expo builds this month, whole account: ${eb.read ? '' : 'not read from Expo yet; '}${['ios', 'android'].map((k) => `${k === 'ios' ? 'iPhone' : 'Android'} ${eb[k].used} used${eb[k].left === null ? '' : `, ${eb[k].left} left`}`).join('; ')}${eb.plan === 'paid' ? ' (paid plan)' : ''}`);
    const v1 = v1Status(root);
    const later = laterList(root);
    if (!knowsVersion1(root)) return;
    const out = v1 && (v1.alreadyLive ? `out before this rule (${v1.note})` : `out since ${String(v1.passed).slice(0, 10)}${v1.checkpoint ? ` (last checkpoint ${v1.checkpoint})` : ''}`);
    log(v1 ? `Version 1: ${out}, so the Later list's ideas can be offered, one at a time, once Apple has approved it (or, for a web-only app, the site is live)` : 'Version 1: not out yet, so no new feature starts; new ideas go on the Later list');
    log(`Later: ${later.filter((x) => x.state === 'waiting').length} waiting${later.some((x) => x.state === 'building') ? `; building: ${later.filter((x) => x.state === 'building').map((x) => x.idea).join(', ')}` : ''}`);
    return;
  }

  stop(`Unknown command "${cmd}".\n\n${HELP}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await run(process.argv.slice(2));
  } catch (e) {
    if (!(e instanceof StatusError)) throw e;
    console.error(e.message);
    process.exit(e.code);
  }
}
