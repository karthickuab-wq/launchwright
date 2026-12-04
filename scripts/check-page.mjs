#!/usr/bin/env node
// Checks a page Launchwright publishes for the user the way a strict page viewer opens it (D-83):
// some phone viewers never run a page's script, and where a script
// does run, its storage and its history can throw and nothing may load from the network. So a page
// must show its content and move between its screens with no script at all, and say which version
// it is, so a user can tell a stale copy.
//
// A false refusal of a page that works is worse than a missed edge case, since the skills say to fix
// the page until it passes and never the check: so where it can't tell, it doesn't refuse.
//
// It refuses a page when:
// - anything would load from the network or leave the page by itself: a script, a stylesheet, a
//   picture, a frame, a font or an SVG image from an address, every srcset entry, a preconnect or
//   prefetch link, a <base> elsewhere, a link with ping, an <iframe srcdoc> that loads an address,
//   CSS url() or @import, a form that sends to an address, a meta refresh to one; in a script, fetch,
//   XMLHttpRequest, sendBeacon, EventSource, WebSocket or import() (looked for with its strings and
//   comments blanked), a module's import statements, and an address set in a .src, location or
//   written in with innerHTML (read from the code, never run)
// - a tap needs a script: an on…= attribute, a javascript: link, a data-go or data-act without a
//   plain link, role="button" on anything but a link or a summary, or a <button> that isn't one of
//   the extras a page may add on top (data-copy, data-copyall, data-save, data-send, data-extra);
//   an extra must have its no-script way spelled out on the page, which the skills' checklist asks
// - a link inside the page (href="#…") leads to nothing on it ("#" and "#top" go to the top, and pass,
//   unless a data-go tap uses one as its plain link; so does "#!"). A <button> with popovertarget, or
//   in a <form method="dialog">, works with no script
// - the page shows next to nothing without its script: under 40 letters besides the version stamp,
//   once the CSS's display rules are applied on a phone 390 pixels wide with no screen named (it says
//   so when screens shown only by :target are the reason, and when body or html itself is hidden).
//   A display rule it can't read (:has(), :is(), nesting, an escaped class, a media query it can't
//   tell) turns the CSS part off
// - there's no visible version stamp: an element with data-page-version and a digit in its text
// - its inline script can't be read (compiled first, without running), or stops on blocked storage,
//   history or the network (it runs in Node's vm against a stand-in page where every element is empty
//   and every call does nothing; reading localStorage itself counts, as the strict viewer throws on
//   the read, and so does typeof localStorage, found in the code since vm can't make it throw); a
//   module runs too, with its export keywords taken out, unless it has import statements. Then every
//   callback it handed over (load and DOMContentLoaded, taps, timers, observers) runs once, 50 ms
//   each, and only blocked storage, history or the network there counts: a loop or an error on the
//   stand-in's empty values doesn't, nor does a SyntaxError thrown while running (JSON.parse of "").
//   A promise the page lets fail with nothing to catch it (an async function, a .then) is caught here
//   and judged the same way, so it never stops the check itself
//
// HTML comments are dropped first: a commented-out tag is neither refused nor run.
//
// Usage: node check-page.mjs <page.html> [<page.html> ...]   (each page in a process of its own, with
//        a memory limit and a 20-second limit: checkPageGuarded)
//        import { checkPage } from './check-page.mjs'; checkPage(html) -> [problems]   (in this process,
//        for the kit's own generated pages)
// Exit code: 0 every page passes, 1 problems (each listed), 2 a usage mistake. Plain Node 20+, no packages.

import vm from 'node:vm';
import { promiseHooks } from 'node:v8';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The stamp every page generator puts on its page, so a user can tell a stale copy: when it was made,
// in the user's time zone where it's known, and a short code from the page's own content, so two
// builds in the same minute still differ when anything on the page did. The element that holds it
// carries data-page-version.
export const STAMP = '%%LW-PAGE-STAMP%%';
export function pageStamp(content, { now = Date.now(), tz } = {}) {
  let zone = 'UTC';
  try { if (tz) { new Intl.DateTimeFormat('en-US', { timeZone: tz }); zone = tz; } } catch { zone = 'UTC'; }
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  const code = createHash('sha256').update(String(content)).digest('hex').slice(0, 6);
  // Both stamps name their time zone: the user's where it's known (--tz), and UTC said plainly otherwise.
  const label = zone === 'UTC' ? 'UTC' : parts.timeZoneName || zone;
  const time = `${parts.hour}:${parts.minute} ${parts.dayPeriod} ${label}`;
  return { full: `Updated ${parts.month} ${parts.day}, ${parts.year}, ${time} · version ${code}`, short: `updated ${parts.month} ${parts.day}, ${time} · ${code}`, code };
}
// Puts the stamp in every place a page marked with STAMP (the full one) or STAMP + ':short'.
export function stampPage(html, opts) {
  const s = pageStamp(html, opts);
  return html.split(`${STAMP}:short`).join(s.short).split(STAMP).join(s.full);
}

export const EXTRAS = ['data-copy', 'data-copyall', 'data-save', 'data-send', 'data-extra'];
const REMOTE = /^\s*(?:https?:)?\/\//i;
// The addresses in a srcset (or imagesrcset), one per entry.
const srcsetUrls = (v) => (v || '').split(',').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean);

// A tag's attributes. A quoted value is read whole with its name, so a word inside another attribute's
// value (title="not hidden") is never taken for an attribute.
const attrsOf = (tag) => {
  const out = {};
  const inner = tag.replace(/^<\/?[a-zA-Z][\w:-]*/, '').replace(/\/?>\s*$/, '');
  for (const m of inner.matchAll(/"[^"]*"|'[^']*'|([^\s"'=\/>]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g)) {
    if (m[1] === undefined) continue;
    const k = m[1].toLowerCase();
    if (!(k in out)) out[k] = m[2] === undefined ? '' : m[2].replace(/^["']|["']$/g, '');
  }
  return out;
};
// The page with its HTML comments gone, outside scripts and styles: a commented-out tag is neither
// refused nor run.
const withoutComments = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?(?:-->|$)/gi, (m) => (m.startsWith('<!--') ? '' : m));
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, 'x').replace(/\s+/g, ' ').trim();

// The page as a viewer with no script shows it: no scripts, styles, templates, comments or hidden parts.
function withoutScript(html) {
  let h = withoutComments(html).replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, '');
  // Drop each element marked hidden with everything inside it, up to its own closing tag (counting the
  // same-named tags nested in it). One with no closing tag loses only its tag.
  const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  for (let guard = 0; guard < 500; guard++) {
    TAG.lastIndex = 0;
    let open = null;
    for (const m of h.matchAll(TAG)) if (!m[1] && 'hidden' in attrsOf(m[0])) { open = m; break; }
    if (!open) break;
    const name = open[2].toLowerCase();
    const start = open.index;
    let end = start + open[0].length;
    if (!VOID.has(name) && !/\/\s*$/.test(open[3])) {
      const re = new RegExp(`<(/?)${name}\\b(?:"[^"]*"|'[^']*'|[^'">])*>`, 'gi');
      re.lastIndex = end;
      let depth = 1;
      for (let m; (m = re.exec(h));) {
        depth += m[1] ? -1 : 1;
        if (!depth) { end = m.index + m[0].length; break; }
      }
    }
    h = h.slice(0, start) + h.slice(end);
  }
  return h;
}

// A stand-in for anything on the page: every property is another stand-in, every call returns one,
// lists are empty, and it reads as an empty string. Any function handed to it (a listener, a forEach
// callback, el.onclick = …) goes in sink, so the check can run it afterwards.
function standIn(sink) {
  const f = function () {};
  return new Proxy(f, {
    get(t, k) {
      if (k === Symbol.iterator) return function* () {};
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'length') return 0;
      if (k === 'then') return undefined;
      return standIn(sink);
    },
    apply: (t, self, args) => { for (const a of args) if (typeof a === 'function') sink.push(a); return standIn(sink); },
    construct: (t, args) => { for (const a of args) if (typeof a === 'function') sink.push(a); return standIn(sink); },
    set: (t, k, v) => { if (typeof v === 'function') sink.push(v); return true; },
    has: () => true,
  });
}

// A script's code with its comments gone and the inside of every string, template and regex-free
// literal blanked to spaces, the same length, so a search for an API name or an import statement
// never matches words inside a string ("then import 'more'"), and an index still points into the code.
// A regex literal is skipped whole, so the quote in /"/g doesn't start a string. With keepStrings, only
// the comments go, for the checks that read an address written in a string.
function codeOnly(code, { keepStrings = false } = {}) {
  let out = '';
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  // A slash starts a regex after an operator, an opening bracket, a keyword like return, or nothing.
  const regexCanStart = () => {
    let k = out.length - 1;
    while (k >= 0 && /\s/.test(out[k])) k--;
    if (k < 0 || /[(,=:[!&|?{};+\-*%<>~^]/.test(out[k])) return true;
    return /\b(?:return|typeof|instanceof|case|do|else|in|of|new|delete|void|throw|yield|await)$/.test(out.slice(Math.max(0, k - 11), k + 1));
  };
  for (let i = 0; i < code.length;) {
    const c = code[i];
    const two = code.slice(i, i + 2);
    if (two === '//') { const j = code.indexOf('\n', i); const end = j < 0 ? code.length : j; out += ' '.repeat(end - i); i = end; }
    else if (two === '/*') { const j = code.indexOf('*/', i + 2); const end = j < 0 ? code.length : j + 2; out += blank(code.slice(i, end)); i = end; }
    else if (c === '`') {
      // A template's text is blanked, but each ${…} in it is code, read the same way.
      let j = i + 1;
      out += c;
      let text = '';
      while (j < code.length && code[j] !== '`') {
        if (code[j] === '\\') { text += code.slice(j, j + 2); j += 2; continue; }
        if (code.startsWith('${', j)) {
          let depth = 1;
          let k = j + 2;
          for (; k < code.length && depth; k++) depth += code[k] === '{' ? 1 : code[k] === '}' ? -1 : 0;
          out += (keepStrings ? text : blank(text)) + '${' + codeOnly(code.slice(j + 2, k - 1), { keepStrings }) + (depth ? '' : '}');
          text = '';
          j = k;
          continue;
        }
        text += code[j++];
      }
      out += (keepStrings ? text : blank(text)) + (j < code.length ? c : '');
      i = j + 1;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < code.length && code[j] !== c) j += code[j] === '\\' ? 2 : 1;
      const inside = code.slice(i + 1, j);
      out += c + (keepStrings ? inside : blank(inside)) + (j < code.length ? c : '');
      i = j + 1;
    } else if (c === '/' && regexCanStart()) {
      let j = i + 1;
      let cls = false;
      while (j < code.length && code[j] !== '\n' && (cls || code[j] !== '/')) {
        if (code[j] === '\\') j++;
        else if (code[j] === '[') cls = true;
        else if (code[j] === ']') cls = false;
        j++;
      }
      if (code[j] !== '/') { out += c; i++; continue; } // not a regex after all: a lone slash
      const body = code.slice(i + 1, j);
      j++;
      while (j < code.length && /[a-z]/i.test(code[j])) j++;
      out += keepStrings ? code.slice(i, j) : `/${blank(body)}/${code.slice(i + body.length + 2, j)}`;
      i = j;
    } else { out += c; i++; }
  }
  return out;
}
// The import and export … from statements in a module, with what each loads: found in the code with
// its strings blanked, read from the code itself.
function importsOf(code) {
  const bare = codeOnly(code);
  const out = [];
  for (const m of bare.matchAll(/(?:^|[;}\n])\s*(?:import\s*(?:[\w$*{}\s,]+?\s*from\s*)?|export\s*(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*)(["'])/g)) {
    const at = m.index + m[0].length;
    const end = code.indexOf(m[1], at);
    if (end > at) out.push(code.slice(at, end));
  }
  return out;
}
const STORAGE = new Set(['localStorage', 'sessionStorage', 'indexedDB', 'caches']);
// A blocked use: storage, history or the network thrown at, or a bare storage name (the stand-in
// leaves those undefined, since vm can't make a global name itself throw).
const isBlocked = (e) => !!e && (e.name === 'SecurityError' || (e.name === 'ReferenceError' && /^(localStorage|sessionStorage|indexedDB|caches) is not defined/.test(e.message || '')));
const blockedText = (e) => (e.name === 'SecurityError' ? e.message : 'Storage is blocked here');

// Runs one callback handed over by the page, inside its context, with a short time limit each.
const RUN = `globalThis.__run = function (i) {
  try { const r = __cbs[i].call(__ev, __ev); if (r && typeof r.then === 'function') r.then(null, (e) => { __errs.push(e); }); }
  catch (e) { __errs.push(e); }
};`;

// A module's export keywords taken out, so it runs as plain code: "export const a" is "const a",
// "export default x" is "void x", and "export { a }" goes. Found in the code with its strings blanked.
function withoutExports(code) {
  const bare = codeOnly(code);
  const cuts = [];
  for (const m of bare.matchAll(/(^|[;}\n])(\s*)export\b(\s*\{[^}]*\}\s*;?|\s+default\b\s*|\s+(?=(?:const|let|var|function|class|async)\b))/g)) {
    const at = m.index + m[1].length + m[2].length;
    cuts.push([at, at + 'export'.length + m[3].length, /default/.test(m[3]) ? 'void ' : '']);
  }
  let out = code;
  for (const [from, to, put] of cuts.reverse()) out = out.slice(0, from) + put + out.slice(to);
  return { code: out, changed: cuts.length > 0 };
}
// typeof localStorage (or sessionStorage) reads it, and the strict viewer throws on that read; vm
// can't make a bare name throw, so it's found in the code instead, unless a try around it catches it.
function typeofStorage(code) {
  const bare = codeOnly(code);
  const re = /\btypeof\s*\(?\s*(?:(?:window|self|globalThis)\s*\.\s*)?(localStorage|sessionStorage)\b/g;
  for (const m of bare.matchAll(re)) {
    // The blocks open at this point, and whether any is a try block.
    const stack = [];
    for (let i = 0; i < m.index; i++) {
      if (bare[i] === '{') stack.push(/\btry\s*$/.test(bare.slice(Math.max(0, i - 12), i)));
      else if (bare[i] === '}') stack.pop();
    }
    if (!stack.includes(true)) return m[1];
  }
  return null;
}

// Promises the page lets fail with nothing to catch them (an async main(), a .then that throws). Node
// would report them only after the check has returned, and stop the process. So while a script runs,
// promises made are noted (only the first 10,000, to keep a loop of them small; a loop that runs away
// can still stop Node's own time limit, which is why the command checks each page in a process of its
// own: checkPageGuarded, below), and one counts
// as caught once a reaction on it (a .then, a catch, an await) has run after it settled. sweep() then
// hands each settled one with none a catch of its own, made with the real then the context started
// with (a page may replace Promise.prototype.then), which puts its error with the rest; and lets the
// context's queue run, each with a short time limit. So it's judged like any other run-time error and
// never reaches Node.
const WATCH_MAX = 10000;
// Past that many, a promise isn't noted, so one that fails unseen would still reach Node after the check,
// as would one whose catch couldn't be attached: for those pages, a listener stays until Node has
// reported them, and drops what came from the page's
// own Promise; anything else it hands back to Node as an error, as Node would.
const latePromises = new Set();
let lateListener = null;
function dropLate(PagePromise) {
  latePromises.add(PagePromise);
  if (lateListener) return;
  const done = () => { process.off('unhandledRejection', lateListener); lateListener = null; latePromises.clear(); };
  lateListener = (reason, p) => {
    if ([...latePromises].some((C) => p instanceof C)) return;
    done();
    throw reason;
  };
  process.on('unhandledRejection', lateListener);
  setImmediate(done).unref();
}
// Made under a name new for each run, so a page can't reach it or guess it.
const catchCode = (name) => `Object.defineProperty(globalThis, '${name}', { value: (function (then, errs) {
  return function (p) { then.call(p, null, function (e) { errs[errs.length] = e; }); };
})(Promise.prototype.then, __errs), writable: false, configurable: false });`;
function watchRejections(ctx) {
  const seen = new Map();
  const parentOf = new WeakMap();
  let quiet = false;
  let ready = false;
  let full = false;
  let failed = false;
  let PagePromise = null;
  const name = `__lw${randomBytes(6).toString('hex')}`;
  const stop = promiseHooks.createHook({
    init(p, parent) {
      if (quiet) return;
      if (seen.size >= WATCH_MAX) { full = true; return; }
      seen.set(p, { done: false, caught: false });
      if (parent) parentOf.set(p, parent);
    },
    before(c) { const s = seen.get(parentOf.get(c)); if (s && s.done) s.caught = true; },
    settled(p) { if (quiet) return; const s = seen.get(p); if (s) s.done = true; },
  });
  // Made right after the context, before any of the page's code runs.
  const start = () => {
    PagePromise = vm.runInContext('Promise', ctx);
    try { vm.runInContext(catchCode(name), ctx); } catch (e) { failed = true; throw e; }
    ready = true;
  };
  const sweep = () => {
    if (!ready) return;
    for (let round = 0; round < 3; round++) {
      const lone = [...seen].filter(([, s]) => s.done && !s.caught);
      if (!lone.length) return;
      quiet = true;
      try {
        for (const [p, s] of lone) {
          s.caught = true;
          ctx[`${name}p`] = p;
          // If the catch can't be attached, Node would report this one after the check: drop it then.
          try { vm.runInContext(`${name}(${name}p)`, ctx, { timeout: 50 }); } catch { failed = true; }
        }
        delete ctx[`${name}p`];
      } finally { quiet = false; }
      try { vm.runInContext('0', ctx, { timeout: 50 }); } catch { /* the queue's own errors are the stand-in's */ }
    }
  };
  return { start, sweep, stop: () => { try { sweep(); } finally { stop(); if ((full || failed) && PagePromise) dropLate(PagePromise); } } };
}

function runScripts(html) {
  const problems = [];
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const [, attrs, original] of scripts) {
    const a = attrsOf(`<s ${attrs}>`);
    const module = /module/i.test(a.type || '');
    if ('src' in a || (a.type && !module && !/^(text|application)\/(java|ecma)script$/i.test(a.type.trim()))) continue;
    // A module with import statements isn't run (what it imports isn't here): the checks on its
    // imports and API names still apply. One with exports runs with the export keywords taken out.
    if (module && /(?:^|[;}\n])\s*import\s*[\w$*{"'`]/.test(codeOnly(original))) continue;
    const stripped = module ? withoutExports(original) : { code: original, changed: false };
    const code = module ? `(async () => {\n${stripped.code.replace(/\bimport\.meta\b/g, '({ url: "" })')}\n})().then(null, (e) => { __errs.push(e); });` : original;
    // Read it first: only a script that can't be read at all is refused for that. A SyntaxError thrown
    // while it runs (JSON.parse on the stand-in's empty text) is the stand-in's, not the page's.
    try { new vm.Script(code); } catch (e) {
      if (e && e.name === 'SyntaxError' && !stripped.changed) problems.push(`its script can't be read: ${e.message}`);
      continue;
    }
    const tq = typeofStorage(original);
    if (tq) problems.push(`its script stops when storage, history and the network are blocked: typeof ${tq} reads storage, which the strict viewer blocks`);
    const sink = [];
    const blocked = (what) => () => { const e = new Error(`${what} is blocked here`); e.name = 'SecurityError'; throw e; };
    const keep = (fn) => { if (typeof fn === 'function') sink.push(fn); return 0; };
    const ctx = {
      document: standIn(sink), navigator: standIn(sink), location: standIn(sink), screen: standIn(sink),
      setTimeout: keep, clearTimeout: () => {}, setInterval: keep, clearInterval: () => {},
      requestAnimationFrame: keep, queueMicrotask: keep, addEventListener: (type, fn) => keep(fn), removeEventListener: () => {},
      matchMedia: () => standIn(sink), getComputedStyle: () => standIn(sink), scrollTo: () => {},
      IntersectionObserver: function (fn) { keep(fn); return standIn(sink); }, MutationObserver: function (fn) { keep(fn); return standIn(sink); }, ResizeObserver: function (fn) { keep(fn); return standIn(sink); },
      console: { log() {}, warn() {}, error() {} },
      fetch: blocked('The network'), XMLHttpRequest: blocked('The network'), WebSocket: blocked('The network'), EventSource: blocked('The network'),
      history: { pushState: blocked('History'), replaceState: blocked('History'), back: blocked('History'), go: blocked('History') },
      __cbs: sink, __ev: standIn(sink), __errs: [],
    };
    // window.localStorage throws on the read itself, as the strict viewer's does; a bare localStorage is
    // left undefined, and isBlocked reads that ReferenceError as storage blocked.
    // "localStorage" in window holds, as in a real browser, so a page that checks first still reads it.
    const win = new Proxy(ctx, { get: (t, k) => { if (STORAGE.has(k)) blocked('Storage')(); return t[k]; }, has: (t, k) => STORAGE.has(k) || k in t });
    ctx.window = win;
    ctx.self = win;
    ctx.globalThis = win;
    const watch = watchRejections(ctx);
    try {
      let thrown;
      try {
        vm.createContext(ctx, { microtaskMode: 'afterEvaluate' });
        watch.start();
        vm.runInContext(code, ctx, { timeout: 2000 });
      } catch (e) { thrown = e; }
      // Only a blocked use counts: a stand-in's empty values can trip a script, or keep a loop going,
      // in ways the real page never would. So any other error, thrown or let fail in a promise, doesn't
      // stop the handlers from running next, as they would on the real page.
      watch.sweep();
      const stopped = isBlocked(thrown) ? thrown : ctx.__errs.find(isBlocked);
      if (stopped) {
        problems.push(`its script stops when storage, history and the network are blocked: ${blockedText(stopped)}`);
        continue;
      }
      // The page's own on… handlers (window.onload = …), then every callback it handed over, each once,
      // with 50 ms each and about a second in all.
      for (const [k, v] of Object.entries(ctx)) if (/^on[a-z]+$/.test(k) && typeof v === 'function') sink.push(v);
      ctx.__errs.length = 0;
      try { vm.runInContext(RUN, ctx); } catch { continue; }
      const until = Date.now() + 1000;
      for (let i = 0; i < sink.length && i < 300 && Date.now() < until; i++) {
        try { vm.runInContext(`__run(${i})`, ctx, { timeout: 50 }); } catch { /* a timeout or a stand-in's error: not the page's fault */ }
      }
      watch.sweep();
      const bad = ctx.__errs.find(isBlocked);
      if (bad) problems.push(`a tap or load handler in its script stops when storage, history and the network are blocked: ${blockedText(bad)}`);
    } finally { watch.stop(); }
  }
  return problems;
}

// What shows with no script: the page's elements as a tree, the CSS's display rules applied with a
// small selector matcher (types, classes, ids, attributes, :target, :not(), the first/last/only child
// and of-type pseudo-classes, and all four combinators; any other pseudo-class never matches, and a
// rule on a pseudo-element never hides an element), and no screen named in the address.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const CLOSES_P = /^(?:address|article|aside|blockquote|details|dialog|div|dl|fieldset|figure|footer|form|h[1-6]|header|hr|main|menu|nav|ol|p|pre|section|table|ul)$/;
function tree(html) {
  const root = { name: '#root', a: {}, kids: [], parent: null };
  let cur = root;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g)) {
    if (m[4] !== undefined) { cur.kids.push({ text: m[4] }); continue; }
    const name = m[2].toLowerCase();
    if (m[1]) {
      let n = cur;
      while (n !== root && n.name !== name) n = n.parent;
      if (n !== root) { n.closed = true; cur = n.parent; }
      continue;
    }
    // A block opened inside a <p> that was never closed closes it first, as a browser does.
    if (cur.name === 'p' && CLOSES_P.test(name)) cur = cur.parent;
    const el = { name, a: attrsOf(m[0]), kids: [], parent: cur };
    cur.kids.push(el);
    if (!VOID.has(name) && !/\/\s*$/.test(m[3])) cur = el;
  }
  return root;
}
const elementKids = (el) => el.kids.filter((k) => k.name);
const classesOf = (el) => (el.a.class || '').split(/\s+/).filter(Boolean);

// An+B as in :nth-child(): odd, even, 3, 2n+1, -n+3 -> { a, b }, or null when it isn't one of those.
function nthOf(src) {
  const t = src.replace(/\s+/g, '').toLowerCase();
  if (t === 'odd') return { a: 2, b: 1 };
  if (t === 'even') return { a: 2, b: 0 };
  const m = /^([+-]?\d*)n([+-]\d+)?$|^([+-]?\d+)$/.exec(t);
  if (!m) return null;
  if (m[3] !== undefined) return { a: 0, b: Number(m[3]) };
  return { a: m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]), b: Number(m[2] || 0) };
}
const nthMatches = ({ a, b }, pos) => (a === 0 ? pos === b : (pos - b) / a >= 0 && Number.isInteger((pos - b) / a));

// One compound selector -> { parts, spec } or null when it uses something this matcher doesn't read.
function compound(src) {
  const parts = [];
  const spec = [0, 0, 0];
  let rest = src;
  const t = /^(\*|[a-zA-Z][\w-]*)/.exec(rest);
  if (t) { if (t[1] !== '*') { parts.push({ type: t[1].toLowerCase() }); spec[2]++; } rest = rest.slice(t[0].length); }
  while (rest) {
    let m;
    if ((m = /^\.([\w-]+)/.exec(rest))) { parts.push({ cls: m[1] }); spec[1]++; }
    else if ((m = /^#([\w-]+)/.exec(rest))) { parts.push({ id: m[1] }); spec[0]++; }
    else if ((m = /^\[\s*([\w:-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+))\s*)?\]/.exec(rest))) { parts.push({ attr: m[1].toLowerCase(), op: m[2], val: m[3] ?? m[4] ?? m[5] }); spec[1]++; }
    else if ((m = /^::?(before|after|marker|placeholder|selection|backdrop|first-line|first-letter|file-selector-button)\b/i.exec(rest)) || (m = /^::[\w-]+/.exec(rest))) return { pseudoElement: true };
    else if ((m = /^:(?:has|is|where|matches|host|nth-last-child|nth-last-of-type)\b/i.exec(rest))) return null;
    else if ((m = /^:(nth-child|nth-of-type)\(\s*([^()]*?)\s*\)/i.exec(rest))) {
      const nth = nthOf(m[2]);
      if (!nth) return null;
      parts.push({ pseudo: m[1].toLowerCase(), nth });
      spec[1]++;
    } else if ((m = /^:not\(([^()]*)\)/.exec(rest))) {
      const inner = m[1].split(',').map((x) => compound(x.trim()));
      if (!m[1].trim()) return null;
      if (inner.some((x) => !x || x.pseudoElement)) return null;
      parts.push({ not: inner });
      const best = inner.reduce((b, x) => (cmpSpec(x.spec, b) > 0 ? x.spec : b), [0, 0, 0]);
      for (let i = 0; i < 3; i++) spec[i] += best[i];
    } else if ((m = /^:([\w-]+)(\([^()]*\))?/.exec(rest))) { parts.push({ pseudo: m[1].toLowerCase(), arg: m[2] }); spec[1]++; }
    else return null;
    rest = rest.slice(m[0].length);
  }
  return { parts, spec };
}
const cmpSpec = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
// A complex selector -> { steps: [{ comb, c }], spec } (left to right), or null.
function complex(src) {
  if (/[\\&]/.test(src) || !src) return null;
  // Spaces just inside parentheses, or around a comma in them, aren't combinators: :not( :target ).
  src = src.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*,\s*(?=[^()]*\))/g, ',');
  const toks = src.replace(/\s*([>+~])\s*(?![^[]*\])/g, ' $1 ').trim().split(/\s+/);
  const steps = [];
  const spec = [0, 0, 0];
  let comb = null;
  for (const tok of toks) {
    if (/^[>+~]$/.test(tok)) { comb = tok; continue; }
    const c = compound(tok);
    if (!c) return null;
    if (c.pseudoElement) return { pseudoElement: true };
    for (let i = 0; i < 3; i++) spec[i] += c.spec[i];
    steps.push({ comb: steps.length ? comb || ' ' : null, c });
    comb = null;
  }
  return steps.length ? { steps, spec } : null;
}
function matchesCompound(el, c, target) {
  return c.parts.every((p) => {
    if (p.type) return el.name === p.type;
    if (p.cls) return classesOf(el).includes(p.cls);
    if (p.id) return el.a.id === p.id;
    if (p.attr) {
      const v = el.a[p.attr];
      if (v === undefined) return false;
      if (!p.op) return true;
      if (p.op === '=') return v === p.val;
      if (p.op === '~=') return v.split(/\s+/).includes(p.val);
      if (p.op === '^=') return v.startsWith(p.val);
      if (p.op === '$=') return v.endsWith(p.val);
      if (p.op === '*=') return v.includes(p.val);
      if (p.op === '|=') return v === p.val || v.startsWith(`${p.val}-`);
      return false;
    }
    if (p.not) return !p.not.some((x) => matchesCompound(el, x, target));
    const sibs = el.parent ? elementKids(el.parent) : [el];
    const same = sibs.filter((x) => x.name === el.name);
    switch (p.pseudo) {
      case 'target': return !!target && el.a.id === target;
      case 'root': return el.name === 'html';
      case 'first-child': return sibs[0] === el;
      case 'last-child': return sibs[sibs.length - 1] === el;
      case 'only-child': return sibs.length === 1;
      case 'first-of-type': return same[0] === el;
      case 'last-of-type': return same[same.length - 1] === el;
      case 'only-of-type': return same.length === 1;
      case 'nth-child': return nthMatches(p.nth, sibs.indexOf(el) + 1);
      case 'nth-of-type': return nthMatches(p.nth, same.indexOf(el) + 1);
      default: return false; // :hover, :checked, :has() and the rest: not so with no one tapping
    }
  });
}
function matchesComplex(el, steps, i, target) {
  const { c } = steps[i];
  if (!el || !el.name || el.name === '#root' || !matchesCompound(el, c, target)) return false;
  if (i === 0) return true;
  const comb = steps[i].comb;
  if (comb === '>') return matchesComplex(el.parent, steps, i - 1, target);
  if (comb === ' ') { for (let p = el.parent; p && p.name !== '#root'; p = p.parent) if (matchesComplex(p, steps, i - 1, target)) return true; return false; }
  const sibs = el.parent ? elementKids(el.parent) : [];
  const at = sibs.indexOf(el);
  if (comb === '+') return at > 0 && matchesComplex(sibs[at - 1], steps, i - 1, target);
  for (let j = at - 1; j >= 0; j--) if (matchesComplex(sibs[j], steps, i - 1, target)) return true;
  return false;
}
// Whether a media query holds on a phone, 390 pixels wide, in light mode: true, false, or null when this
// check can't tell.
const PHONE = 390;
function mediaHolds(query) {
  const results = query.split(',').map((q) => {
    q = q.trim().toLowerCase();
    let not = false;
    if (/^not\s/.test(q)) { not = true; q = q.slice(4); }
    q = q.replace(/^only\s+/, '');
    let ok = true;
    for (const part of q.split(/\s+and\s+/)) {
      const p = part.trim();
      let r = null;
      let m;
      if (/^(screen|all)$/.test(p)) r = true;
      else if (/^(print|speech)$/.test(p)) r = false;
      else if ((m = /^\(\s*(min|max)-width\s*:\s*([\d.]+)(px|em|rem)\s*\)$/.exec(p))) { const w = Number(m[2]) * (m[3] === 'px' ? 1 : 16); r = m[1] === 'min' ? PHONE >= w : PHONE <= w; }
      else if ((m = /^\(\s*width\s*(<=|>=|<|>)\s*([\d.]+)(px|em|rem)\s*\)$/.exec(p))) { const w = Number(m[2]) * (m[3] === 'px' ? 1 : 16); r = { '<=': PHONE <= w, '>=': PHONE >= w, '<': PHONE < w, '>': PHONE > w }[m[1]]; }
      else if ((m = /^\(\s*orientation\s*:\s*(portrait|landscape)\s*\)$/.exec(p))) r = m[1] === 'portrait';
      else if ((m = /^\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)$/.exec(p))) r = m[1] === 'light';
      else if (/^\(\s*prefers-reduced-motion/.test(p) || /^\(\s*(hover|pointer|any-hover|any-pointer)\b/.test(p)) r = null;
      if (r === null) return null;
      ok = ok && r;
    }
    return not ? !ok : ok;
  });
  if (results.includes(true)) return true;
  return results.includes(null) ? null : false;
}
// The display rules in the CSS, in order, as they apply on a phone with no screen named. unsure is true
// when a display rule couldn't be read (a selector this matcher doesn't know, nesting, a media query it
// can't tell): then the checks that depend on the CSS don't refuse anything.
function displayRules(css) {
  const rules = [];
  let unsure = false;
  const DISPLAY = /(?:^|;)\s*display\s*:\s*([^;!]+?)\s*(!\s*important)?\s*(?=;|$)/gi;
  const walk = (c) => {
    for (let i = 0; i < c.length;) {
      const open = c.indexOf('{', i);
      const semi = c.indexOf(';', i);
      if (open < 0) break;
      if (semi >= 0 && semi < open && /^\s*@/.test(c.slice(i, semi))) { i = semi + 1; continue; }
      let depth = 1;
      let j = open + 1;
      for (; j < c.length && depth; j++) depth += c[j] === '{' ? 1 : c[j] === '}' ? -1 : 0;
      const prelude = c.slice(i, open).trim();
      const body = c.slice(open + 1, j - 1);
      i = j;
      if (prelude.startsWith('@')) {
        const at = /^@([\w-]+)\s*(.*)$/s.exec(prelude) || [];
        const name = (at[1] || '').toLowerCase();
        if (name === 'media') { const holds = mediaHolds(at[2] || ''); if (holds) walk(body); else if (holds === null && /display\s*:/i.test(body)) unsure = true; }
        else if (name === 'supports' || name === 'layer') walk(body);
        else if (!/^(-webkit-)?keyframes$|^font-face$|^page$|^property$|^counter-style$|^font-feature-values$/.test(name) && /display\s*:/i.test(body)) unsure = true;
        continue;
      }
      if (body.includes('{')) { if (/display\s*:/i.test(body)) unsure = true; continue; }
      const decl = [...body.matchAll(DISPLAY)].pop();
      if (!decl) continue;
      const parts = prelude.split(/,(?![^(]*\))/).map((x) => x.trim());
      const sels = parts.map(complex);
      if (sels.some((x) => !x)) unsure = true;
      const kept = sels.filter((x) => x && !x.pseudoElement);
      if (kept.length) rules.push({ sels: kept, value: decl[1].toLowerCase(), important: !!decl[2], order: rules.length, hasTarget: /:target\b/i.test(prelude) });
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return { rules, unsure };
}
function displayOf(el, rules, target) {
  let best = null;
  for (const r of rules) {
    for (const s of r.sels) {
      if (!matchesComplex(el, s.steps, s.steps.length - 1, target)) continue;
      const cand = { value: r.value, key: [r.important ? 1 : 0, ...s.spec, r.order] };
      if (!best || cmpKey(cand.key, best.key) > 0) best = cand;
    }
  }
  const inline = /(?:^|;)\s*display\s*:\s*([^;!]+?)\s*(!\s*important)?\s*(?=;|$)/i.exec(el.a.style || '');
  if (inline && !(best && best.key[0] && !inline[2])) return inline[1].toLowerCase();
  return best ? best.value : '';
}
const cmpKey = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

function shownWithoutScript(plain, css) {
  const root = tree(plain);
  const { rules, unsure } = displayRules(css);
  const all = [];
  (function walk(n) { for (const k of n.kids) if (k.name) { all.push(k); walk(k); } })(root);
  const own = new Map(all.map((el) => [el, !unsure && displayOf(el, rules, null) === 'none']));
  // Visible letters in the body, leaving out the version stamp: it doesn't count as something to see.
  // A stamp left unclosed (other than a <p>, which the next block closes) holds the rest of the page,
  // so what's in it counts.
  const body = all.find((el) => el.name === 'body') || root;
  const html = all.find((el) => el.name === 'html');
  if ((body !== root && own.get(body)) || (html && own.get(html))) return ['it shows next to nothing without its script: the page itself is hidden (display: none)'];
  let text = '';
  (function walk(n) {
    for (const k of n.kids) {
      if (k.text !== undefined) text += ` ${k.text}`;
      else if (!own.get(k) && !['head', 'title', 'meta', 'link'].includes(k.name) && !('data-page-version' in k.a && (k.closed || k.name === 'p'))) walk(k);
    }
  })(body);
  const letters = textOf(text).replace(/[^\p{L}]/gu, '').length;
  if (letters >= 40) return [];
  // Screens hidden with no screen named and shown when the address names one: say so, as the reason.
  const screen = unsure ? null : all.find((el) => el.a.id && own.get(el) && rules.some((r) => r.hasTarget) && displayOf(el, rules, el.a.id) !== 'none');
  if (screen) return [`its screens (${screen.name}${classesOf(screen).map((c) => `.${c}`).join('')}) show only when the address names one, and none shows by default`];
  return ['it shows next to nothing without its script'];
}

// The whole text of the element that carries data-page-version, to its own closing tag, with any
// elements inside it; null when there's none.
function stampText(html) {
  const open = /<([a-z][a-z0-9-]*)(?=[\s/>])[^>]*\sdata-page-version(?=[\s=>])[^>]*>/i.exec(html);
  if (!open) return null;
  const name = open[1].toLowerCase();
  const start = open.index + open[0].length;
  if (VOID.has(name)) return '';
  let depth = 1;
  const re = new RegExp(`<(/?)${name}(?=[\\s/>])[^>]*>`, 'gi');
  re.lastIndex = start;
  for (let m; (m = re.exec(html));) {
    depth += m[1] ? -1 : 1;
    if (!depth) return html.slice(start, m.index);
  }
  // Never closed: a <p> ends where the next block starts, as a browser closes it; any other element
  // holds the rest of the page.
  const rest = html.slice(start);
  if (name !== 'p') return rest;
  const end = /<\/?(?:address|article|aside|blockquote|body|div|dl|fieldset|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|ul)(?=[\s/>])/i.exec(rest);
  return end ? rest.slice(0, end.index) : rest;
}

export function checkPage(page) {
  const problems = [];
  const html = withoutComments(page);
  const tagsOf = (h) => [...h.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g)].map((m) => ({ name: m[1].toLowerCase(), raw: m[0], a: attrsOf(m[0]) }));
  // Every tag, those written in a script's strings too, for the network checks: HTML a script writes in
  // loads like any other. Inside a script, \" and \' are read as the quotes they stand for.
  const tags = tagsOf(html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, open, body, close) => open + body.replace(/\\(["'])/g, '$1') + close));
  // What a #link can land on, with no script: an id, or a name on a link (<a name="top">), on the page
  // itself, never one that only a script's string holds.
  const own = tagsOf(html.replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, '$1$2'));
  const ids = new Set([...own.filter((t) => t.a.id).map((t) => t.a.id), ...own.filter((t) => t.name === 'a' && t.a.name).map((t) => t.a.name)]);

  // Nothing from the network.
  for (const t of tags) {
    if (t.name === 'script' && 'src' in t.a) problems.push(`it loads a script from elsewhere (${t.a.src})`);
    if (t.name === 'link' && /stylesheet|preload|modulepreload|icon|import|preconnect|prefetch|dns-prefetch|prerender|manifest/i.test(t.a.rel || '') && (REMOTE.test(t.a.href || '') || srcsetUrls(t.a.imagesrcset).some((u) => REMOTE.test(u)))) problems.push(`it loads ${t.a.rel} from an address (${t.a.href || t.a.imagesrcset})`);
    if (['img', 'iframe', 'video', 'audio', 'source', 'embed', 'track', 'input', 'frame'].includes(t.name)) {
      const far = [t.a.src, t.a.poster, ...srcsetUrls(t.a.srcset)].find((u) => REMOTE.test(u || ''));
      if (far) problems.push(`a <${t.name}> loads from an address (${far})`);
    }
    if (['image', 'use', 'feimage', 'script'].includes(t.name) && [t.a.href, t.a['xlink:href']].some((u) => REMOTE.test(u || ''))) problems.push(`an SVG <${t.name}> loads from an address (${t.a.href || t.a['xlink:href']})`);
    if (t.name === 'object' && REMOTE.test(t.a.data || '')) problems.push(`an <object> loads from an address (${t.a.data})`);
    if ((t.name === 'form' && REMOTE.test(t.a.action || '')) || REMOTE.test(t.a.formaction || '')) problems.push(`a form sends to an address (${t.a.action || t.a.formaction})`);
    if (t.name === 'meta' && /refresh/i.test(t.a['http-equiv'] || '') && /url\s*=\s*['"]?\s*(?:https?:)?\/\//i.test(t.a.content || '')) problems.push(`it moves to another address by itself (${t.a.content})`);
    if (t.name === 'base' && REMOTE.test(t.a.href || '')) problems.push(`its <base> points every relative address elsewhere (${t.a.href})`);
    if (['a', 'area'].includes(t.name) && 'ping' in t.a) problems.push(`a link pings an address when tapped (${t.a.ping})`);
    if (t.name === 'iframe' && 'srcdoc' in t.a) {
      const doc = t.a.srcdoc.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      const far = /\b(?:src|srcset|href|action|data|poster)\s*=\s*["']?\s*((?:https?:)?\/\/[^"'\s>]*)|url\(\s*["']?\s*((?:https?:)?\/\/[^"')\s]*)/i.exec(doc);
      if (far) problems.push(`an <iframe srcdoc> loads from an address (${far[1] || far[2]})`);
    }
  }
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + '\n' + tags.map((t) => t.a.style || '').join('\n');
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)/gi)) if (REMOTE.test(m[1])) problems.push(`its CSS loads from an address (${m[1]})`);
  for (const m of css.matchAll(/image-set\(([^)]*)\)/gi)) for (const q of m[1].matchAll(/["']([^"']+)["']/g)) if (REMOTE.test(q[1])) problems.push(`its CSS loads from an address (${q[1]})`);
  if (/@import\b/i.test(css)) problems.push('its CSS uses @import');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({ a: attrsOf(`<s ${m[1]}>`), code: m[2] }));
  const runnable = scripts.filter((x) => !x.a.type || /module|^(text|application)\/(java|ecma)script$/i.test(x.a.type.trim()));
  const code = runnable.map((x) => x.code).join('\n');
  // API names are looked for in the code with its strings and comments blanked, so words in a string never count.
  const bare = codeOnly(code);
  for (const [re, what] of [[/\bfetch\s*\(/, 'fetch'], [/\bXMLHttpRequest\b/, 'XMLHttpRequest'], [/\bimport\s*\(/, 'import()'], [/\bWebSocket\b/, 'WebSocket'], [/\bsendBeacon\s*\(/, 'navigator.sendBeacon'], [/\bEventSource\b/, 'EventSource']]) if (re.test(bare)) problems.push(`its script uses ${what}, which reaches the network`);
  // A module's import or export … from loads another file, from an address or next to the page.
  for (const x of runnable.filter((y) => /module/i.test(y.a.type || ''))) for (const from of importsOf(x.code)) if (!/^data:/i.test(from)) problems.push(`its module script imports ${from}, which loads from the network`);
  // Loads and moves a script makes by setting an address: read from the code as written, never run.
  const FAR = String.raw`\s*["'\x60]\s*(?:https?:)?\/\/`;
  for (const [re, what] of [
    [new RegExp(String.raw`\.(?:src|srcset|poster)\s*=${FAR}`), 'sets a picture, frame or script address elsewhere'],
    [new RegExp(String.raw`\blocation(?:\.href)?\s*=${FAR}`), 'moves the page to another address'],
    [new RegExp(String.raw`\blocation\.(?:assign|replace)\(${FAR}`), 'moves the page to another address'],
    [/(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write)[^;]*?\b(?:src|srcset|poster)\s*=\s*\\?["']?\s*(?:https?:)?\/\//, 'writes in a picture or frame from an address'],
  ]) if (re.test(codeOnly(code, { keepStrings: true }))) problems.push(`its script ${what}`);
  for (const x of scripts.filter((y) => /speculationrules/i.test(y.a.type || ''))) if (/(?:https?:)?\/\//.test(x.code)) problems.push('its speculation rules load another address');

  // Every tap works with no script: looked at on the page itself, not in its scripts' strings.
  const noScripts = html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  const pageTags = [...noScripts.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g)].map((m) => ({ name: m[1].toLowerCase(), raw: m[0], a: attrsOf(m[0]), at: m.index }));
  // A <form method="dialog"> closes its dialog with no script, so its buttons work.
  const dialogForms = [...noScripts.matchAll(/<form\b[^>]*>[\s\S]*?(?:<\/form>|$)/gi)].filter((m) => /^dialog$/i.test((attrsOf(m[0].slice(0, m[0].indexOf('>') + 1)).method || '').trim())).map((m) => [m.index, m.index + m[0].length]);
  for (const t of pageTags) {
    const on = Object.keys(t.a).find((k) => /^on[a-z]+$/.test(k));
    if (on) problems.push(`a <${t.name}> has ${on}=, a tap that needs a script`);
    if (/^\s*javascript:/i.test(t.a.href || '')) problems.push(`a link runs a script (${t.a.href})`);
    if (('data-go' in t.a || 'data-act' in t.a) && !(t.name === 'a' && 'href' in t.a)) problems.push(`a <${t.name}> with data-go or data-act has no plain link, so it needs a script (${t.raw.slice(0, 80)})`);
    if (t.a.role === 'button' && !['a', 'summary', 'button'].includes(t.name)) problems.push(`a <${t.name}> plays a button, a tap that needs a script`);
    // popovertarget opens or closes a popover with no script.
    if (t.name === 'button' && !EXTRAS.some((x) => x in t.a) && !('popovertarget' in t.a) && !dialogForms.some(([from, to]) => t.at > from && t.at < to)) problems.push(`a <button> does nothing without a script and isn't marked as an extra (${t.raw.slice(0, 80)})`);
    if (t.name === 'a' && 'href' in t.a && t.a.href.startsWith('#')) {
      const raw = t.a.href.slice(1);
      let to = raw;
      try { to = decodeURIComponent(raw); } catch { /* "#100%": compared as written */ }
      // "#", "#!" and "#top" go nowhere or to the top, which a browser does with no script; but a script's tap
      // (data-go) can't use one as its plain link, since it never reaches the screen it names.
      const top = !to || to === '!' || to.toLowerCase() === 'top';
      if (top && !ids.has(to) && ('data-go' in t.a || 'data-act' in t.a)) problems.push(`a link with data-go or data-act only goes to the top of the page, so it needs a script (${t.raw.slice(0, 80)})`);
      else if (!top && !ids.has(to) && !ids.has(raw)) problems.push(`a link leads to #${to}, which isn't on the page`);
    }
  }

  // Something shows with no script, with the CSS's display rules applied.
  const plain = withoutScript(html);
  for (const p of shownWithoutScript(plain, css)) problems.push(p);

  // A version stamp the user can see.
  const stamp = stampText(plain);
  if (stamp === null) problems.push('it has no visible version stamp (an element with data-page-version)');
  else if (!/\d/.test(textOf(stamp))) problems.push('its version stamp has no number or time in it');

  problems.push(...runScripts(html));
  return [...new Set(problems)];
}

// The same check, run in a Node process of its own with a memory limit and a hard time limit, for a
// page whose scripts weren't made by the kit's own generators. Node's vm time limit doesn't always stop
// a script that runs away inside its promises, and a page shouldn't be able to stop the check, or run
// it out of memory: past either limit the process is stopped, and the page is refused for it.
// What this doesn't promise: inside the process, the vm's own 2-second limit treats a script it stopped
// as fine (a loop on the stand-in's empty values isn't the page's fault). So a page whose script runs
// away usually passes in a few seconds; it's refused only when it runs out of memory first, or when
// Node's bug keeps the vm limit from stopping it and this process's own limit is reached. Which of the
// three happens can depend on that bug.
export function checkPageGuarded(page, { seconds = 20, memoryMb = 512 } = {}) {
  const r = spawnSync(process.execPath, [`--max-old-space-size=${memoryMb}`, fileURLToPath(import.meta.url), '--one-page'], {
    input: page, encoding: 'utf8', timeout: seconds * 1000, killSignal: 'SIGKILL', maxBuffer: 16 * 1024 * 1024,
  });
  if (r.status === 0) {
    try { return JSON.parse(r.stdout); } catch { /* falls through to the refusal below */ }
  }
  if (/heap out of memory|allocation failed|out of memory/i.test(r.stderr || '')) return [`its script never finishes: it used up the ${memoryMb} MB the check allows`];
  if (r.error && r.error.code === 'ETIMEDOUT') return [`its script never finishes: the check stopped it after ${seconds} second${seconds === 1 ? '' : 's'}`];
  // Anything else: say what happened, with the error's own line rather than Node's version footer.
  const said = (r.stderr || '').split('\n').map((l) => l.trim()).find((l) => /^\w*Error\b.*:/.test(l));
  const how = r.error ? r.error.code || r.error.message : r.signal ? `stopped by ${r.signal}` : `exit ${r.status}`;
  return [`the check couldn't finish on this page (${said || how})`];
}

function main(argv) {
  // One page from stdin, its problems as JSON on stdout: the guarded path's own process.
  if (argv[2] === '--one-page') {
    writeSync(1, JSON.stringify(checkPage(readFileSync(0, 'utf8'))));
    process.exit(0);
  }
  const files = argv.slice(2);
  if (!files.length) {
    console.error('Usage: node check-page.mjs <page.html> [<page.html> ...]');
    return 2;
  }
  let bad = 0;
  for (const f of files) {
    const problems = checkPageGuarded(readFileSync(f, 'utf8'));
    if (problems.length) {
      bad++;
      console.error(`${f}: ${problems.length} problem(s), as a strict page viewer would open it:`);
      for (const p of problems) console.error(`  - ${p}`);
    } else console.log(`${f}: works with no script, loads nothing from the network, and shows its version.`);
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv);
