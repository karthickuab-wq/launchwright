#!/usr/bin/env node
// One command to start a piece of a Launchwright build and one to finish it, so a builder never
// skips or misorders the steps around its work (the build's lessons 27 and 47). Each runs its steps
// in order and stops, in plain words, at the first one that fails; nothing after it runs.
//
//   start <piece>   1. sync: get the latest of the project's working branch and switch to it
//                   2. the handoff check: every input of the piece is done, and at least one of the
//                      paths the plan gives each input is there, or is in the history; and a piece
//                      that builds an idea from the Later list waits until version 1 is out and its
//                      idea is the one recorded as being built
//                   3. record the start with status.mjs
//   finish <piece>  1. everything is committed, on the working branch (a later thread that holds no
//                      work of its own syncs to it first), so the checks run on the commit the
//                      report names (and a go-in review's [reviewed] marker is already pushed on
//                      its own, as merge-gate.mjs needs)
//                   2. the kit's check (check-refs.mjs)
//                   3. record the finish with status.mjs (which pushes)
//                   The status page isn't the piece's: the coordinator rebuilds and publishes it
//                   once a round's reports are in, so several helpers never publish it at once.
//   sync            step 1 of start alone, for a thread that only runs records the coordinator owes.
//
// Run again after a turned-away push, start and finish push what's recorded here instead of
// recording it twice, and a record a failed commit left here, not committed, is set back and
// recorded again; after a clash at the push, settled with a rebase, finish runs the kit's check
// again before it pushes. Finish run again on a finished piece stops if commits came after its
// record: that work wasn't checked, so it goes in a fix piece. Where the guard's settings give no working branch (only the user pushes),
// there's nothing to sync: pieces run one at a time on the copy as it is, and status.mjs commits
// without pushing.
//
// The piece's inputs, title and phase come from project/plan.json: a fix piece (P2.3.fix1) takes
// its piece's inputs, and a checkpoint run (C1.run) takes the checkpoint's after list. A piece the
// plan doesn't hold, such as a go-in review, names its inputs with --inputs, and in a shared folder
// its own files with --files (which adds to the plan's, as a checkpoint run does for app fixes). The brief's own
// checks are the builder's to run before finish, after the last edit; this script runs no command
// it's given, so nothing passes the guard unseen.
//
// The kit copies this file to launchwright/scripts/ in a project, beside the scripts it runs.
// Plain Node 20+, no packages. Run `node piece.mjs help` for the options.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MARKER } from './merge-gate.mjs';
import { accessStop, authRefused, findRoot, gitEnv, ID, loadProject, NOT_OWN_REPO, ownsRepo, parse, pushBranch, readJson, run as status, SOLO_PAGE_NOTE, StatusError, laterRecord, v1Status } from './status.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

const HELP = `Usage: node piece.mjs <start|finish|sync> [<piece>] [options]
Every option: --root <project folder>.

  start <piece> [--title "<what>"] [--phase <id>] [--model "<model, effort>"] [--inputs <id,id> | --inputs none] [--files <path,path>]
      Gets the latest of the working branch, checks the piece's inputs are done, and records the start.
      Title, phase and inputs come from the plan when they aren't given.
  finish <piece> --summary "<what was done, plain words>" [--files <path,path>]
      Checks everything is committed, runs the kit's check and records the finish. The status page is the coordinator's.
      Run the brief's own checks first, after your last edit.
  --files adds to the piece's own files where several helpers share one folder (a local version): a
      piece the plan doesn't list gives its brief's "Files you may touch", and a checkpoint run the app
      files it may fix. Elsewhere it changes nothing.
  sync
      Gets the latest of the working branch and switches to it, for a thread that only runs records.`;

// What the builder does about the status page: nothing. Only the coordinator rebuilds it, once a
// round's reports are in and at once for anything that waits on the user, so helpers finishing
// together never publish (or, in a local version, write) the same page at once (D-42). The one
// exception is a Claude version with no working branch (status.mjs, SOLO_PAGE_NOTE), said at the
// start and the finish.
let PAGE_NOTE = null;
PAGE_NOTE = "Leave the status page alone: the coordinator publishes it once this round's reports are in.";

// Whether several helpers share this one folder, as in a local version: then only changes to the
// piece's own plan files count as its own, and other helpers' edits are left alone.
let SHARED = null;
SHARED = false;

export class PieceError extends StatusError {}
const stop = (msg, code = 1) => {
  throw new PieceError(msg, code);
};

const BRANCH = /^(?!-)(?!.*\.\.)[A-Za-z0-9._/-]{1,100}$/;
const firstLine = (e) => String(e?.stderr || e?.message || e || '').trim().split('\n')[0];
// GitHub turning this copy away for its access (status.mjs, authRefused) is its own stop: trying again
// or rebasing can't fix it, so it says so, in the same words as the status script.
const unlessAccess = (root, e, kept) => {
  if (authRefused(`${e?.stderr || ''}${e?.stdout || ''}${e?.message || ''}`)) accessStop(root, kept);
};
const NO_BRANCH_NOTE = 'Nothing was pushed: only the user pushes here, so say so in your report.';

// Git in the project folder, only when it's a repo of its own (D-86): otherwise every call fails, as in a
// folder with no repo, so nothing is read from, committed to or pushed from a repo around it.
function gitIn(root) {
  if (!ownsRepo(root)) return () => { throw new Error(NOT_OWN_REPO); };
  return (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() }).trim();
}
const ok = (fn) => {
  try {
    fn();
    return true;
  } catch {
    return false;
  }
};

// The one branch pieces push to and hand work over on (guard.json's workingBranch; main if unset).
// Null means only the user pushes.
export function workingBranch(root) {
  const guard = readJson(join(root, 'launchwright', 'guard', 'guard.json'), {}) || {};
  const branch = 'workingBranch' in guard ? guard.workingBranch : 'main';
  if (branch === null) return null;
  if (typeof branch !== 'string' || !BRANCH.test(branch)) stop("The working branch in the guard's settings isn't a branch name, so nothing was recorded. Tell the coordinator.");
  return branch;
}

const hasOrigin = (git) => ok(() => git('remote', 'get-url', 'origin'));

// The paths with changes that aren't in a commit, read from git's own list. Read as git gives it,
// not trimmed: each entry starts with two status letters, either of which may be a space.
function changedPaths(root) {
  const list = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });
  const parts = list.split('\0');
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (entry.length < 4) continue;
    out.push(entry.slice(3));
    if (/^[RC]/.test(entry)) i++; // a rename or copy is followed by the path it came from
  }
  return out;
}
// Whether a path is one of the given plan paths, or inside one of them. A path with * or ? counts
// by the folder before it.
// A leading / or ./ is dropped, and . (or /) is the whole folder.
const norm = (p) => {
  const s = String(p).trim().replace(/\\/g, '/').replace(/^(\.?\/)+/, '');
  return s === '.' ? '' : s;
};
export function inPaths(path, files) {
  const p = norm(path);
  return files.some((f) => {
    if (typeof f !== 'string' || !f.trim()) return false;
    if (/^\.\/*$/.test(f.trim()) || /^\/+$/.test(f.trim())) return true;
    const base = norm(f).split(/[*?[]/)[0].replace(/\/+$/, '');
    return !base || p === base || p.startsWith(`${base}/`);
  });
}
// A piece's own changes and everyone else's. `files` null: every change is the piece's own. `skip`
// holds folders inside the piece's own where another piece is running now (P1.2's app/data/ inside
// P1.1's app/): changes there are that helper's.
function splitChanges(root, files, skip = []) {
  const all = changedPaths(root);
  if (!Array.isArray(files)) return { mine: all, others: [] };
  const isMine = (p) => inPaths(p, files) && !(skip.length && inPaths(p, skip));
  return { mine: all.filter(isMine), others: all.filter((p) => !isMine(p)) };
}
const listOf = (paths) => paths.slice(0, 10).map((p) => `  ${p}`).join('\n') + (paths.length > 10 ? `\n  and ${paths.length - 10} more` : '');

// Step 1 of start, and the sync command: this copy on the working branch, with everything newer
// from GitHub. Every way it gets past this step prints a line starting "Sync:".
export function sync(root, branch, log, files = null, skip = []) {
  if (branch === null) {
    log("Sync: skipped. There's no working branch here, so only the user pushes: this piece works on this copy as it is, one piece at a time, and nothing is pushed.");
    return;
  }
  const git = gitIn(root);
  if (!ok(() => git('rev-parse', '--is-inside-work-tree'))) stop("This project folder isn't a git repo, so there's nothing to sync. Nothing was recorded.");
  const { mine, others } = splitChanges(root, files, skip);
  if (mine.length) stop(`This copy has changes that aren't in a commit, so it can't safely take the latest:\n${listOf(mine)}\nCommit yours; leave the rest alone and report them. Nothing was recorded.`);
  const remote = hasOrigin(git);
  if (remote) {
    try {
      git('fetch', '-q', 'origin', branch);
    } catch (e) {
      unlessAccess(root, e, 'Nothing was recorded, and nothing here is lost.');
      stop(`Couldn't get the latest of ${branch} from GitHub (${firstLine(e)}). Nothing was recorded. Try once more; if it fails again, report it.`);
    }
  }
  let current = '';
  try {
    current = git('rev-parse', '--abbrev-ref', 'HEAD');
  } catch {
    current = '';
  }
  if (current !== branch) {
    const local = ok(() => git('rev-parse', '--verify', '-q', `refs/heads/${branch}`));
    if (!local && !remote) stop(`There's no ${branch} here to work on. Nothing was recorded.`);
    try {
      if (local) git('checkout', '-q', branch);
      else git('checkout', '-q', '-b', branch, '--track', `origin/${branch}`);
    } catch (e) {
      stop(`Couldn't switch to the working branch, ${branch} (${firstLine(e)}). Nothing was recorded.`);
    }
  }
  if (!remote) {
    log(`Sync: on ${branch}. There's no GitHub copy to sync with here.`);
    return;
  }
  if (others.length) {
    log(`Sync: on ${branch}. Other helpers' changes are in this folder, so it didn't take the latest from GitHub now; they're left as they are.`);
    return;
  }
  try {
    git('pull', '-q', '--rebase', 'origin', branch);
  } catch (e) {
    ok(() => git('rebase', '--abort'));
    unlessAccess(root, e, 'Nothing was recorded, and this copy is back as it was.');
    stop(`Couldn't bring ${branch} up to date (${firstLine(e)}). Nothing was recorded, and this copy is back as it was. Report it; don't push anything.`);
  }
  log(`Sync: on ${branch}, up to date with GitHub at ${git('rev-parse', '--short', 'HEAD')}.`);
}

// What the plan says about a piece: its own entry, its piece's for a fix (P2.3.fix1), or a
// checkpoint's for its run (C1.run), whose own files are its checkpoint folder and the lessons.
export function planEntry(plan, id) {
  const pieces = Array.isArray(plan.pieces) ? plan.pieces : [];
  const find = (pid) => pieces.find((p) => p && p.id === pid);
  if (find(id)) return find(id);
  const fix = /^(.+)\.fix(\d+)$/.exec(id);
  if (fix) {
    const base = planEntry(plan, fix[1]);
    if (base) return { ...base, id, title: base.title ? `${base.title} (fix ${fix[2]})` : null };
  }
  const runOf = /^(.+)\.run$/.exec(id);
  const cp = runOf && (Array.isArray(plan.checkpoints) ? plan.checkpoints : []).find((c) => c && c.id === runOf[1]);
  if (cp) return { id, title: null, phase: cp.phase ?? null, inputs: Array.isArray(cp.after) ? cp.after : [], files: [`project/checkpoints/${cp.id}/`, 'project/lessons.md'] };
  return null;
}

// The plan as the build follows it: project/plan.json, or the baseline when the plan file has no pieces.
function readPlan(root) {
  const plan = readJson(join(root, 'project', 'plan.json'), {}) || {};
  if (Array.isArray(plan.pieces) && plan.pieces.length) return plan;
  return loadProject(root).plan;
}

const STATE_WORDS = { running: 'is still running', failed: 'failed', blocked: 'is blocked' };

// Step 2 of start: every input done, and for each input at least one of the paths the plan gives it
// is there or in the history. The plan's paths are where a piece may work, not files it must leave
// behind, so one that moved or removed a file still passes. Returns the plan's entry for the piece.
export function handoff(root, id, opt, log = (s) => console.log(s)) {
  const plan = readPlan(root);
  const entry = planEntry(plan, id);
  let inputs;
  if (opt.inputs === 'none') inputs = [];
  else if (typeof opt.inputs === 'string') inputs = opt.inputs.split(',').map((s) => s.trim()).filter(Boolean);
  else if (entry) inputs = Array.isArray(entry.inputs) ? entry.inputs : [];
  else stop(`The plan has no piece called ${id}, so its inputs aren't known. Nothing was recorded. Give them with --inputs <id,id>, or --inputs none, as the brief's Inputs line says.`);
  const bad = inputs.filter((i) => typeof i !== 'string' || !ID.test(i));
  if (bad.length) stop(`These inputs aren't piece ids: ${bad.join(', ')}. Nothing was recorded.`);

  const git = gitIn(root);
  const inHistory = (f) => ok(() => {
    if (!git('log', '-1', '--format=%h', '--', f)) throw new Error('no history');
  });
  const missing = [];
  for (const input of inputs) {
    const rec = readJson(join(root, 'status', 'pieces', `${input}.json`));
    if (!rec) {
      missing.push(`${input} hasn't started`);
      continue;
    }
    if (rec.state !== 'done') {
      missing.push(`${input} ${STATE_WORDS[rec.state] || `isn't done (${rec.state})`}`);
      continue;
    }
    const files = planEntry(plan, input)?.files;
    const plain = (Array.isArray(files) ? files : []).filter((f) => typeof f === 'string' && f.trim() && !/[*?[\]]/.test(f));
    if (plain.length && !plain.some((f) => existsSync(join(root, f)) || inHistory(f))) {
      missing.push(`${input} is done, but none of its paths (${plain.join(', ')}) is here or in the history`);
    }
  }
  if (missing.length) stop(`Not starting ${id}: its inputs aren't all there.\n${missing.map((m) => `  ${m}`).join('\n')}\nNothing was recorded. Report this to the coordinator; don't ask the user.`);
  log(inputs.length ? `Handoff check: ${inputs.join(', ')} done, with their files.` : 'Handoff check: this piece needs nothing first.');
  return entry;
}

// Whether this copy holds a status record that GitHub doesn't have yet: what a turned-away push
// leaves behind. Then a rerun pushes it, instead of recording it twice.
function recordNotPushed(root, branch, file) {
  const git = gitIn(root);
  if (branch === null || !hasOrigin(git)) return false;
  const rel = `status/pieces/${file.split(/[\\/]/).pop()}`;
  let there = null;
  try {
    there = git('show', `refs/remotes/origin/${branch}:${rel}`);
  } catch {
    there = null;
  }
  return there !== readFileSync(file, 'utf8').trim();
}

// Step 1 of finish: on the working branch, with every change of the piece's committed.
function readyToFinish(root, branch, log, files, skip = []) {
  const git = gitIn(root);
  let current = '';
  try {
    current = git('rev-parse', '--abbrev-ref', 'HEAD');
  } catch {
    stop("This project folder isn't a git repo, so nothing was recorded.");
  }
  if (current === 'HEAD') stop(`This copy isn't on a branch, so nothing was recorded. Your work belongs on ${branch ?? "the project's own branch"}: report this rather than pushing it anywhere.`);
  if (branch !== null && current !== branch) {
    // A later thread may finish a piece (a checkpoint run, once the user has answered): it starts on
    // a branch of its own, so it syncs first, but only when that branch holds no work of its own.
    if (!hasOrigin(git)) stop(`This copy is on ${current}, not the working branch ${branch}, so nothing was recorded. Your work belongs on ${branch}: report this rather than pushing it anywhere else.`);
    try {
      git('fetch', '-q', 'origin', branch);
    } catch (e) {
      unlessAccess(root, e, 'Nothing was recorded, and nothing here is lost.');
      stop(`Couldn't get the latest of ${branch} from GitHub (${firstLine(e)}), so nothing was recorded. Try once more; if it fails again, report it.`);
    }
    const ahead = Number(git('rev-list', '--count', `refs/remotes/origin/${branch}..HEAD`));
    if (ahead !== 0) stop(`This copy is on ${current}, not the working branch ${branch}, and holds commits that aren't on ${branch}, so nothing was recorded. Your work belongs on ${branch}: report this rather than pushing it anywhere else.`);
    sync(root, branch, log, files, skip);
  }
  const { mine } = splitChanges(root, files, skip);
  if (mine.length) stop(`Some changes aren't in a commit yet, so the checks wouldn't run on the commit your report names:\n${listOf(mine)}\nCommit yours; leave the rest alone and report them, then run finish again. Nothing was recorded.`);
  // A go-in review's marker goes up in a push of its own, since the merge workflow reads only the
  // newest commit of each push: the finish's status commit mustn't ride along with it.
  if (branch !== null && git('log', '-1', '--format=%B').includes(MARKER) && hasOrigin(git)) {
    if (!ok(() => git('merge-base', '--is-ancestor', 'HEAD', `refs/remotes/origin/${branch}`))) {
      stop(`Your newest commit is the ${MARKER} marker, and it isn't pushed yet. Push it on its own first, so the merge workflow reads it, then run finish again. Nothing was recorded.`);
    }
  }
  return git('rev-parse', '--short', 'HEAD');
}

// A record of this piece that a run before this one wrote but never got into a commit (its commit
// failed, say on another helper's lock or a hook): it isn't the piece's work and it isn't recorded,
// so it's set back to what's committed and recorded again, once, by the steps that follow.
function setBackUncommittedRecord(root, id, log) {
  const git = gitIn(root);
  const rel = `status/pieces/${id}.json`;
  if (!ok(() => git('rev-parse', '--is-inside-work-tree'))) return;
  let st = '';
  try {
    st = git('status', '--porcelain', '--untracked-files=all', '--', rel);
  } catch {
    return;
  }
  if (!st) return;
  try {
    if (ok(() => git('cat-file', '-e', `HEAD:${rel}`))) git('checkout', '-q', 'HEAD', '--', rel);
    else {
      ok(() => git('rm', '-q', '--cached', '--', rel));
      rmSync(join(root, rel), { force: true });
    }
  } catch (e) {
    stop(`${id}'s record here isn't in a commit, and it couldn't be set back (${firstLine(e)}). Nothing was recorded. Try again later; if it fails again, report it.`);
  }
  log(`${id}'s record here never got into a commit (an earlier run stopped before its commit), so it's set back and recorded again now.`);
}

// The folders of the plan's other pieces (and checkpoint runs) that sit inside a piece's own paths,
// sorted by where that other piece stands:
//   running: another helper is working there right now (the piece, or a fix of it, is running), so
//     every commit there is theirs;
//   finished: the piece (or a fix of it) has a committed record and none is running, so commits
//     there up to its newest record are its own, checked by its own finish, and only later ones can
//     be this piece's. Each comes with the commits of those records.
// A folder whose piece hasn't started is neither: a reviewer or a checkpoint run edits inside other
// pieces' folders, and its own work there counts. A piece's own paths, and its base piece's for a
// fix (P1.1 for P1.1.fix1), aren't another's.
function othersInside(root, plan, id, ownPaths, folderOf) {
  const base = /^(.+)\.fix\d+$/.exec(id)?.[1];
  const dir = join(root, 'status', 'pieces');
  const git = gitIn(root);
  let names = [];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5));
  } catch {
    names = [];
  }
  const isFixOf = (n, pid) => n.startsWith(`${pid}.fix`) && /^\d+$/.test(n.slice(pid.length + 4));
  // The piece's own record and its fixes' records.
  const recordsOf = (pid) => [pid, ...names.filter((n) => isFixOf(n, pid))].filter((n) => existsSync(join(dir, `${n}.json`)));
  const candidates = [
    ...(Array.isArray(plan.pieces) ? plan.pieces : []).filter((p) => p && typeof p.id === 'string' && p.id !== id && p.id !== base).map((p) => ({ pid: p.id, files: p.files })),
    ...(Array.isArray(plan.checkpoints) ? plan.checkpoints : []).filter((c) => c && typeof c.id === 'string' && `${c.id}.run` !== id).map((c) => ({ pid: `${c.id}.run`, files: planEntry(plan, `${c.id}.run`)?.files })),
  ];
  const running = new Set();
  const finished = new Map();
  for (const { pid, files } of candidates) {
    const nested = [...new Set((Array.isArray(files) ? files : []).filter((f) => typeof f === 'string' && f.trim()).map(folderOf))]
      .filter((d) => d !== '.' && !ownPaths.includes(d) && ownPaths.some((o) => o === '.' || d.startsWith(`${o}/`)));
    if (!nested.length) continue;
    const records = recordsOf(pid);
    // Read from the last commit, since that's what its finish checked; a record with changes not in
    // a commit (a run whose commit failed) means that helper isn't done yet, so it counts as running.
    const stillRunning = (n) => {
      const rel = `status/pieces/${n}.json`;
      try {
        if (git('status', '--porcelain', '--untracked-files=all', '--', rel)) return true;
        return JSON.parse(git('show', `HEAD:${rel}`))?.state === 'running';
      } catch {
        return true;
      }
    };
    if (records.some(stillRunning)) {
      for (const d of nested) running.add(d);
      continue;
    }
    let last = '';
    try {
      last = records.length ? git('log', '-1', '--format=%H', '--', ...records.map((n) => `status/pieces/${n}.json`)) : '';
    } catch {
      last = '';
    }
    if (!last) continue;
    for (const d of nested) finished.set(d, [...(finished.get(d) || []), last]);
  }
  for (const d of running) finished.delete(d);
  return { running: [...running], finished };
}

// Runs one of the kit's scripts beside this one, with the project as its root.
function script(name, root, args = []) {
  const file = join(HERE, name);
  if (!existsSync(file)) return { status: 1, out: `${name} isn't in the kit's scripts.` };
  const r = spawnSync(process.execPath, [file, '--root', root, ...args], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, out: `${r.stdout || ''}${r.stderr || ''}`.trim() || (r.error ? r.error.message : '') };
}

const lastLine = (out) => out.split('\n').filter(Boolean).pop() || '';

// Runs one command. Throws PieceError (a StatusError) on a problem. `deps` lets tests replace the
// clock, the log and the folder it starts from.
export async function run(argv, deps = {}) {
  const log = deps.log || ((s) => console.log(s));
  const [cmd, ...rest] = argv;
  const { pos, opt } = parse(rest);
  if (!cmd || cmd === 'help' || cmd === '--help') return log(HELP);
  if (!['start', 'finish', 'sync'].includes(cmd)) stop(`Unknown command "${cmd}".\n\n${HELP}`, 2);
  const id = pos[0];
  if (cmd !== 'sync' && (!id || !ID.test(id))) stop('Give the piece id: letters, digits, dots, dashes or underscores (for example P1.2).', 2);

  const root = typeof opt.root === 'string' ? (existsSync(join(resolve(opt.root), 'launchwright', 'kit.json')) ? resolve(opt.root) : null) : findRoot(deps.cwd);
  if (!root) stop("This isn't a Launchwright project (there's no launchwright/kit.json here or above), so nothing was recorded.", 3);
  const branch = workingBranch(root);
  // Records with status.mjs, which commits and pushes; git trouble there comes back in plain words.
  const guarded = async (what, fn) => {
    try {
      await fn();
    } catch (e) {
      if (e instanceof StatusError) throw e;
      stop(`The status script couldn't record ${what} (${firstLine(e)}). Try once more; if it fails again, report it.`);
    }
  };
  const again = `run piece ${cmd}${id ? ` ${id}` : ''} again`;
  const record = (args) => guarded(args[0] === 'start' ? 'the start' : 'the finish', () => status([...args, '--root', root], { log, now: deps.now, cwd: root, again }));
  const pushRecord = (message) => guarded(message, () => pushBranch(root, branch, log, message, again));

  if (cmd === 'sync') {
    // A thread that only runs records: in a shared folder, nothing in it is its own.
    sync(root, branch, log, SHARED ? [] : null);
    return;
  }

  const plan = readPlan(root);
  const entry0 = planEntry(plan, id);
  // In a shared folder, the piece's own files: the plan's, and any --files adds (a piece the plan
  // doesn't list gives its brief's "Files you may touch"; a checkpoint run, the app files it may fix).
  // With neither, every change counts as its own.
  if (opt.files === true) stop('--files needs a value.', 2);
  const given = typeof opt.files === 'string' ? opt.files.split(',').map((s) => s.trim()).filter(Boolean).map((f) => {
    // A full path inside the project counts by where it sits in it, and one that names a real place
    // outside it is refused; any other leading / starts at the project's own folder.
    const outside = () => stop(`--files takes paths inside the project; ${f} isn't. Nothing was recorded.`, 2);
    let rel = f;
    if (isAbsolute(f)) {
      const full = resolve(f);
      if (full === root || full.startsWith(`${root}${sep}`)) rel = relative(root, full) || '.';
      else if (!existsSync(join(root, f)) && existsSync(full)) outside();
    }
    const n = norm(rel);
    if (n === '..' || n.startsWith('../') || n.includes('/../') || /^[A-Za-z]:/.test(n)) outside();
    return rel;
  }) : [];
  const planned = Array.isArray(entry0?.files) ? entry0.files : [];
  const own = SHARED ? (given.length || Array.isArray(entry0?.files) ? [...planned, ...given] : null) : null;
  const pieceFile = join(root, 'status', 'pieces', `${id}.json`);
  // In a shared folder, the folders inside this piece's own where another piece is running now:
  // their uncommitted changes are that helper's, left alone and never committed or pushed here.
  const folderOf = (f) => norm(f).split(/[*?[]/)[0].replace(/\/+$/, '') || '.';
  const ownPaths = Array.isArray(own) ? [...new Set(own.filter((f) => typeof f === 'string' && f.trim()).map(folderOf))] : null;
  const runningNested = ownPaths?.length ? othersInside(root, plan, id, ownPaths, folderOf).running : [];

  if (cmd === 'start') {
    for (const k of ['title', 'phase', 'model', 'inputs']) if (opt[k] === true) stop(`--${k} needs a value.`, 2);
    log(`Starting ${id}.`);
    setBackUncommittedRecord(root, id, log);
    sync(root, branch, log, own, runningNested);
    const runState = readJson(join(root, 'status', 'run.json'), {}) || {};
    if (runState.mode === 'paused' && runState.note === 'Paused by you') {
      // With no working branch, the records that resume the build still go in here, and this piece
      // then owns the page (status.mjs, SOLO_PAGE_NOTE).
      if (branch === null && SOLO_PAGE_NOTE) log(SOLO_PAGE_NOTE);
      stop('The user has paused Launchwright, so this piece doesn\'t start. Nothing was recorded.');
    }
    const before = readJson(pieceFile);
    if (before?.state === 'done') stop(`${id} is already done. A new try runs as a fix piece (${id}.fix1). Nothing was recorded.`);
    if (before?.state === 'running' && recordNotPushed(root, branch, pieceFile)) {
      // A start recorded here whose push was turned away: push it, without counting a second try.
      await pushRecord(`status: ${id} started`);
      log(`${id} has started (its start was already recorded here). Work in small steps; when it's done, run the brief's checks, then piece finish ${id}.`);
      if (branch === null && SOLO_PAGE_NOTE) log(SOLO_PAGE_NOTE);
      return;
    }
    const entry = handoff(root, id, opt, log);
    // Version 1 first (the build-plan skill, section 3): a piece that builds an idea from the Later
    // list (its plan entry names it in "later") starts only once version 1 is out (the v1-passed record),
    // and only for the one idea recorded as being built, which keeps it to one idea at a time.
    if (entry?.later) {
      if (!v1Status(root)) stop(`Not starting ${id}: it builds an idea from the Later list, and version 1 comes first. It starts once version 1 is out, sent to the stores or live on the web (the status script's v1-passed record). Nothing was recorded. Report this to the coordinator; don't ask the user.`);
      const state = laterRecord(root, entry.later);
      if (state !== 'building') stop(`Not starting ${id}: it builds "${entry.later}" from the Later list, and that isn't the idea being built (${state ? `it's recorded as ${state}` : "it isn't recorded yet"}). One idea at a time: the coordinator records it first with the status script's later "<the idea>" --state building, which refuses while another idea is being built. Nothing was recorded. Report this to the coordinator; don't ask the user.`);
    }
    const title = typeof opt.title === 'string' ? opt.title : typeof entry?.title === 'string' && entry.title.trim() ? entry.title : id;
    const phase = typeof opt.phase === 'string' ? opt.phase : typeof entry?.phase === 'string' && ID.test(entry.phase) ? entry.phase : null;
    await record(['start', id, '--title', title, ...(phase ? ['--phase', phase] : []), ...(typeof opt.model === 'string' ? ['--model', opt.model] : [])]);
    log(`${id} has started. Work in small steps; when it's done, run the brief's checks, then piece finish ${id}.`);
    if (branch === null && SOLO_PAGE_NOTE) log(SOLO_PAGE_NOTE);
    return;
  }

  // finish
  if (typeof opt.summary !== 'string' || !opt.summary.trim()) stop('Give --summary "<what was done, in plain words>". Nothing was recorded.', 2);
  log(`Finishing ${id}.`);
  setBackUncommittedRecord(root, id, log);
  const checked = readyToFinish(root, branch, log, own, runningNested);
  const piece = readJson(pieceFile);
  if (!piece) stop(`There's no record of ${id} starting: run piece start ${id} first. Nothing was recorded.`);
  if (piece.state === 'done') {
    // Finished here already: a turned-away push left it behind, or this is a second run. Work
    // committed after the finish was never checked, so it doesn't go up with this piece.
    const git = gitIn(root);
    const remote = branch !== null && hasOrigin(git);
    if (remote) ok(() => git('fetch', '-q', 'origin', branch));
    const recorded = git('log', '-1', '--format=%H', '--', `status/pieces/${id}.json`);
    if (!recorded) stop(`${id} is marked finished here, but that record isn't in a commit. Report this; don't push anything.`);
    // A merge that only brings GitHub's newer commits in, after a clash, is no new work of its own.
    // In a shared folder another helper's commits are theirs: only ones that touch this piece's own
    // files count (a path with * or ? by the folder before it).
    // Paths inside those that belong to another piece of the plan (P1.2's app/data/ inside P1.1's
    // app/) are left out while that piece runs, and count only for commits after its own newest
    // record once it has finished (see othersInside).
    const nested = ownPaths?.length ? othersInside(root, plan, id, ownPaths, folderOf) : { running: [], finished: new Map() };
    const notOnGitHub = remote ? ['--not', `refs/remotes/origin/${branch}`] : [];
    const leftOut = [...nested.running, ...nested.finished.keys()].map((p) => `:(exclude)${p}`);
    let newer = ownPaths && !ownPaths.length ? 0 : Number(git('rev-list', '--count', '--no-merges', `${recorded}..HEAD`, ...notOnGitHub, ...(ownPaths ? ['--', ...ownPaths, ...leftOut] : [])));
    for (const [folder, records] of nested.finished) {
      // Folders nested deeper (P1.4's app/data/cache/ inside P1.2's app/data/) are left out here:
      // a running one is its helper's, and a finished one is counted by its own turn of this loop.
      const inside = [...nested.running, ...nested.finished.keys()].filter((p) => p.startsWith(`${folder}/`)).map((p) => `:(exclude)${p}`);
      newer += Number(git('rev-list', '--count', '--no-merges', 'HEAD', `^${recorded}`, ...records.map((r) => `^${r}`), ...notOnGitHub, '--', folder, ...inside));
    }
    if (newer) stop(`${id} is already finished, and this copy has ${newer} newer commit${newer === 1 ? '' : 's'} since. New work goes in a fix piece (${id}.fix1), so the checks run on it. Nothing was recorded or pushed.`);
    // Taking in newer commits after a clash changed what goes up, so the kit's check runs again.
    const check = script('check-refs.mjs', root);
    if (check.status !== 0) stop(`The kit's check failed on ${checked}, so ${id}'s finish recorded here isn't pushed:\n${check.out.split('\n').slice(-30).join('\n')}\nNothing was pushed. Report it; don't push anything.`);
    log(`The kit's check passed on ${checked}: ${lastLine(check.out)}`);
    // Pushed only when the record itself isn't on GitHub yet: in a shared folder another helper may
    // have pushed it already, and their own newer commits are theirs to push.
    if (remote && !ok(() => git('merge-base', '--is-ancestor', recorded, `refs/remotes/origin/${branch}`))) await pushRecord(`status: ${id} done`);
    else log(`${id} was already recorded as finished${remote ? ' and pushed' : ' here'}.`);
  } else {
    const check = script('check-refs.mjs', root);
    if (check.status !== 0) stop(`The kit's check failed on ${checked}, so ${id} isn't marked finished:\n${check.out.split('\n').slice(-30).join('\n')}\nFix it, commit, and run finish again. If it can't be fixed in this piece, record it with the status script's fail or block command.`);
    log(`The kit's check passed on ${checked}: ${lastLine(check.out)}`);
    await record(['finish', id, '--summary', opt.summary]);
  }
  const head = gitIn(root)('rev-parse', '--short', 'HEAD');
  const where = branch ?? gitIn(root)('rev-parse', '--abbrev-ref', 'HEAD');
  log(branch === null && SOLO_PAGE_NOTE ? SOLO_PAGE_NOTE : PAGE_NOTE);
  if (branch === null) log(NO_BRANCH_NOTE);
  log(`${id} is finished. Last commit: ${head} on ${where}. Quote the check's line above in your report.`);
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
