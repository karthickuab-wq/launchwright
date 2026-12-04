#!/usr/bin/env node
// Tests for check-page.mjs (D-83): each rule refuses what it should, and every page a Launchwright
// generator makes passes it: the mockup page, the style choices, a before-and-after, the status
// page, the store answers page, and the walkthrough in both editions. Self-merge-checks runs this
// file with every other *-test.mjs, so a generator that starts needing a script, shows nothing
// without one, or drops its version stamp stops the merge.
// Usage: node scripts/check-page-test.mjs     Plain Node 20+, no packages.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkPage, checkPageGuarded, pageStamp, stampPage, STAMP } from './check-page.mjs';
import { build as mockupPage } from '../skills/mockup/make-page.mjs';
import { page as answersPage, parse as parseAnswers } from '../skills/launch-prep/make-answers.mjs';

// The test's scratch folders go under the temporary folder. Inside a git repo the test didn't make, a
// script run there could find that repo and commit or push to it, so the test doesn't run (D-86).
{
  const outer = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: tmpdir(), encoding: 'utf8' });
  if (outer.status === 0) {
    console.error(`Not run: the temporary folder ${tmpdir()} is inside the git repo at ${outer.stdout.trim()}. Set TMPDIR to a folder outside any git repo and run it again.`);
    process.exit(1);
  }
}

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
let failed = 0;
let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    failed++;
    console.log(`FAIL ${name}\n  ${err.message.split('\n').join('\n  ')}`);
  }
}

// A small good page: two screens moved between with #links and :target, and a version stamp.
const good = (extra = '', body = '') => `<!doctype html><html><head><meta charset="utf-8"><title>T</title>
<style>.s{display:none}.s:target{display:block}#b{display:block}#a:target~#b{display:none}${extra}</style></head><body>
<p data-page-version>Updated Dec 3, 2026, 9:41 PM · version abc123</p>
<section class="s" id="a"><h1>Screen one</h1><p>Here is the first screen of the app, with words to read.</p><a href="#b">Next</a></section>
<section class="s" id="b"><h1>Screen two</h1><p>Here is the second screen of the app, with more words.</p><a href="#a">Back</a></section>
${body}</body></html>`;
const refuses = (html, re) => {
  const p = checkPage(html);
  assert.ok(p.some((x) => re.test(x)), `expected a problem matching ${re}, got: ${p.join(' | ') || 'none'}`);
};

test('a plain two-screen page with a stamp passes', () => assert.deepEqual(checkPage(good()), []));
test('a tap that needs a script is refused (onclick, javascript:, a bare button, data-go without a link)', () => {
  refuses(good('', '<p><span onclick="go()">Go</span></p>'), /script/i);
  refuses(good('', '<p><a href="javascript:go()">Go</a></p>'), /script/i);
  refuses(good('', '<p><button>Save</button></p>'), /script/i);
  refuses(good('', '<p><div data-go="b">Go</div></p>'), /script/i);
});
test('an extra button (data-copy) is allowed, on top of the page', () => assert.deepEqual(checkPage(good('', '<p><button data-copy="hi">Copy</button></p>')), []));
test('a link to a screen that is not on the page is refused', () => refuses(good('', '<a href="#nowhere">Lost</a>'), /nowhere/));
test('a page that shows nothing without its script is refused', () => {
  refuses('<!doctype html><html><head><title>T</title></head><body><p data-page-version>version 1</p><div id="app"></div><script>document.getElementById("app").textContent="Hello there, this is the app"</script></body></html>', /nothing|letters|text/i);
});
test('screens hidden by CSS with none shown when no screen is named are refused', () => {
  refuses(`<!doctype html><html><head><style>.s{display:none}.s:target{display:block}</style></head><body><p data-page-version>version 1 of the page, with words enough to pass the length rule easily</p><section class="s" id="a"><p>Only screen, never shown without a name in the address.</p></section></body></html>`, /screen/i);
});
test('a page with no version stamp is refused', () => refuses(good().replace(' data-page-version', ''), /version/i));
test('a stamp with no digit in it is refused', () => refuses(good().replace('Updated Dec 3, 2026, 9:41 PM · version abc123', 'Updated recently'), /version/i));
test('anything loaded from the network is refused', () => {
  refuses(good('', '<script src="https://example.com/x.js"></script>'), /script from elsewhere/i);
  refuses(good('body{background:url(https://example.com/a.png)}'), /CSS loads from an address/i);
  refuses(good('', '<img src="https://example.com/a.png" alt="">'), /loads from an address/i);
  refuses(good('', '<script>fetch("/data.json")</script>'), /network/i);
});
test('a script that stops when storage throws is refused, and one that catches it passes', () => {
  refuses(good('', '<script>var v = localStorage.getItem("k");</script>'), /script|storage|stops/i);
  refuses(good('', '<script>history.replaceState(null, "", "#a");</script>'), /script|history|stops/i);
  assert.deepEqual(checkPage(good('', '<script>try { localStorage.getItem("k"); } catch (e) {}</script>')), []);
});
test('more ways of reaching the network are refused', () => {
  refuses(good('', '<script type="module">import { x } from "https://example.com/m.js"; x();</script>'), /imports https:\/\/example\.com\/m\.js/);
  refuses(good('', '<script type="module">import "./other.js";</script>'), /imports \.\/other\.js/);
  refuses(good('', '<form action="https://example.com/collect"><label>Name <input name="n"></label></form>'), /form sends to an address/);
  refuses(good('', '<script>try { navigator.sendBeacon("/hit", "x"); } catch (e) {}</script>'), /sendBeacon/);
  refuses(good().replace('<title>T</title>', '<title>T</title><meta http-equiv="refresh" content="0; url=https://example.com/">'), /moves to another address/);
  for (const rel of ['preconnect', 'prefetch', 'dns-prefetch', 'preload']) refuses(good().replace('<title>T</title>', `<title>T</title><link rel="${rel}" href="https://example.com/">`), new RegExp(`loads ${rel} from an address`));
  refuses(good('', '<img alt="" src="a.png" srcset="a.png 1x, https://example.com/a@2x.png 2x">'), /a@2x\.png/);
  refuses(good('', '<svg width="10" height="10"><image href="https://example.com/a.png" width="10" height="10"/></svg>'), /SVG <image> loads/);
  refuses(good('', '<svg width="10" height="10"><image xlink:href="//example.com/a.png" width="10" height="10"/></svg>'), /SVG <image> loads/);
});
test('a module script that stops when storage throws is refused', () => {
  refuses(good('', '<script type="module">const v = localStorage.getItem("k");</script>'), /stops when storage/);
  assert.deepEqual(checkPage(good('', '<script type="module">let v = null; try { v = localStorage.getItem("k"); } catch (e) {} export const w = v;</script>')), []);
});
test('storage used in a load or tap handler is caught, and one that catches it passes', () => {
  refuses(good('', '<script>document.addEventListener("DOMContentLoaded", () => { localStorage.setItem("seen", "1"); });</script>'), /handler .*storage/);
  refuses(good('', '<script>window.onload = function () { sessionStorage.getItem("k"); };</script>'), /handler .*storage/);
  refuses(good('', '<script>document.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => history.pushState(null, "", a.href)));</script>'), /handler .*history/);
  refuses(good('', '<script>setTimeout(() => fetch2(), 10); function fetch2() { localStorage.clear(); }</script>'), /handler .*storage/);
  assert.deepEqual(checkPage(good('', '<script>document.addEventListener("click", () => { try { localStorage.setItem("k", "1"); } catch (e) {} });</script>')), []);
});
test('screens hidden by any rule, with none shown when no screen is named, are refused', () => {
  const page = (style) => `<!doctype html><html><head><style>${style}</style></head><body><p data-page-version>version 1 of the page, with words enough to pass the length rule easily</p><main><section class="x" id="a"><p>Screen one, with plenty of words to read on it.</p><a href="#b">Next</a></section><section class="x" id="b"><p>Screen two, with plenty of words to read on it.</p><a href="#a">Back</a></section></main></body></html>`;
  refuses(page('section:not(:target){display:none}'), /screens \(section\.x\) show only/);
  refuses(page('section.x{display:none}section.x:target{display:block}'), /screens \(section\.x\) show only/);
  refuses(page('main > section{display:none} main > :target{display:block}'), /screens .* show only/);
  assert.deepEqual(checkPage(page('section:not(:target){display:none}section:first-of-type{display:block}main:has(:target) section:first-of-type{display:none}')), []);
  assert.deepEqual(checkPage(page('.x{display:none}.x:target{display:block}#a{display:block}')), []);
  refuses(`<!doctype html><html><head><style>body > *{display:none}</style></head><body><p data-page-version>version 1, a page with words enough to pass the length rule</p></body></html>`, /nothing/);
});
test('handlers that loop on the stand-in or trip on its empty values pass, and quickly', () => {
  const t0 = Date.now();
  for (const js of [
    'document.addEventListener("click", function () { var out = document.getElementById("o"); while (out.firstChild) out.removeChild(out.firstChild); });',
    'document.addEventListener("click", function (e) { var n = e.target; while (n && n.tagName !== "A") n = n.parentNode; });',
    'window.addEventListener("hashchange", function () { for (var el = document.body.firstElementChild; el; el = el.nextElementSibling) el.classList.toggle("on", el.id === location.hash.slice(1)); });',
    'document.addEventListener("DOMContentLoaded", function () { var data = JSON.parse(document.getElementById("d").textContent); });',
    'setInterval(function () { document.getElementById("t").textContent = new Date().toISOString(); }, 1000);',
    'if ("IntersectionObserver" in window) { new IntersectionObserver(function () {}); }',
  ]) assert.deepEqual(checkPage(good('', `<script>${js}</script>`)), [], js);
  assert.ok(Date.now() - t0 < 1500, `took ${Date.now() - t0} ms`);
});
test('reading storage itself is refused, even when its later use is caught', () => {
  refuses(good('', '<script>var ls = localStorage; try { ls.getItem("k"); } catch (e) {}</script>'), /stops when storage.*Storage is blocked/);
  refuses(good('', '<script>var ls = window.localStorage; function save(k, v) { try { ls.setItem(k, v); } catch (e) {} }</script>'), /stops when storage.*Storage is blocked/);
  refuses(good('', '<script>var s = sessionStorage;</script>'), /Storage is blocked/);
  assert.deepEqual(checkPage(good('', '<script>var ls = null; try { ls = window.localStorage; ls.getItem("k"); } catch (e) {}</script>')), []);
});
test('words in a string are not code, and modules with exports are scanned, not rewritten', () => {
  assert.deepEqual(checkPage(good('', `<script>var msg = "Tap Import 'contacts' to start"; var help = "then import 'more'"; var f = "fetch(x)";</script>`)), []);
  for (const m of ['export default function () {}', 'export default 1 + 2;', 'const a = 1; export { a as b };', 'export const c = 3;']) assert.deepEqual(checkPage(good('', `<script type="module">${m}</script>`)), [], m);
  assert.deepEqual(checkPage(good('', '<script type="application/ld+json">{"name":"import \\"x\\"","url":"https://schema.org"}</script>')), []);
});
test('the CSS check doesn\'t refuse what it can\'t read, and reads what it can', () => {
  const page = (style, body = '<main><section class="s" id="a"><p>Screen one, with plenty of words to read on it.</p><a href="#b">Next</a></section><section class="s" id="b"><p>Screen two, with words.</p><a href="#a">Back</a></section></main>') => `<!doctype html><html><head><style>${style}</style></head><body><p data-page-version>version 1 of the page</p>${body}</body></html>`;
  for (const style of [
    '.s{display:none}.s:target{display:block}body:not(:has(:target)) #a{display:block}',
    '.s{display:none}.s:target{display:block}:is(#a){display:block}',
    'section{ &:not(:target){display:none} }',
    '.hidden{display:none}.target\\:block:target{display:block}',
    '.s{display:none}.s:target{display:block}@media (hover: hover){#a{display:block}}',
    '.s{display:none}.s:target{display:block}@container (min-width: 1px){#a{display:block}}',
  ]) assert.deepEqual(checkPage(page(style)), [], style);
  assert.deepEqual(checkPage(page('.s{display:none}.s:target{display:block}.s:nth-of-type(1){display:block}.s:target ~ .s:nth-of-type(1){display:none}')), []);
  assert.deepEqual(checkPage(page('.s{display:none}.s:target{display:block}.s:nth-child( odd ){display:block}')), []);
  refuses(page('section:not( :target ){display:none}'), /screens \(section\.s\) show only/);
  refuses(page('.s{display:none}.s:target{display:block}@media (min-width: 800px){#a{display:block}}'), /screens .* show only/);
  assert.deepEqual(checkPage(page('.s{display:none}.s:target{display:block}@media (max-width: 600px){#a{display:block}}')), []);
  assert.deepEqual(checkPage(page('.s{display:none}.s:target{display:block}@media print{#a{display:none}}#a{display:block}')), []);
  assert.deepEqual(checkPage(page('.s{display:none}.s:target{display:block}', '<main><div id="home"><p>Welcome to the app, here are the screens below.</p><a href="#a">One</a></div><section class="s" id="a"><p>Screen one.</p><a href="#home">Home</a></section></main>')), []);
  assert.deepEqual(checkPage(good('.note{display:none}.note:target{display:block}', '<a href="#n1">What is this?</a><div class="notes"><aside class="note" id="n1"><p>A note.</p><a href="#a">Close</a></aside></div>')), []);
});
test('more static network checks: base, ping, srcdoc, and addresses set by a script', () => {
  refuses(good('', '<img src="a.png" alt="x">').replace('<title>T</title>', '<title>T</title><base href="https://cdn.example.com/">'), /<base>/);
  refuses(good('', '<a href="#a" ping="https://track.example.com/p">Go</a>'), /pings/);
  refuses(good('', '<iframe srcdoc="&lt;img src=&quot;https://example.com/a.png&quot;&gt;"></iframe>'), /iframe srcdoc/);
  refuses(good('', '<script>try { new Image().src = "https://track.example.com/p.gif"; } catch (e) {}</script>'), /sets a picture/);
  refuses(good('', '<script>setTimeout(function () { location.href = "https://example.com/"; }, 5000);</script>'), /moves the page/);
  refuses(good('', '<script>location.replace("https://example.com/");</script>'), /moves the page/);
  assert.deepEqual(checkPage(good('', '<iframe title="x" srcdoc="&lt;p&gt;Hello&lt;/p&gt;"></iframe><script>var a = document.createElement("a"); a.href = "https://example.com/";</script>')), []);
});
test('a script is read before it runs: only one that can\'t be read is refused for that', () => {
  for (const js of [
    '<script type="application/json" id="d">{"a":1}</script><script>var data = JSON.parse(document.getElementById("d").textContent);</script>',
    '<script type="module">const data = JSON.parse(document.querySelector("#d").textContent);</script>',
    '<script>var cfg = JSON.parse(document.body.dataset.cfg || "{}");</script>',
  ]) assert.deepEqual(checkPage(good('', js)), [], js);
  refuses(good('', '<script>var a = ;</script>'), /can't be read/);
  refuses(good('', '<script type="module">const a = ;</script>'), /can't be read/);
});
test('typeof localStorage and "localStorage" in window are refused where nothing catches the read', () => {
  refuses(good('', '<script>if (typeof localStorage !== "undefined") { localStorage.setItem("a", "1"); }</script>'), /typeof localStorage/);
  refuses(good('', '<script>if (typeof window.sessionStorage === "object") {}</script>'), /typeof sessionStorage/);
  refuses(good('', '<script>if ("localStorage" in window) { window.localStorage.setItem("a", "1"); }</script>'), /Storage is blocked/);
  assert.deepEqual(checkPage(good('', '<script>try { if (typeof localStorage !== "undefined") localStorage.setItem("a", "1"); } catch (e) {}</script>')), []);
  assert.deepEqual(checkPage(good('', '<script>var t = "typeof localStorage"; // typeof localStorage\n</script>')), []);
});
test('commented-out tags are neither refused nor run', () => {
  assert.deepEqual(checkPage(good('', '<!-- <script src="https://cdn.example.com/x.js"></script> -->')), []);
  assert.deepEqual(checkPage(good('', '<!-- <script>localStorage.getItem("x")</script> -->')), []);
  assert.deepEqual(checkPage(good('', '<!-- <a href="#gone">old link</a> -->')), []);
});
test('links to the top are allowed, and an odd fragment doesn\'t stop the check', () => {
  assert.deepEqual(checkPage(good('', '<a href="#top">Back to top</a> <a href="#">Top</a>')), []);
  assert.doesNotThrow(() => checkPage(good('', '<a href="#100%">x</a>')));
  assert.deepEqual(checkPage(good('', '<p id="100%">Odd id</p><a href="#100%">x</a>')), []);
  refuses(good('', '<a href="#" data-go="b">Go</a>'), /only goes to the top/);
});
test('a page hidden as a whole, or a hidden part with others nested in it, shows nothing', () => {
  const pg = (style, bodyAttr = '', body = '<main><h1>Pantry</h1><p>Here is the main screen of the app with plenty of words to read on it.</p></main>') => `<!doctype html><html><head><title>T</title><style>${style}</style></head><body${bodyAttr}><p data-page-version>version 1</p>${body}</body></html>`;
  refuses(pg('body{display:none}'), /nothing/);
  refuses(pg('html{display:none}'), /nothing/);
  refuses(pg('', ' style="display:none"'), /nothing/);
  refuses(pg('', '', '<div class="screen" hidden><div class="card"><p>Lots and lots of words about the first screen of this app here.</p></div></div>'), /nothing/);
  assert.deepEqual(checkPage(pg('', '', '<div title="not hidden" class="screen"><div><p>Lots and lots of words about the first screen of this app here.</p></div></div>')), []);
});
test('a module with exports runs, so storage read in it is seen', () => {
  refuses(good('', '<script type="module">export {}; localStorage.setItem("a", "b");</script>'), /Storage is blocked/);
  refuses(good('', '<script type="module">export const save = (v) => localStorage.setItem("a", v); document.addEventListener("click", () => save(1));</script>'), /handler .*Storage is blocked/);
  assert.deepEqual(checkPage(good('', '<script type="module">export default class {}; export function f() { return 1; }</script>')), []);
});
test('a promise the page lets fail is judged like any other error, and never stops the check', () => {
  const pg = (js) => `<!doctype html><html><head><title>T</title></head><body><p data-page-version>version 1</p><main id="m"><h1>Pantry</h1><p>Here is the main screen of the app with plenty of words to read on it.</p></main><script>${js}</script></body></html>`;
  const fine = [
    'async function main() { const data = JSON.parse(document.getElementById("data").textContent); document.title = data.name; } main();',
    'document.addEventListener("DOMContentLoaded", function () { init(); }); async function init() { const u = new URL(location.href); }',
    'Promise.resolve().then(function () { return JSON.parse(""); });',
    // A page that replaces then, with one that never ends or one that does nothing.
    'Promise.prototype.then = function () { for (;;) {} }; Promise.reject(1);',
    'Promise.prototype.then = function () { return this; }; Promise.reject(new Error("x"));',
  ];
  for (const js of fine) assert.deepEqual(checkPage(pg(js)), [], js);
  // Run as the command too, in its own process: a rejection Node reports late must not stop it.
  const dir = mkdtempSync(join(tmpdir(), 'lw-check-page-'));
  try {
    const files = fine.map((js, i) => { const f = join(dir, `p${i}.html`); writeFileSync(f, pg(js)); return f; });
    const out = execFileSync(process.execPath, [join(HERE, 'check-page.mjs'), ...files], { encoding: 'utf8', stdio: 'pipe', timeout: 60000 });
    assert.equal((out.match(/works with no script/g) || []).length, files.length, out);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  refuses(pg('async function load() { const v = localStorage.getItem("x"); } load();'), /^its script stops.*Storage is blocked/);
  // A failure in the main run that isn't a blocked use doesn't stop the handlers from being tried.
  refuses(pg('async function main() { JSON.parse(document.getElementById("d").textContent); } main(); document.addEventListener("click", function () { localStorage.setItem("a", "1"); });'), /handler .*Storage is blocked/);
  refuses(pg('document.addEventListener("click", function () { localStorage.setItem("a", "1"); }); JSON.parse(document.getElementById("d").textContent);'), /handler .*Storage is blocked/);
  refuses(pg('window.addEventListener("load", function () { save(); }); async function save() { await 0; sessionStorage.setItem("a", "1"); }'), /handler .*Storage is blocked/);
  assert.deepEqual(checkPage(pg('async function load() { try { localStorage.getItem("x"); } catch (e) {} } load(); fetchLater().catch(function () {}); async function fetchLater() { throw new Error("x"); }')), []);
  // Caught by the page itself, with an await in a try or a .catch: not refused.
  assert.deepEqual(checkPage(pg('async function read() { return localStorage.getItem("x"); } async function main() { try { await read(); } catch (e) {} } main();')), []);
  assert.deepEqual(checkPage(pg('async function read() { await 0; return localStorage.getItem("x"); } read().catch(function () {});')), []);
});
test('more taps that work with no script, a stamp with tags inside, and HTML in a script\'s string', () => {
  const pg = (body, stamp = '<p data-page-version>version 1</p>') => `<!doctype html><html><head><title>T</title></head><body>${stamp}<main id="m"><h1>Pantry</h1><p>Here is the main screen of the app with plenty of words to read on it.</p></main>${body}</body></html>`;
  assert.deepEqual(checkPage(pg('<a href="#!">Nothing</a>')), []);
  assert.deepEqual(checkPage(pg('<button popovertarget="p">Open</button><div popover id="p">Hi there</div>')), []);
  assert.deepEqual(checkPage(pg('<dialog open><form method="dialog"><button>Close</button></form></dialog>')), []);
  refuses(pg('<form><button>Go</button></form>'), /<button> does nothing/);
  assert.deepEqual(checkPage(pg('', '<p data-page-version><b>Updated</b> Dec 3, 2026 · version 12</p>')), []);
  refuses(pg('', '<p data-page-version><b>Updated</b> soon</p>'), /no number or time/);
  // A stamp left unclosed ends where the next block starts; <p-x> inside it isn't a <p>.
  refuses(pg('', '<p data-page-version>Updated soon'), /no number or time/);
  assert.deepEqual(checkPage(pg('', '<p data-page-version>version 3')), []);
  assert.deepEqual(checkPage(pg('', '<p data-page-version><p-x>Updated</p-x> version 4</p>')), []);
  // Any other unclosed stamp holds what follows it, as a browser reads it.
  assert.deepEqual(checkPage(pg('', '<footer data-page-version><p>Updated 3 Dec</p>')), []);
  // A link in a script's string isn't a page link, and an id there isn't a target with no script.
  assert.deepEqual(checkPage(pg('<script>var u = "<a href=\\"#gone\\">x</a>";</script>')), []);
  refuses(pg('<a href="#s2">Two</a><script>document.body.innerHTML += \'<p id="s2">x</p>\';</script>'), /#s2/);
  // HTML a script writes in still loads from where it says: refused, as before.
  const lw = (js) => `<!doctype html><html><head><title>T</title></head><body><p data-page-version>version 1</p><main id="m"><h1>Pantry</h1><p>Here is the main screen of the app with plenty of words to read on it.</p></main><ul id="list"></ul><script>${js}</script></body></html>`;
  refuses(lw('document.getElementById("list").innerHTML = `<li style="display:flex;gap:8px"><img src="https://images.example.com/p1"> Pasta</li>`;'), /<img> loads from an address/);
  refuses(lw('const row = \'<li><img src="https://images.example.com/p1"> Pasta</li>\'; document.getElementById("list").innerHTML = row;'), /<img> loads from an address/);
  refuses(lw('document.getElementById("list").innerHTML = \'<li style="background:url(https://images.example.com/p.jpg)">x</li>\';'), /CSS loads from an address/);
  refuses(lw('document.head.insertAdjacentHTML("beforeend", \'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">\');'), /loads stylesheet from an address/);
  // The same with escaped quotes in the script's string.
  refuses(lw('var row = "<li><img src=\\"https://images.example.com/p1\\"> Pasta</li>"; document.getElementById("list").innerHTML = row;'), /<img> loads from an address/);
  refuses(lw('document.head.insertAdjacentHTML("beforeend", "<link rel=\\"stylesheet\\" href=\\"https://fonts.googleapis.com/css2?family=Inter\\">");'), /loads stylesheet from an address/);
  refuses(lw('document.getElementById("list").innerHTML = "<li style=\\"background:url(https://images.example.com/p.jpg)\\">x</li>";'), /CSS loads from an address/);
  refuses(pg('<script>document.body.innerHTML = "<img src=\\"https://x.example/a.png\\">";</script>'), /writes in a picture/);
});
test('the guarded check\'s hard kill: with a limit shorter than the in-process 2 s vm limit, the page is stopped and refused', () => {
  // A loop that keeps failing inside its promises can stop Node's own vm time limit (Node 22), so it's
  // only ever run through the guarded path, in a process of its own. A 1-second limit, under the vm's
  // own 2 seconds, always reaches the kill: this checks the kill, not what happens at the real 20 s
  // limit, where such a page can pass or be refused for memory (see checkPageGuarded).
  const pg = `<!doctype html><html><head><title>T</title></head><body><p data-page-version>version 1</p><main id="m"><h1>Pantry</h1><p>Here is the main screen of the app with plenty of words to read on it.</p></main><script>(async function () { for (;;) { Promise.reject(new Error("e")); await 0; } })();</script></body></html>`;
  const t = Date.now();
  const p = checkPageGuarded(pg, { seconds: 1 });
  assert.ok(Date.now() - t < 5000, `took ${Date.now() - t} ms`);
  assert.deepEqual(p, ['its script never finishes: the check stopped it after 1 second']);
  assert.deepEqual(checkPageGuarded(good()), []);
  refuses(good('', '<script>localStorage.setItem("a", "1");</script>'), /Storage is blocked/);
  assert.ok(checkPageGuarded(good('', '<script>localStorage.setItem("a", "1");</script>')).some((x) => /Storage is blocked/.test(x)));
});
test('regex literals and comments are not strings or code', () => {
  assert.deepEqual(checkPage(good('', `<script>function esc(s) { return String(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); } var tip = "Pull down to fetch (refresh) new items";</script>`)), []);
  assert.deepEqual(checkPage(good('', `<script type="module">const q = /"/g; const help = "Then import 'contacts' from your phone";</script>`)), []);
  assert.deepEqual(checkPage(good('', '<script>// location.href = "https://example.com/";\nvar x = 1;</script>')), []);
  refuses(good('', '<script>var s = `${fetch("/x")}`;</script>'), /uses fetch/);
});
test('the stamp names its time zone', () => {
  const at = Date.parse('2026-12-03T21:41:00Z');
  assert.match(pageStamp('x', { now: at }).short, /9:41 PM UTC · [0-9a-f]{6}$/);
  assert.match(pageStamp('x', { now: at }).full, /9:41 PM UTC · version/);
  assert.match(pageStamp('x', { now: at, tz: 'America/Los_Angeles' }).short, /1:41 PM PST · /);
});
test('the stamp changes with the page and fills the placeholder', () => {
  const a = pageStamp('one', { now: Date.parse('2026-12-03T21:41:00Z'), tz: 'UTC' });
  const b = pageStamp('two', { now: Date.parse('2026-12-03T21:41:00Z'), tz: 'UTC' });
  assert.notEqual(a.code, b.code);
  assert.match(a.full, /Dec 3, 2026/);
  const html = stampPage(`<p data-page-version>${STAMP}</p>`, { now: Date.parse('2026-12-03T21:41:00Z'), tz: 'UTC' });
  assert.ok(!html.includes(STAMP) && /version [0-9a-f]{6}/.test(html), html);
});

// Every page a generator makes, as the generator makes it.
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const pages = {
  'the mockup page (Usewell)': () => mockupPage(read('skills/mockup/examples/usewell/screens.html')),
  'a before-and-after mockup': () => mockupPage(read('skills/mockup/examples/before-after/screens.html')),
  'the style choices page': () => mockupPage(read('skills/design-direction/examples/usewell/styles.html')),
  'the store answers page': () => answersPage(parseAnswers(read('skills/launch-prep/examples/usewell-listing.md')).stores, { app: 'Usewell', tz: 'UTC' }),
  'the status page': () => {
    const dir = mkdtempSync(join(tmpdir(), 'lw-check-page-'));
    try {
      const out = join(dir, 'status.html');
      execFileSync(process.execPath, [join(HERE, 'render-status-test.mjs'), '--sample', out], { stdio: 'pipe' });
      return readFileSync(out, 'utf8');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
};
const walk = join(ROOT, 'buildkit/editions/static-walkthrough.mjs');
if (existsSync(walk)) {
  const { staticWalkthrough } = await import('../buildkit/editions/static-walkthrough.mjs');
  const { SOURCE, stripMarkers } = await import('../buildkit/editions/build.mjs');
  const src = readFileSync(join(SOURCE, 'walkthrough/index.html'), 'utf8');
  for (const e of ['full', 'free']) pages[`the walkthrough (${e})`] = () => staticWalkthrough(stripMarkers(src, e, 'walkthrough/index.html', 'claude'));
}
for (const [name, make] of Object.entries(pages)) {
  test(`${name}: works with no script, loads nothing, and shows its version`, () => {
    const html = make();
    assert.ok(html && html.length > 500, 'the generator made no page');
    assert.deepEqual(checkPage(html), []);
  });
}

if (failed) {
  console.log(`${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`All ${passed} check-page tests passed.`);
