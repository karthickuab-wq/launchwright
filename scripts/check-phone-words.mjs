#!/usr/bin/env node
// The phone-words check (spec section 13). Every line the user sees is written as a quoted line,
// starting with ">", in the plugin's skills, agents and kit templates (the front door's rule).
// In those lines it finds what doesn't belong on a phone screen for someone who doesn't write code:
// - slash commands, such as /plugin (the Claude phone app can't run them)
// - file paths and file names, such as launchwright/kit.json or app.json
// - git words, such as commit, push, branch, merge, pull request or repo
// - code: anything in backticks, command-line flags, environment names, and command-line tools
//
// Web addresses are fine (a Where line names a website). A git word inside double quotes is fine
// too, because it's a label on the user's screen that they need to find, such as
// "All repositories" or "Merge pull request".
//
// Usage: node scripts/check-phone-words.mjs [--root <folder>]
// Exit code: 0 all good, 1 problems (each is listed), 2 nothing to check or a usage mistake.
// Plain Node 20+, no packages.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk } from './check-refs.mjs';

export const FOLDERS = ['skills', 'agents', 'templates'];

// Web addresses: a scheme, or a host on a known top-level domain, with any path after it.
const WEB = /\bhttps?:\/\/[^\s)>\]]+|(?<![\w.@/-])(?:[\w-]+\.)+(?:com|dev|ai|io|org|net|app|co|uk|us|me|page|store|google)\b(?:\/[^\s)>\],;]*)?|\bntfy\.sh\b(?:\/[^\s)>\],;]*)?/gi;
const FILE_EXT = 'md|mjs|cjs|js|jsx|ts|tsx|json|ya?ml|sh|env|lock|html|css|txt|plist|gradle|xml|toml|ini|log|py|rb|swift|kt|java';
// Names such as Node.js and Next.js are product names, not files (still jargon, but not this check's business).
const TECH_NAME = /^[A-Z][A-Za-z]*\.js$/;
const CHECKS = [
  { kind: 'a command-line tool', re: /\b(?:npm|npx|yarn|pnpm|brew|curl|sudo|eas|git)\b(?=\s+[a-z-])|\bnode\s+[\w./-]+/g },
  // A path: a ./ ../ ~/ .folder/ or / start with another slash, or a trailing slash, or a file name at the end.
  { kind: 'a file path', re: new RegExp(`(?<![\\w.:/@-])(?:\\.{1,2}\\/|~\\/|\\.[a-z][\\w-]*\\/|\\/(?=[\\w.-]+\\/))[\\w.@/-]*|(?<![\\w.:/@-])[\\w.@-]+\\/(?:[\\w.@-]+\\/)*(?:[\\w@-]+\\.(?:${FILE_EXT})\\b|(?=[\\s,.;:)!?]|$))`, 'g') },
  { kind: 'a file name', re: new RegExp(`(?<![\\w/@-])(?:[\\w-]+)?\\.(?:${FILE_EXT}|claude|github|eas|git|gitignore)\\b(?!\\.\\w)`, 'g') },
  { kind: 'a slash command', re: /(?<![\w./:)\]-])\/[a-z][\w:-]*/g },
  { kind: 'code', re: /`[^`]*`?/g },
  { kind: 'a command-line flag', re: /(?<![\w-])--[a-z][\w-]*/g },
  { kind: 'code', re: /&&|\|\||=>|\$\{|\$\(|\(\)/g },
  { kind: 'an environment name', re: /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/g },
];
// Git words, matched as whole words in any case, except PR, HEAD and SHA, which only count in capitals.
const GIT_WORDS = [
  /\bgit\b/gi,
  /\bcommit(?:s|ted|ting)?\b/gi,
  /\bpush(?:es|ed|ing)?\b(?!\s+notifications?\b)/gi,
  /\bpull(?:ed|ing)?\b(?=\s+(?:request|from|the latest|origin)\b)|\bpull requests?\b/gi,
  /\bPRs?\b/g,
  /\bmerg(?:e|es|ed|ing)\b/gi,
  /\brebas(?:e|es|ed|ing)\b/gi,
  /\bbranch(?:es)?\b/gi,
  /\bdiffs?\b/gi,
  /\bHEAD\b/g,
  /\bSHA\b/g,
  /\brepos?\b|\brepositor(?:y|ies)\b/gi,
];

// The lines the user sees in one Markdown file: { line, text }, outside code blocks.
export function userLines(text) {
  const lines = [];
  let fenced = false;
  let computer = 0; // inside a block only the computer versions (Antigravity, Codex) ship, which this check doesn't cover
  text.split('\n').forEach((line, i) => {
    if (/^\s*<!-- for:(local|antigravity|openai) -->\s*$/.test(line)) { computer++; return; }
    if (computer && /^\s*<!-- \/for:(local|antigravity|openai) -->\s*$/.test(line)) { computer--; return; }
    if (computer) return;
    if (/^\s*```/.test(line)) { fenced = !fenced; return; }
    if (fenced) return;
    const m = line.match(/^\s*>\s?(.*)$/);
    if (m) lines.push({ line: i + 1, text: m[1] });
  });
  return lines;
}

// What one user line holds that doesn't belong there: a list of { kind, text }.
export function findings(line) {
  const found = [];
  const seen = new Set();
  const add = (kind, text) => { const key = `${kind}|${text}`; if (!seen.has(key)) { seen.add(key); found.push({ kind, text }); } };
  const blank = (s, re) => s.replace(re, (m) => ' '.repeat(m.length));
  let rest = blank(line, WEB);
  for (const { kind, re } of CHECKS) {
    for (const m of rest.matchAll(re)) if (m[0].trim() && !TECH_NAME.test(m[0].trim())) add(kind, m[0].trim());
    rest = blank(rest, re);
  }
  // Text in double quotes names a label on the user's screen, so git words in it are allowed.
  const unquoted = blank(rest, /"[^"]*"|“[^”]*”/g);
  for (const re of GIT_WORDS) for (const m of unquoted.matchAll(re)) add('a git word', m[0]);
  return found;
}

export function check(root) {
  const files = FOLDERS.flatMap((f) => walk(root, f)).filter((f) => f.endsWith('.md'));
  const problems = [];
  let count = 0;
  for (const file of files) {
    for (const { line, text } of userLines(readFileSync(join(root, file), 'utf8'))) {
      count++;
      for (const { kind, text: what } of findings(text)) problems.push(`${file}:${line}: ${kind}, "${what}"`);
    }
  }
  return { files, count, problems };
}

function main(argv) {
  let root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root' && argv[i + 1]) root = resolve(argv[++i]);
    else { console.log('Usage: node scripts/check-phone-words.mjs [--root <folder>]'); return 2; }
  }
  if (!FOLDERS.some((f) => existsSync(join(root, f)))) {
    console.log(`Nothing to check: ${root} has none of ${FOLDERS.join(', ')}.`);
    return 2;
  }
  const { files, count, problems } = check(root);
  if (!count) {
    console.log(`No lines the user sees were found in ${files.length} files. Every line the user sees starts with ">", so this check would miss them all; it fails rather than pass on nothing.`);
    return 1;
  }
  if (problems.length) {
    console.log(`${problems.length} thing${problems.length === 1 ? '' : 's'} in the lines the user sees that don't belong on a phone (spec section 13). Say it in plain words; put a screen label in double quotes:`);
    for (const p of problems) console.log(`  ${p}`);
    return 1;
  }
  console.log(`Phone words ok: ${count} lines the user sees, in ${files.length} files.`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
